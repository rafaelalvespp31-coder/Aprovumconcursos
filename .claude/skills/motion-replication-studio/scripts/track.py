"""Rastreia um elemento e extrai posição, escala, rotação e opacidade por quadro, com a curva de cada canal.

  track.py TRABALHO --name titulo --at 60 --bbox 200,400,680,120 --from 20 --to 60

--at      quadro em que o elemento está completo, nítido e em repouso (é o molde)
--bbox    caixa do elemento nesse quadro, em pixels da referência
--roi     região onde procurar, se outros elementos se movem por perto (padrão: quadro inteiro)
--color   cor do elemento (#rrggbb), quando há outros de cor diferente na região

Modo "mask": fundo liso; mede por segmentação e funciona com fade, escala desde zero e entrada de fora do quadro.
Modo "feature": fundo com textura; acompanha pontos e corrige a deriva contra o molde.
"""
from __future__ import annotations

import argparse
import csv

import cv2
import numpy as np

from common import Project, gray, parse_box, runs, save_json
from easing import fit


def border_color(f, box):
    x, y, w, h = box
    H, W = f.shape[:2]
    m = max(4, int(0.06 * max(w, h)))
    x0, y0, x1, y1 = max(0, x - m), max(0, y - m), min(W, x + w + m), min(H, y + h + m)
    ring = np.ones((y1 - y0, x1 - x0), bool)
    ring[y - y0 : y - y0 + h, x - x0 : x - x0 + w] = False
    px = f[y0:y1, x0:x1][ring].astype(np.float32)
    med = np.median(px, axis=0)
    return med, float(np.percentile(np.abs(px - med).max(axis=1), 90))


def weights(f, bg, roi, color=None):
    x, y, w, h = roi
    p = f[y : y + h, x : x + w].astype(np.float32)
    if color is not None:
        # Projeta na direção fundo->cor: devolve a cobertura do elemento e ignora as outras cores.
        d = color - bg
        a = ((p - bg) @ d) / max(float(d @ d), 1)
        off = np.linalg.norm(p - bg - a[..., None] * d, axis=2)
        # Tolerância proporcional à cobertura: senão a borda suavizada de outro elemento passa por esta cor.
        return np.where(off < 8 + 0.22 * np.clip(a, 0, 1) * np.linalg.norm(d), np.clip(a, 0, 1), 0)
    return np.abs(p - bg).max(axis=2)


def track_mask(P, a, box, roi, bg, color):
    def stats(f):
        m = weights(f, bg, roi, color)
        m = np.where(m > (0.04 if color is not None else 7), m, 0)
        if m.any():
            # Ilhas minúsculas de ruído, longe do elemento, distorceriam a medida de escala.
            core = (m > 0.35 * np.percentile(m[m > 0], 98)).astype(np.uint8)
            cnt, lab, st, _ = cv2.connectedComponentsWithStats(core, connectivity=8)
            if cnt > 1:
                ar = st[1:, cv2.CC_STAT_AREA]
                keep = np.isin(lab, 1 + np.where(ar >= max(2, 0.005 * ar.max()))[0]).astype(np.uint8)
                m = m * cv2.dilate(keep, np.ones((7, 7), np.uint8))
        s = float(m.sum())
        if s < (2 if color is not None else 150):
            return None
        xs, ys = np.arange(m.shape[1]), np.arange(m.shape[0])
        px, py = m.sum(0) / s, m.sum(1) / s
        cx, cy = float(px @ xs), float(py @ ys)
        on = m > max(0.35 * np.percentile(m[m > 0], 95), 1e-6)
        yy, xx = np.where(on)
        return {"cx": cx + roi[0] + 0.5, "cy": cy + roi[1] + 0.5, "sx": np.sqrt(px @ (xs - cx) ** 2), "sy": np.sqrt(py @ (ys - cy) ** 2),
                "level": float(np.percentile(m[on], 90)), "box": [int(xx.min()) + roi[0], int(yy.min()) + roi[1], int(np.ptp(xx)) + 1, int(np.ptp(yy)) + 1]}

    ref = stats(P.frame(a.at))
    if not ref:
        raise SystemExit("O elemento não se destaca do fundo no quadro --at. Confira a caixa ou use --mode feature.")
    rows = []
    for i, f in P.frames(a.start, a.to):
        s = stats(f)
        if not s:
            rows.append({"frame": i, "visible": False, "opacity": 0.0})
            continue
        if s["level"] / ref["level"] < 0.12:
            # Quase transparente: a opacidade vale, mas centro e escala seriam ruído.
            rows.append({"frame": i, "visible": False, "opacity": s["level"] / ref["level"] if color is None else 0.0})
            continue
        bx = s["box"]
        cut = "".join(n for n, c in zip("LTRB", (bx[0] <= 1, bx[1] <= 1, bx[0] + bx[2] >= P.w - 1, bx[1] + bx[3] >= P.h - 1)) if c)
        rows.append({"frame": i, "visible": True, "x": s["cx"], "y": s["cy"], "scale_x": s["sx"] / max(ref["sx"], 1e-6), "scale_y": s["sy"] / max(ref["sy"], 1e-6),
                     "opacity": min(1.0, s["level"] / ref["level"]), "left": bx[0], "top": bx[1], "right": bx[0] + bx[2], "bottom": bx[1] + bx[3], "clipped": cut})
    # Saindo do quadro, o centro de massa mente, mas a borda oposta ainda diz onde o elemento está.
    whole = [r for r in rows if r.get("visible") and not r["clipped"]]
    for r in rows:
        if r.get("visible") and r["clipped"] and whole:
            near = min(whole, key=lambda q: abs(q["frame"] - r["frame"]))
            for ch, sc, lo, hi, nlo, nhi, c, rc in (("x", "scale_x", "left", "right", "L", "R", 0, ref["cx"]), ("y", "scale_y", "top", "bottom", "T", "B", 1, ref["cy"])):
                r[sc] = near[sc]
                a_, b_ = ref["box"][c], ref["box"][c] + ref["box"][c + 2]
                if nlo in r["clipped"] and nhi not in r["clipped"]:
                    r[ch] = r[hi] - (b_ - rc) * near[sc]
                elif nhi in r["clipped"] and nlo not in r["clipped"]:
                    r[ch] = r[lo] + (rc - a_) * near[sc]
                elif nlo in r["clipped"]:
                    r[ch] = float("nan")
            r["from_edge"] = True
    return rows


