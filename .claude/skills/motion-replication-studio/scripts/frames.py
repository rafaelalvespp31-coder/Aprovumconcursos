"""FRAME-BY-FRAME INTELLIGENCE. Mede todos os quadros, sem amostragem.

  frames.py analyze TRABALHO              mede tudo, separa cenas, transições, movimentos e microeventos
  frames.py sheet TRABALHO --from 40 --to 58 [--crop x,y,w,h] [--step 1]
                                          folha de contato para inspeção visual de um intervalo
"""
from __future__ import annotations

import argparse

import cv2
import numpy as np

from common import Project, contact_sheet, gray, parse_box, runs, save_json, tc

W = 480


def ncc(a, b):
    a, b = a.astype(np.float32).ravel(), b.astype(np.float32).ravel()
    a, b = a - a.mean(), b - b.mean()
    d = float(np.sqrt((a @ a) * (b @ b)))
    # Dois quadros lisos: a correlação não existe; compara só o tom.
    return float(a @ b / d) if d > 1e-3 * a.size else (1.0 if a.size and abs(a.mean() - b.mean()) < 1 else 0.0)


def similar(a, b):
    return float(np.abs(a.astype(np.int16) - b.astype(np.int16)).max(axis=2).mean())


def classify_gradual(P, a, b):
    """Testa hipóteses para um trecho contínuo cuja imagem final difere da inicial."""
    start, end = P.frame(a, W).astype(np.float32), P.frame(b, W).astype(np.float32)
    diff = np.abs(start - end).max(axis=2) > 18
    if diff.mean() < 0.02:
        return None
    r2, sel, ks = [], [], []
    for i, f in P.frames(a + 1, b - 1, W):
        f = f.astype(np.float32)
        A = np.stack([start[diff].ravel(), end[diff].ravel(), np.ones(int(diff.sum()) * 3)], 1)
        y = f[diff].ravel()
        q, *_ = np.linalg.lstsq(A, y, rcond=None)
        ss = float(((y - y.mean()) ** 2).sum()) + 1e-6
        r2.append(1 - float(((y - A @ q) ** 2).sum()) / ss)
        near_a = np.abs(f - start).max(axis=2)[diff] < 14
        near_b = np.abs(f - end).max(axis=2)[diff] < 14
        sel.append(float((near_a | near_b).mean()))
        ks.append(float(q[1]))
    if not r2:
        return None
    r2m, selm = float(np.median(r2)), float(np.median(sel))
    mid = 0.12 < float(np.median(ks)) < 0.88
    if selm > 0.9:
        kind = "máscara/wipe (cada pixel é início ou fim)"
    elif r2m > 0.93 and mid:
        kind = "dissolução/fade (mistura linear)"
    else:
        kind = "transformação contínua (morph, câmera ou objeto em cena)"
    return {"hypothesis": kind, "blend_r2": r2m, "wipe_share": selm, "changed_area": float(diff.mean())}


