"""Separa movimento de câmera de movimento de objeto.

  camera.py TRABALHO

Se o quadro inteiro obedece a uma única transformação, é câmera (ou o cenário inteiro se movendo, que é
indistinguível). Se só uma parte obedece, é objeto. Fundo liso não dá evidência: o módulo diz isso
em vez de adivinhar.
"""
from __future__ import annotations

import argparse

import cv2
import numpy as np

from common import Project, gray, runs, save_json
from easing import fit

W = 960
GRID = 8


def cells(pts, w, h):
    return {(int(x * GRID / w), int(y * GRID / h)) for x, y in pts}


def spread(cs):
    """Textura no quadrante mais pobre. Câmera só se prova com evidência espalhada pelo quadro inteiro."""
    q = [0, 0, 0, 0]
    for x, y in cs:
        q[(x >= GRID // 2) + 2 * (y >= GRID // 2)] += 1
    return min(q) / (GRID**2 / 4)


def pair(pg, g):
    """Transformação dominante entre dois quadros, em pixels da imagem reduzida, relativa ao centro."""
    h, w = g.shape
    p0 = []
    # Detecta por célula para que um objeto muito texturizado não domine a amostra.
    ch, cw = h // GRID, w // GRID
    for r in range(GRID):
        for c in range(GRID):
            q = cv2.goodFeaturesToTrack(pg[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw], 14, 0.03, 6)
            if q is not None:
                block = pg[r * ch : (r + 1) * ch, c * cw : (c + 1) * cw]
                if block.std() > 2.5:
                    p0.append(q.reshape(-1, 2) + (c * cw, r * ch))
    if not p0:
        return None
    p0 = np.concatenate(p0).astype(np.float32)
    opt = dict(winSize=(25, 25), maxLevel=5, criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 40, 0.01))
    p1, st, _ = cv2.calcOpticalFlowPyrLK(pg, g, p0.reshape(-1, 1, 2), None, **opt)
    pb, st2, _ = cv2.calcOpticalFlowPyrLK(g, pg, p1, None, **opt)
    ok = (st.ravel() == 1) & (st2.ravel() == 1) & (np.linalg.norm(pb.reshape(-1, 2) - p0, axis=1) < 0.7)
    textured = cells(p0, w, h)
    a, b = p0[ok], p1.reshape(-1, 2)[ok]
    if len(a) < 8:
        return {"coverage": 0.0, "textured": len(textured) / GRID**2, "lost": 1 - ok.mean()}
    c = np.array([w / 2, h / 2], np.float32)
    A, inl = cv2.estimateAffinePartial2D(a - c, b - c, method=cv2.RANSAC, ransacReprojThreshold=0.9, maxIters=3000, confidence=0.995)
    if A is None:
        return None
    inl = inl.ravel().astype(bool)
    H, hin = cv2.findHomography(a - c, b - c, cv2.RANSAC, 0.9) if len(a) >= 12 else (None, None)
    out = {"dx": A[0, 2], "dy": A[1, 2], "scale": float(np.hypot(A[0, 0], A[1, 0])), "rot": float(np.degrees(np.arctan2(A[1, 0], A[0, 0]))),
           "coverage": len(cells(a[inl], w, h)) / max(len(textured), 1), "textured": len(textured) / GRID**2, "quadrant": spread(textured), "inliers": float(inl.mean()),
           "persp": float(np.hypot(H[2, 0], H[2, 1]) * w / 2) if H is not None else 0.0,
           "homography_gain": float(hin.mean() - inl.mean()) if H is not None else 0.0, "layers": 1}
    rest = ~inl
    if rest.sum() >= 12:
        A2, in2 = cv2.estimateAffinePartial2D(a[rest] - c, b[rest] - c, method=cv2.RANSAC, ransacReprojThreshold=0.9)
        if A2 is not None and in2.sum() >= 10 and in2.mean() > 0.4:
            d2 = np.array([A2[0, 2], A2[1, 2]])
            if np.linalg.norm(d2 - A[:, 2]) > 0.5:
                out["layers"], out["layer2"] = 2, [float(d2[0]), float(d2[1])]
    return out


def measure(P, cuts):
    cuts, rows, prev, k = set(cuts), [], None, 1.0
    for i, f in P.frames(width=W):
        g, k = gray(f), P.w / f.shape[1]
        r = {"frame": i, "state": "início" if prev is None else "corte" if i in cuts else "parado"}
        if prev is not None and i not in cuts and cv2.absdiff(g, prev).max() > 6:
            m = pair(prev, g)
            if m is None or "dx" not in m:
                r["state"] = "indeterminado"
                r |= m or {}
            else:
                r |= m
                r["dx"], r["dy"] = m["dx"] * k, m["dy"] * k
                moved = np.hypot(r["dx"], r["dy"]) > 0.15 or abs(m["scale"] - 1) > 0.0003 or abs(m["rot"]) > 0.01
                if m["textured"] < 0.25 or m["quadrant"] < 0.12:
                    r["state"] = "indeterminado"
                elif m["coverage"] >= 0.55:
                    r["state"] = "câmera" if moved else "objeto"
                else:
                    r["state"] = "objeto"
                    if moved and m["coverage"] > 0.4:
                        r["state"] = "indeterminado"
        rows.append(r)
        prev = g
    return rows


def describe(seg, P):
    """Nome do movimento a partir dos totais. Sem profundidade, pan e truck são o mesmo dado: o rótulo diz isso."""
    z, dx, dy, rot, par, per = seg["scale"], seg["dx"], seg["dy"], seg["rotation"], seg["parallax"], seg["perspective"]
    names = []
    if abs(z - 1) > 0.015:
        names.append(("dolly " if par else "zoom ") + ("in" if z > 1 else "out") + ("" if par else " (ou dolly sem paralaxe visível)"))
        if seg["target"]:
            # Avançar para um ponto fora do centro já desloca a imagem: não é um pan somado ao zoom.
            names[-1] += f" {'em direção ao' if z > 1 else 'a partir do'} ponto ({seg['target'][0]:.0f}, {seg['target'][1]:.0f})"
            dx = dy = 0
    if abs(dx) > 0.01 * P.w:
        d = "para a direita" if dx < 0 else "para a esquerda"
        names.append(("truck " if par else "pan ou truck ") + d)
    if abs(dy) > 0.01 * P.h:
        d = "para baixo" if dy < 0 else "para cima"
        names.append(("crane/pedestal " if par else "tilt ou crane ") + d)
    if abs(rot) > 0.8:
        names.append(f"roll {rot:+.1f}°")
    if per:
        names.append("mudança de perspectiva (orbit/tilt 3D provável)")
    return " + ".join(names) or "micro-oscilação (handheld/shake)"


def analyze(P, curves=True):
    fr = P.load("frames.json")
    if not fr:
        raise SystemExit("Rode frames.py analyze antes: a câmera é medida por cena")
    rows = measure(P, fr["cuts"])
    state = np.array([r["state"] for r in rows], dtype=object)
    for t in fr["transitions"]:
        # Na dissolução duas imagens se misturam: os pontos não pertencem a nenhuma delas.
        if "dissolução" in t["hypothesis"]:
            for i in range(t["from"] + 1, t["to"] + 1):
                rows[i]["state"] = state[i] = "indeterminado"
    cam = state == "câmera"
    # Fecha lacunas de até 3 quadros (cadência em dois, quadro repetido) dentro da mesma cena.
    for a, b in runs(~cam):
        if 0 < a and b < P.n - 1 and b - a + 1 <= 3 and not any(r["state"] == "corte" for r in rows[a : b + 1]):
            cam[a : b + 1] = True
    segs = []
    for a, b in runs(cam):
        if b - a + 1 < 3:
            continue
        S = np.eye(3)
        path = [[0.0, 0.0, 1.0, 0.0]]
        for r in rows[a : b + 1]:
            if "dx" in r and r["state"] == "câmera":
                s, t = r["scale"], np.radians(r["rot"])
                S = np.array([[s * np.cos(t), -s * np.sin(t), r["dx"]], [s * np.sin(t), s * np.cos(t), r["dy"]], [0, 0, 1]]) @ S
            path.append([S[0, 2], S[1, 2], float(np.hypot(S[0, 0], S[1, 0])), float(np.degrees(np.arctan2(S[1, 0], S[0, 0])))])
        path = np.array(path)
        used = [r for r in rows[a : b + 1] if "layers" in r]
        seg = {"from": a - 1, "to": b, "start": (a - 1) / P.fps, "duration": (b - a + 1) / P.fps, "dx": path[-1, 0], "dy": path[-1, 1],
               "scale": path[-1, 2], "rotation": path[-1, 3], "parallax": bool(np.mean([r["layers"] > 1 for r in used]) > 0.3),
               "perspective": bool(np.median([r["persp"] for r in used]) > 0.004 and np.median([r["homography_gain"] for r in used]) > 0.05),
               "coverage": float(np.mean([r["coverage"] for r in used])), "path": path, "easing": {}}
        if max(np.ptp(path[:, 0]), np.ptp(path[:, 1])) < 0.002 * P.w and np.ptp(path[:, 2]) < 0.005 and np.ptp(path[:, 3]) < 0.25:
            continue  # abaixo disso é ruído de medição, não câmera
        # Ponto fixo da transformação: para onde a câmera avança ou de onde recua, em px da referência.
        seg["target"] = None
        if abs(S[:2, :2] - np.eye(2)).max() > 0.05 and abs(path[-1, 2] - 1) > 0.05:
            fx, fy = np.linalg.solve(np.eye(2) - S[:2, :2], S[:2, 2]) + (P.w / 2, P.h / 2)
            if -0.1 * P.w < fx < 1.1 * P.w and -0.1 * P.h < fy < 1.1 * P.h:
                seg["target"] = [float(fx), float(fy)]
        seg["name"] = describe(seg, P)
        for ch, col, thr in (("dx", 0, 0.01 * P.w), ("dy", 1, 0.01 * P.h), ("scale", 2, 0.015), ("rotation", 3, 0.8)):
            if curves and np.ptp(path[:, col]) > thr:
                # Zoom constante é exponencial: a curva é ajustada no logaritmo.
                v = np.log(path[:, 2]) if ch == "scale" else path[:, col]
                seg["easing"][ch] = fit(v, P.fps, a - 1)
        segs.append(seg)
    share = {k: float((state == k).mean()) for k in ("câmera", "objeto", "parado", "indeterminado")}
    save_json(P.analysis / "camera.json", {"fps": P.fps, "share": share, "segments": segs, "per_frame": rows})
    print("Origem do movimento: " + " · ".join(f"{k} {v:.0%}" for k, v in share.items()))
    for s in segs:
        print(f"  q{s['from']}-{s['to']}  {s['start']:.3f}s +{s['duration']:.3f}s  {s['name']}")
        print(f"     dx {s['dx']:+.1f}px  dy {s['dy']:+.1f}px  escala {s['scale']:.4f}  rotação {s['rotation']:+.2f}°  paralaxe {'sim' if s['parallax'] else 'não'}  cobertura {s['coverage']:.0%}")
        for ch, e in s["easing"].items():
            if e:
                print(f"     {ch}: {e.get('ease', e['kind'])}  rmse {e.get('rmse', 0):.3f}  confiança {e.get('confidence', '-')}")
    if share["indeterminado"] > 0.05:
        print("AVISO: parte do movimento não tem textura suficiente no fundo para separar câmera de objeto. Decida pela inspeção visual e registre como hipótese.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("--no-fit", action="store_true", help="só o trajeto, sem ajustar curvas")
    a = ap.parse_args()
    analyze(Project(a.project), not a.no_fit)


if __name__ == "__main__":
    main()