def track_feature(P, a, box):
    x, y, w, h = box
    tmpl_f = P.frame(a.at)
    k = min(1.0, 1400 / max(P.w, P.h))
    small = lambda f: cv2.resize(gray(f), None, fx=k, fy=k, interpolation=cv2.INTER_AREA) if k < 1 else gray(f)
    T = small(tmpl_f)
    bx, by, bw, bh = (int(v * k) for v in box)
    patch = T[by : by + bh, bx : bx + bw].astype(np.float32)
    q = cv2.goodFeaturesToTrack(T[by : by + bh, bx : bx + bw], 200, 0.01, 4)
    if q is None or len(q) < 6:
        raise SystemExit("Elemento sem textura suficiente para o modo feature. Aumente a caixa ou use --mode mask.")
    corners = q.reshape(-1, 2) + (bx, by)
    c0 = np.array([bx + bw / 2, by + bh / 2])
    crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 60, 1e-5)

    def walk(seq):
        M, prev, out = np.array([[1, 0, 0], [0, 1, 0]], np.float64), T, {}
        for i, f in seq:
            g = small(f)
            p0 = (corners @ M[:, :2].T + M[:, 2]).astype(np.float32).reshape(-1, 1, 2)
            p1, st, _ = cv2.calcOpticalFlowPyrLK(prev, g, p0, None, winSize=(31, 31), maxLevel=5)
            ok = st.ravel() == 1
            if ok.sum() >= 6:
                A, _ = cv2.estimateAffinePartial2D(p0[ok], p1[ok], method=cv2.RANSAC, ransacReprojThreshold=1.5)
                if A is not None:
                    M = A[:, :2] @ np.c_[M[:, :2], M[:, 2]] + np.c_[np.zeros((2, 2)), A[:, 2]]
            # Refina contra o molde original para não acumular deriva; o ECC ignora brilho e contraste.
            W0 = np.c_[M[:, :2], M[:, :2] @ np.array([bx, by]) + M[:, 2]].astype(np.float32)
            cc = 0.0
            try:
                cc, W1 = cv2.findTransformECC(patch, g.astype(np.float32), W0.copy(), cv2.MOTION_AFFINE, crit, None, 5)
                if cc > 0.6:
                    M = np.c_[W1[:, :2], W1[:, 2] - W1[:, :2] @ np.array([bx, by])].astype(np.float64)
            except cv2.error:
                pass
            L = M[:, :2]
            c = L @ c0 + M[:, 2]
            sx = float(np.hypot(L[0, 0], L[1, 0]))
            det = float(np.linalg.det(L))
            now = cv2.warpAffine(g.astype(np.float32), np.c_[L, L @ np.array([bx, by]) + M[:, 2]], (bw, bh), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
            out[i] = {"frame": i, "visible": bool(cc > 0.35), "x": c[0] / k, "y": c[1] / k, "scale_x": sx, "scale_y": det / sx if sx else 0,
                      "rotation": float(np.degrees(np.arctan2(L[1, 0], L[0, 0]))), "opacity": float(min(1.0, now.std() / max(patch.std(), 1e-3))), "match": float(cc), "clipped": ""}
            if cc <= 0.35:
                break
            prev = g
        return out

    end = P.n - 1 if a.to is None else a.to
    # Parte do quadro de repouso para os dois lados; para trás é onde ficam as entradas.
    back = list(P.frames(a.start, a.at))[::-1] if a.at - a.start < 240 else [(i, P.frame(i)) for i in range(a.at, a.start - 1, -1)]
    res = walk(back)
    if end > a.at:
        res |= walk(P.frames(a.at + 1, end))
    return [res.get(i, {"frame": i, "visible": False}) for i in range(a.start, end + 1)]


ORIGIN = {"left": "na esquerda (ou revelação por máscara)", "right": "na direita (ou revelação por máscara)", "top": "no topo (ou revelação por máscara)", "bottom": "na base (ou revelação por máscara)", "center": "no centro"}
P_SIZE = {"x": 1920, "y": 1080}  # substituído pelas dimensões da referência em main()
CH = {"x": 1.5, "y": 1.5, "scale_x": 0.012, "scale_y": 0.012, "rotation": 0.4, "opacity": 0.04}


def phases(rows, fps):
    """Divide cada canal em fases de movimento contínuo e ajusta uma curva por fase."""
    res = {}
    for ch, thr in CH.items():
        v = np.array([r.get(ch, np.nan) if r.get("visible") and (not r.get("clipped") or (r.get("from_edge") and ch in "xy")) else np.nan for r in rows], float)
        if ch == "opacity":
            # Meio fora do quadro, o nível medido cai por corte ou borrão, não por transparência.
            v = np.array([np.nan if r.get("clipped") else r.get("opacity", np.nan) for r in rows], float)
        ok = np.isfinite(v)
        if ok.sum() < 4 or np.nanmax(v) - np.nanmin(v) < thr:
            continue
        res[ch] = []
        for a, b in runs(ok):
            if b - a < 3:
                continue
            s = v[a : b + 1]
            mv = np.abs(np.diff(s)) > max(np.ptp(s) * 0.0015, thr / 60)
            for p, q in runs(~mv):
                if q - p + 1 <= 3 and p > 0 and q < len(mv) - 1:
                    mv[p : q + 1] = True
            for p, q in runs(mv):
                lo, hi = max(0, p - 1), min(len(s) - 1, q + 2)
                if np.ptp(s[lo : hi + 1]) < thr:
                    continue
                f = fit(s[lo : hi + 1], fps, rows[a + lo]["frame"])
                # Nascimento do zero: o quadro anterior está vazio e o primeiro visível já é pequeno.
                # Sem esse ponto, a curva começaria no meio e a duração sairia curta.
                if ch.startswith("scale") and lo == 0 and a > 0 and s[0] < 0.5 and s[hi] > s[0]:
                    z = fit(np.r_[0.0, s[lo : hi + 1]], fps, rows[a - 1]["frame"])
                    if z and z["kind"] == "curva" and (not f or z["rmse"] < max(0.02, 1.5 * f.get("rmse", 1))):
                        f = z | {"assumed_zero_start": True}
                if f:
                    f["truncated"] = bool(a + lo > 0 and not ok[a + lo - 1])
                    f["truncated_end"] = bool(a + hi < len(ok) - 1 and not ok[a + hi + 1])
                    if f["truncated_end"] and ch in "xy" and f["kind"] == "curva" and (f["ease"] == "none" or f["ease"][:5] == "power" and f["ease"].endswith(".in")):
                        # Potência cortada continua sendo a mesma potência: alongar duração e distância juntas
                        # reproduz a parte visível e leva o elemento de fato para fora do quadro.
                        k = 1 if f["ease"] == "none" else int(f["ease"][5]) + 1
                        d = f["to"] - f["from"]
                        g = max(1.0, (1 + 1.2 * (P_SIZE[ch] / max(abs(d), 1))) ** (1 / k))
                        f["continue_as"] = {"duration": f["duration"] * g, "to": f["from"] + d * g**k, "ease": f["ease"]}
                    if ch.startswith("scale"):
                        # Uma borda parada enquanto a oposta anda revela a origem da escala, ou uma máscara.
                        u, w = ("left", "right") if ch == "scale_x" else ("top", "bottom")
                        q = [r for r in rows[a + lo : a + hi + 1] if r.get("visible") and not r["clipped"] and u in r]
                        if len(q) > 3:
                            eu, ew = np.ptp([r[u] for r in q[1:]]), np.ptp([r[w] for r in q[1:]])
                            f["origin"] = u if eu <= 3 < ew / 3 else w if ew <= 3 < eu / 3 else "center" if abs(eu - ew) <= 0.15 * max(eu, ew) else None
                    res[ch].append(f)
        if not res[ch]:
            del res[ch]
    return res


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("--name", required=True)
    ap.add_argument("--at", type=int, required=True)
    ap.add_argument("--bbox", required=True)
    ap.add_argument("--from", dest="start", type=int, default=0)
    ap.add_argument("--to", type=int)
    ap.add_argument("--roi")
    ap.add_argument("--color")
    ap.add_argument("--mode", choices=["auto", "mask", "feature"], default="auto")
    ap.add_argument("--kind", default="elemento", help="texto, forma, imagem, ícone, 3D...")
    a = ap.parse_args()
    P = Project(a.project)
    P_SIZE.update(x=P.w, y=P.h)
    a.to = P.n - 1 if a.to is None else min(a.to, P.n - 1)
    f = P.frame(a.at)
    x, y, w, h = (int(round(v)) for v in parse_box(a.bbox))
    x, y = max(x, 0), max(y, 0)
    box = (x, y, min(w, P.w - x), min(h, P.h - y))
    rx, ry, rw, rh = (int(round(v)) for v in parse_box(a.roi)) if a.roi else (0, 0, P.w, P.h)
    roi = (max(rx, 0), max(ry, 0), min(rw, P.w - max(rx, 0)), min(rh, P.h - max(ry, 0)))
    bg, spread = border_color(f, box)
    color = None
    if a.color:
        c = a.color.lstrip("#")
        color = np.array([int(c[i : i + 2], 16) for i in (4, 2, 0)], np.float32)
    mode = a.mode
    if mode == "auto":
        out = weights(f, bg, roi, color) > (0.15 if color is not None else 14)
        out[max(0, box[1] - roi[1] - 3) : box[1] - roi[1] + box[3] + 3, max(0, box[0] - roi[0] - 3) : box[0] - roi[0] + box[2] + 3] = False
        mode = "mask" if spread < 12 and out.mean() < 0.0004 else "feature"
    rows = track_mask(P, a, box, roi, bg, color) if mode == "mask" else track_feature(P, a, box)
    ph = phases(rows, P.fps)
    d = P.analysis / "tracks"
    save_json(d / f"{a.name}.json", {"name": a.name, "kind": a.kind, "mode": mode, "at": a.at, "bbox": box, "background_bgr": bg, "from": a.start, "to": a.to, "fps": P.fps, "phases": ph, "rows": rows})
    cols = ["frame", "visible", "x", "y", "scale_x", "scale_y", "rotation", "opacity", "left", "top", "right", "bottom", "clipped", "match"]
    with open(d / f"{a.name}.csv", "w", newline="", encoding="utf-8") as fh:
        wr = csv.DictWriter(fh, cols, extrasaction="ignore")
        wr.writeheader()
        wr.writerows([{k: round(v, 4) if isinstance(v, float) else v for k, v in r.items()} for r in rows])
    vis = [r for r in rows if r.get("visible")]
    print(f"{a.name}: modo {mode} · visível em {len(vis)}/{len(rows)} quadros" + (f" · q{vis[0]['frame']}-{vis[-1]['frame']}" if vis else ""))
    for ch, L in ph.items():
        for e in L:
            if e["kind"] != "curva":
                print(f"  {ch:9} {e['from']:.2f} -> pico {e['peak']:.2f} -> {e['to']:.2f}  {e['note']}")
                continue
            alt = f"  também cabe: {', '.join(e['alternatives'])}" if e["alternatives"] else ""
            print(f"  {ch:9} {e['from']:.2f} -> {e['to']:.2f}  início {e['start_time']:.3f}s  duração {e['duration']:.3f}s  {e['ease']}  rmse {e['rmse']:.3f}  confiança {e['confidence']}{alt}{'  (nasce de escala 0: suposto)' if e.get('assumed_zero_start') else '  INÍCIO CORTADO' if e['truncated'] else ''}{'  FIM CORTADO: duração e destino são só da parte visível' if e.get('truncated_end') else ''}{'  origem ' + ORIGIN[e['origin']] if e.get('origin') else ''}")
            if e.get("continue_as"):
                c = e["continue_as"]
                print(f"            para sair do quadro, use: até {c['to']:.1f} em {c['duration']:.3f}s com {c['ease']} (mesmo trajeto na parte visível)")
    if any(r.get("clipped") for r in vis):
        print("  Nota: o elemento toca a borda em parte dos quadros. A posição ali vem da borda visível; a escala ficou fora do ajuste." if mode == "mask" else "  AVISO: o elemento toca a borda em parte dos quadros.")


if __name__ == "__main__":
    main()