def analyze(P):
    n = P.n
    keys = ("diff", "hist", "flow_mean", "flow_p95", "flow_dx", "flow_dy", "residual", "sharp", "luma", "sat", "area")
    M = {k: np.zeros(n) for k in keys}
    box = [None] * n
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    prev = pg = ph = None
    history = []  # últimos 3 quadros, para distinguir flash de corte
    flash = np.zeros(n, bool)
    for i, f in P.frames(width=W):
        g = gray(f)
        hsv = cv2.cvtColor(f, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1, 2], None, [12, 6, 6], [0, 180, 0, 256, 0, 256])
        cv2.normalize(hist, hist, 1, 0, cv2.NORM_L1)
        M["sharp"][i] = cv2.Laplacian(g, cv2.CV_32F).var()
        M["luma"][i], M["sat"][i] = g.mean(), hsv[..., 1].mean()
        if prev is not None:
            d = np.abs(f.astype(np.int16) - prev.astype(np.int16)).max(axis=2)
            M["diff"][i] = d.mean()
            ch = d > 10
            M["area"][i] = ch.mean()
            if ch.any():
                ys, xs = np.where(ch)
                k = P.w / f.shape[1]
                x0, x1, y0, y1 = np.percentile(xs, 0.5), np.percentile(xs, 99.5), np.percentile(ys, 0.5), np.percentile(ys, 99.5)
                box[i] = [round(v * k) for v in (x0, y0, x1 - x0 + 1, y1 - y0 + 1)]
            M["hist"][i] = 0.5 * np.abs(hist - ph).sum()
            if M["diff"][i] > 0.05:
                s = 320 / g.shape[1]
                a, b = (cv2.resize(x, None, fx=s, fy=s, interpolation=cv2.INTER_AREA) for x in (pg, g))
                fl = dis.calc(a, b, None)
                mag = np.linalg.norm(fl, axis=2) * P.w / a.shape[1]
                M["flow_mean"][i], M["flow_p95"][i] = mag.mean(), np.percentile(mag, 95)
                mv = mag > 0.5
                if mv.any():
                    M["flow_dx"][i], M["flow_dy"][i] = (np.median(fl[..., c][mv]) * P.w / a.shape[1] for c in (0, 1))
                yy, xx = np.mgrid[0 : a.shape[0], 0 : a.shape[1]].astype(np.float32)
                w = cv2.remap(b, xx + fl[..., 0], yy + fl[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                M["residual"][i] = np.abs(w.astype(np.float32) - a).mean()
            # Flash: o quadro anterior destoa, mas este volta a parecer com o que veio antes dele.
            for back in (2, 3):
                if len(history) >= back and M["diff"][i] > 12 and similar(f, history[-back]) < 0.25 * M["diff"][i]:
                    flash[i - back + 1 : i] = True
        history = (history + [f])[-3:]
        prev, pg, ph = f, g, hist

    noise = float(np.percentile(M["diff"][1:], 10)) if n > 1 else 0
    still_thr = max(0.02, min(noise * 1.6, 0.35))
    moving = (M["diff"] > still_thr) & (M["area"] > 0.00005)
    moving[0] = False

    # Corte: troca abrupta de um quadro só, bem acima da vizinhança e que o fluxo óptico não explica.
    cuts = []
    for i in range(1, n):
        if flash[i] or flash[i - 1]:
            continue
        near = np.r_[M["diff"][max(1, i - 4) : i], M["diff"][i + 1 : i + 5]]
        base = np.median(near) if len(near) else 0
        peak_next = max(M["diff"][i - 1], M["diff"][i + 1] if i + 1 < n else 0)
        if M["diff"][i] > max(8, 3.5 * base) and M["diff"][i] > 1.8 * peak_next and (M["hist"][i] > 0.12 or M["residual"][i] > 9) and M["area"][i] > 0.12:
            cuts.append(i)

    bounds = [0, *cuts, n]
    scenes = [{"id": k + 1, "from": a, "to": b - 1, "start": a / P.fps, "end": b / P.fps, "duration": (b - a) / P.fps}
              for k, (a, b) in enumerate(zip(bounds, bounds[1:]))]

    is_cut = np.zeros(n, bool)
    is_cut[cuts] = True
    # Cadência real: repetição regular de quadros dentro do movimento (animação "em dois" ou captura de 30 em 60).
    mv = moving & ~is_cut
    closed = mv.copy()
    for a, b in runs(~mv):
        if b - a + 1 <= 3 and a > 0 and b < n - 1:
            closed[a : b + 1] = True
    steps = []
    for a, b in runs(closed):
        idx = np.where(mv[a : b + 1])[0]
        steps += list(np.diff(idx))
    hold = int(np.bincount(steps).argmax()) if len(steps) > 5 else 1
    cadence_share = float(np.mean(np.array(steps) == hold)) if steps else 1.0

    segs, trans = [], []
    # As bordas de cena separam movimentos: quem começa no quadro do corte pertence à cena nova.
    for sc in scenes:
        m = closed[sc["from"] : sc["to"] + 1].copy()
        for a, b in runs(m):
            a, b = a + sc["from"], b + sc["from"]
            d = M["diff"][a : b + 1]
            bs = [x for x in box[a : b + 1] if x]
            u = [min(x[0] for x in bs), min(x[1] for x in bs), max(x[0] + x[2] for x in bs), max(x[1] + x[3] for x in bs)] if bs else None
            s = {"id": len(segs) + 1, "scene": sc["id"], "from": max(a - 1, sc["from"]), "to": b, "frames": b - a + 1,
                 "start": max(a - 1, sc["from"]) / P.fps, "duration": (b - max(a - 1, sc["from"])) / P.fps, "peak_frame": int(a + d.argmax()),
                 "peak_position": float(d.argmax() / max(len(d) - 1, 1)), "region": [u[0], u[1], u[2] - u[0], u[3] - u[1]] if u else None,
                 "flow_p95_px": float(M["flow_p95"][a : b + 1].max()), "area_max": float(M["area"][a : b + 1].max()), "micro": b - a + 1 <= 4}
            segs.append(s)
            if s["area_max"] > 0.06 and s["to"] - s["from"] >= 3:
                g = classify_gradual(P, s["from"], s["to"])
                if g:
                    trans.append({"type": "contínua", "from": s["from"], "to": s["to"], "duration": s["duration"], "segment": s["id"], **g})
    for c in cuts:
        a, b = P.frame(c - 1, W), P.frame(c, W)
        whip = M["flow_p95"][max(1, c - 3) : c].max(initial=0) > 0.04 * P.w or M["flow_p95"][c + 1 : c + 4].max(initial=0) > 0.04 * P.w
        trans.append({"type": "corte", "from": c - 1, "to": c, "duration": 0, "similarity": ncc(gray(a), gray(b)),
                      "hypothesis": "corte escondido em movimento rápido (whip/zoom)" if whip else "match cut possível" if ncc(gray(a), gray(b)) > 0.6 else "corte seco"})
    for a, b in runs(flash):
        trans.append({"type": "flash", "from": a, "to": b, "duration": (b - a + 1) / P.fps, "hypothesis": "flash/glitch de poucos quadros"})
    trans.sort(key=lambda t: t["from"])

    # Picos curtos dentro de um movimento longo: é onde os detalhes rápidos costumam se perder.
    micro = [{"from": s["from"], "to": s["to"], "why": "movimento curto"} for s in segs if s["micro"]]
    for i in range(3, n - 3):
        nb = np.r_[M["diff"][i - 3 : i - 1], M["diff"][i + 2 : i + 4]]
        if not is_cut[i] and not flash[i] and M["diff"][i] > 2 and M["diff"][i] > 3 * max(np.median(nb), 0.3) and M["diff"][i] == M["diff"][i - 1 : i + 2].max() \
                and not any(m["from"] <= i <= m["to"] for m in micro):
            micro.append({"from": i - 2, "to": i + 2, "why": "pico isolado"})
    micro += [{"from": max(a - 1, 0), "to": min(b + 1, n - 1), "why": "flash"} for a, b in runs(flash)]
    micro.sort(key=lambda m: m["from"])

    holds = [{"from": a, "to": b, "duration": (b - a + 1) / P.fps} for a, b in runs(~closed & ~is_cut) if b - a >= 2]
    data = {"fps": P.fps, "frames": n, "effective_fps": P.fps / hold, "cadence": hold, "cadence_share": cadence_share,
            "still_threshold": still_thr, "moving_share": float(closed.mean()), "cuts": cuts, "scenes": scenes, "segments": segs,
            "transitions": trans, "micro_events": micro, "holds": holds, "per_frame": {k: v for k, v in M.items()}, "changed_box": box}
    save_json(P.analysis / "frames.json", data)

    for old in P.sheets.glob("auto_*.png"):
        old.unlink()
    lab = lambda i: f"q{i} {tc(i, P.fps)}"
    # Panorama: no máximo 40 quadros, só para orientação. A inspeção fina vem das folhas densas.
    idx = np.unique(np.linspace(0, n - 1, min(n, 40)).round().astype(int))
    contact_sheet([(lab(i), P.frame(int(i), 480)) for i in idx], P.sheets / "auto_00_overview.png", cols=8 if P.w > P.h else 10, cell_w=190)
    todo = [(f"transition_{t['from']:05d}", t["from"], t["to"]) for t in trans] + [(f"micro_{m['from']:05d}", m["from"], m["to"]) for m in micro]
    for name, a, b in todo:
        a, b = max(0, a - 2), min(n - 1, b + 2)
        ids = np.unique(np.linspace(a, b, min(b - a + 1, 24)).round().astype(int))
        full = "" if b - a + 1 <= 24 else "_AMOSTRADA"
        contact_sheet([(lab(i), P.frame(int(i), 480)) for i in ids], P.sheets / f"auto_{name}{full}.png")

    print(f"{n} quadros medidos · {len(scenes)} cena(s) · {len(cuts)} corte(s) · {len(segs)} movimento(s) · {len(micro)} microevento(s)")
    print(f"Cadência real: {P.fps / hold:.2f} qps (imagem nova a cada {hold} quadro(s), {cadence_share:.0%} dos passos) · em movimento {closed.mean():.0%} do tempo")
    print("\nTRANSIÇÕES")
    for t in trans:
        print(f"  q{t['from']}-{t['to']}  {tc(t['from'], P.fps)}  {t['duration']:.3f}s  {t['type']}: {t['hypothesis']}")
    print("\nMOVIMENTOS (região em px)")
    for s in segs[:80]:
        print(f"  #{s['id']} cena {s['scene']}  q{s['from']}-{s['to']}  {s['start']:.3f}s +{s['duration']:.3f}s  pico q{s['peak_frame']}  região {s['region']}{'  MICRO' if s['micro'] else ''}")
    if len(segs) > 80:
        print(f"  ... mais {len(segs) - 80} em analysis/frames.json")
    print(f"\nFolhas para inspeção visual: {P.sheets}/auto_*.png")


def sheet(P, a):
    end = P.n - 1 if a.to is None else min(a.to, P.n - 1)
    ids = list(range(a.start, end + 1, a.step))
    if len(ids) > 48:
        raise SystemExit(f"{len(ids)} quadros em uma folha ficam ilegíveis. Divida em blocos de até 48 ou aumente --step.")
    tiles = []
    for i in ids:
        f = P.frame(i)
        if a.crop:
            x, y, w, h = (int(round(v)) for v in parse_box(a.crop))
            f = f[max(y, 0) : y + h, max(x, 0) : x + w]
        tiles.append((f"q{i} {tc(i, P.fps)}", f))
    name = a.name or f"sheet_{a.start:05d}_{end:05d}_s{a.step}{'_crop' if a.crop else ''}"
    print(contact_sheet(tiles, P.sheets / f"{name}.png", cols=a.cols))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("analyze").add_argument("project")
    s = sp.add_parser("sheet")
    s.add_argument("project")
    s.add_argument("--from", dest="start", type=int, default=0)
    s.add_argument("--to", type=int)
    s.add_argument("--step", type=int, default=1)
    s.add_argument("--crop")
    s.add_argument("--cols", type=int)
    s.add_argument("--name")
    a = ap.parse_args()
    P = Project(a.project)
    analyze(P) if a.cmd == "analyze" else sheet(P, a)


if __name__ == "__main__":
    main()
