"""FASE 11 — Mede a fidelidade da reconstrução contra a referência.

  compare.py TRABALHO render/out.mp4 [--regions regions.json] [--audio-policy compare|none]

regions.json (torna mensurável a tipografia): [{"name": "titulo", "type": "texto", "from": 20, "to": 60, "bbox": [x, y, w, h]}]

Cada dimensão tem nota própria e a menor delas é a que manda: uma média esconderia o defeito.
O que não foi medido aparece como "não medido", nunca como aprovado.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from skimage.color import deltaE_ciede2000

from common import Project, contact_sheet, gray, resize_w, save_json, tc

W = 960
HERE = Path(__file__).parent
GOAL = {"composição": 90, "cores": 90, "movimento": 85, "tempo": 95, "transições": 90, "câmera": 90, "tipografia": 90, "som": 80, "formato": 100}


def lab(f):
    return cv2.cvtColor((cv2.resize(f, (240, round(240 * f.shape[0] / f.shape[1])), interpolation=cv2.INTER_AREA) / 255).astype(np.float32), cv2.COLOR_BGR2LAB)


def ssim_map(a, b):
    """SSIM de Wang et al. (gaussiana 1,5) em OpenCV: várias vezes mais rápido que o do scikit-image."""
    a, b = a.astype(np.float32), b.astype(np.float32)
    g = lambda x: cv2.GaussianBlur(x, (11, 11), 1.5)
    ma, mb = g(a), g(b)
    va, vb, cab = g(a * a) - ma * ma, g(b * b) - mb * mb, g(a * b) - ma * mb
    return ((2 * ma * mb + 6.5025) * (2 * cab + 58.5225)) / ((ma * ma + mb * mb + 6.5025) * (va + vb + 58.5225))


def active(a, b):
    """Pixels com conteúdo em qualquer dos dois quadros. Fundo liso infla o SSIM e esconderia um texto ausente."""
    m = np.zeros(a.shape, np.uint8)
    for g in (a, b):
        g = g.astype(np.float32)
        mu = cv2.blur(g, (9, 9))
        m |= (cv2.blur(g * g, (9, 9)) - mu * mu > 12).astype(np.uint8)
    m |= (cv2.absdiff(a, b) > 24).astype(np.uint8)
    return cv2.dilate(m, np.ones((5, 5), np.uint8)) > 0


def edges(g):
    return cv2.Canny(g, 60, 160) > 0


def edge_f1(a, b):
    ea, eb = edges(a), edges(b)
    if not ea.any() and not eb.any():
        return None
    if not ea.any() or not eb.any():
        return 0.0
    k = np.ones((5, 5), np.uint8)
    p = (eb & (cv2.dilate(ea.astype(np.uint8), k) > 0)).sum() / eb.sum()
    r = (ea & (cv2.dilate(eb.astype(np.uint8), k) > 0)).sum() / ea.sum()
    return float(2 * p * r / max(p + r, 1e-9))


def lpips_model():
    try:
        import lpips
        import torch
        return lpips.LPIPS(net="alex", verbose=False).eval(), torch
    except Exception:
        return None


def scan(R, C, n, regions, lp):
    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    rows, pa, pb, da, db = [], None, None, [0.0], [0.0]
    reg = {r["name"]: [] for r in regions}
    size = None
    for (i, fa), (_, fb) in zip(R.frames(0, n - 1), C.frames(0, n - 1)):
        for r in regions:
            if r["from"] <= i <= r["to"]:
                x, y, w, h = (int(round(v)) for v in r["bbox"])
                qa = gray(fa)[max(y, 0) : y + h, max(x, 0) : x + w]
                qb = gray(cv2.resize(fb, (fa.shape[1], fa.shape[0]), interpolation=cv2.INTER_AREA) if fb.shape != fa.shape else fb)[max(y, 0) : y + h, max(x, 0) : x + w]
                if min(qa.shape) >= 11:
                    m = ssim_map(qa, qb)
                    k = active(qa, qb)
                    if k.any():
                        reg[r["name"]].append({"frame": i, "ssim": float(m[k].mean())})
        a = resize_w(fa, W)
        size = (a.shape[1], a.shape[0])
        b = cv2.resize(fb, size, interpolation=cv2.INTER_AREA) if fb.shape[:2] != a.shape[:2] else fb
        ga, gb = gray(a), gray(b)
        m = ssim_map(ga, gb)
        glob = m.mean()
        k = active(ga, gb)
        mse = float(((a.astype(np.float32) - b.astype(np.float32)) ** 2).mean())
        dE = deltaE_ciede2000(lab(a), lab(b))
        r = {"frame": i, "ssim": float(glob), "ssim_active": float(m[k].mean()) if k.sum() > 60 else float(glob), "psnr": 99.0 if mse < 0.01 else 10 * np.log10(65025 / mse),
             "delta_e": float(dE.mean()), "delta_e_p95": float(np.percentile(dE, 95)), "edge_f1": edge_f1(ga, gb)}
        if pa is not None:
            s = (320, round(320 * size[1] / size[0]))
            A0, A1, B0, B1 = (cv2.resize(q, s, interpolation=cv2.INTER_AREA) for q in (pa, ga, pb, gb))
            da.append(float(cv2.absdiff(A0, A1).mean()))
            db.append(float(cv2.absdiff(B0, B1).mean()))
            u, v = dis.calc(A0, A1, None), dis.calc(B0, B1, None)
            mu, mv = np.linalg.norm(u, axis=2), np.linalg.norm(v, axis=2)
            hot = (mu > 0.4) | (mv > 0.4)
            if hot.sum() > 20:
                epe = np.linalg.norm(u - v, axis=2)[hot].mean()
                r["flow_err"] = float(min(1.0, epe / max(mu[hot].mean(), mv[hot].mean(), 0.4)))
                r["epe_px"] = float(epe * R.w / 320)
                r["flow_w"] = float(max(mu[hot].mean(), mv[hot].mean()) * hot.mean())
        if lp and i % 5 == 0:
            net, torch = lp
            tt = lambda f: torch.from_numpy(cv2.cvtColor(resize_w(f, 512), cv2.COLOR_BGR2RGB).transpose(2, 0, 1)[None].astype(np.float32) / 127.5 - 1)
            with torch.no_grad():
                r["lpips"] = float(net(tt(a), tt(b)))
        rows.append(r)
        pa, pb = ga, gb
    return rows, np.array(da), np.array(db), reg


def lag(a, b, k=15):
    """Deslocamento do render em quadros: positivo significa atrasado."""
    if a.std() < 1e-3 or b.std() < 1e-3:
        return None
    x, y = np.log1p(a), np.log1p(b)
    k = min(k, len(x) // 3)
    c = {}
    for d in range(-k, k + 1):
        u, v = (x[: len(x) - d], y[d:]) if d >= 0 else (x[-d:], y[:d])
        c[d] = float(np.corrcoef(u, v)[0, 1]) if u.std() > 1e-6 and v.std() > 1e-6 else -1
    best = max(c, key=lambda d: (round(c[d], 4), -abs(d)))
    return {"frames": best, "corr": c[best], "corr_at_zero": c[0]}


def match_events(a, b, tol):
    """Pareia eventos em ordem e devolve erro de cada par e o que sobrou."""
    used, pairs, miss = set(), [], []
    for x in a:
        cand = [(abs(y - x), j) for j, y in enumerate(b) if j not in used and abs(y - x) <= tol]
        if cand:
            j = min(cand)[1]
            used.add(j)
            pairs.append((x, b[j]))
        else:
            miss.append(x)
    return pairs, miss, [y for j, y in enumerate(b) if j not in used]


def weigh(f):
    """Peso de cada movimento pela energia: um tremor de um quadro não vale o mesmo que uma cena inteira."""
    d = np.asarray(f["per_frame"]["diff"])
    e = {s["id"]: float(np.sqrt(d[s["from"] : s["to"] + 1].sum())) for s in f["segments"]}
    top = max(e.values(), default=1) or 1
    return {k: float(np.clip(v / top, 0.05, 1)) for k, v in e.items()}


def f1(p, m, e):
    return 1.0 if not (p or m or e) else 2 * len(p) / max(2 * len(p) + len(m) + len(e), 1)


def audio_cmp(R, C):
    from audio import analyze_file, loudness
    if not R.audio and not C.audio:
        return None, {"note": "nenhum dos dois tem áudio"}
    if not R.audio or not C.audio:
        return 0.0, {"note": "só " + ("a referência" if R.audio else "a reconstrução") + " tem áudio"}
    A, B = analyze_file(R.audio), analyze_file(C.audio)
    if A["silent"] or B["silent"]:
        same = A["silent"] == B["silent"]
        return (None if same else 0.0), {"note": "ambos em silêncio" if same else "um dos dois está em silêncio"}
    p, m, e = match_events(A["onsets"], B["onsets"], 0.06)
    x, y = (np.asarray(q["envelope_10ms"]) for q in (A, B))
    k = min(len(x), len(y))
    corr = float(np.corrcoef(np.sqrt(x[:k]), np.sqrt(y[:k]))[0, 1])
    la, lb = loudness(R.audio)["integrated_lufs"], loudness(C.audio)["integrated_lufs"]
    err = [abs(b - a) * 1000 for a, b in p]
    s = 100 * (0.45 * f1(p, m, e) + 0.45 * max(0, corr) + 0.1 * max(0, 1 - abs((la or -70) - (lb or -70)) / 12))
    return s, {"onset_f1": f1(p, m, e), "onset_error_ms": float(np.mean(err)) if err else None, "missing_onsets": m, "extra_onsets": e, "envelope_corr": corr, "lufs_reference": la, "lufs_render": lb,
               "note": "mede ritmo, intensidade e volume; timbre precisa de escuta humana"}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    ap.add_argument("render", type=Path)
    ap.add_argument("--regions", type=Path)
    ap.add_argument("--audio-policy", choices=["compare", "none"], default="compare")
    ap.add_argument("--no-video", action="store_true", help="não gera o vídeo lado a lado")
    a = ap.parse_args()
    R = Project(a.project)
    qa = R.root / "qa"
    cdir = qa / "render"
    py = lambda s, *x: subprocess.run([sys.executable, str(HERE / s), *map(str, x)], check=True, capture_output=True, text=True)
    fmt = R.meta["fps_fraction"]
    py("ingest.py", a.render, "--out", cdir)
    C = Project(cdir)
    src_fps = C.fps
    if abs(C.fps - R.fps) > 0.01:
        py("ingest.py", a.render, "--out", cdir, "--fps", fmt)
        C = Project(cdir)
    regions = json.loads(a.regions.read_text("utf-8")) if a.regions else []
    n = min(R.n, C.n)
    lp = lpips_model()
    if not R.load("frames.json"):
        py("frames.py", "analyze", R.root)
    # As análises são independentes: rodam em paralelo com a comparação de quadros.
    with ThreadPoolExecutor(4) as ex:
        def chain():
            py("frames.py", "analyze", cdir)
            py("camera.py", cdir, "--no-fit")
        def ref_cam():
            if not R.load("camera.json"):
                py("camera.py", R.root)
        jobs = [ex.submit(chain), ex.submit(ref_cam), ex.submit(audio_cmp, R, C) if a.audio_policy == "compare" else None]
        rows, da, db, reg = scan(R, C, n, regions, lp)
        jobs[0].result()
        jobs[1].result()
        aud, aud_d = jobs[2].result() if jobs[2] else (None, {"note": "comparação de áudio dispensada"})
    fa, fb = R.load("frames.json"), C.load("frames.json")
    col = lambda k: np.array([r[k] for r in rows if r.get(k) is not None], float)
    D, det = {}, {}

    fails = []
    if (R.w, R.h) != (C.w, C.h):
        fails.append(f"dimensão {C.w}x{C.h}, esperado {R.w}x{R.h}")
    if abs(src_fps - R.fps) > 0.01:
        fails.append(f"taxa {src_fps:.3f}, esperado {R.fps:.3f}")
    if R.n != C.n:
        fails.append(f"{C.n} quadros, esperado {R.n}")
    D["formato"], det["formato"] = 100.0 if not fails else max(0.0, 70 - 20 * len(fails)), {"problems": fails}

    # Percentil baixo junto da média: poucos quadros errados precisam aparecer na nota.
    sa = col("ssim_active")
    e = col("edge_f1")
    comp = 0.5 * (0.6 * sa.mean() + 0.4 * np.percentile(sa, 10)) + 0.5 * (0.6 * e.mean() + 0.4 * np.percentile(e, 10)) if len(e) else sa.mean()
    D["composição"] = 100 * float(np.clip(comp, 0, 1))
    det["composição"] = {"ssim": col("ssim").mean(), "ssim_active": sa.mean(), "ssim_active_p10": np.percentile(sa, 10), "edge_f1": e.mean() if len(e) else None, "psnr_median": float(np.median(col("psnr"))),
                         "lpips": col("lpips").mean() if lp else None}
    de, dp = col("delta_e"), col("delta_e_p95")
    D["cores"] = 100 * float(np.clip(1 - (0.6 * de.mean() + 0.4 * np.percentile(de, 90)) / 12, 0, 1))
    det["cores"] = {"delta_e_mean": de.mean(), "delta_e_p95": float(np.percentile(dp, 90)), "guide": "abaixo de 1 é invisível; 2 a 3 é perceptível lado a lado"}

    L = lag(da, db)
    fl = [(r["flow_err"], r["flow_w"]) for r in rows if "flow_err" in r]
    if L and fl:
        v, w = np.array(fl).T
        D["movimento"] = 100 * float(np.clip(0.6 * (1 - np.average(v, weights=w + 1e-6)) + 0.4 * max(0, L["corr_at_zero"]), 0, 1))
        det["movimento"] = {"flow_error": float(np.average(v, weights=w + 1e-6)), "epe_px": float(col("epe_px").mean()), "energy_corr": L["corr_at_zero"], "lag": L}
    else:
        D["movimento"], det["movimento"] = (100.0 if da.std() < 1e-3 and db.std() < 1e-3 else 0.0), {"note": "um dos dois, ou ambos, não tem movimento"}

    tol = max(3, round(0.12 * R.fps))
    ev = {}
    for key, get in (("starts", lambda f: [s["from"] for s in f["segments"]]), ("ends", lambda f: [s["to"] for s in f["segments"]])):
        ev[key] = match_events(get(fa), get(fb), tol)
    errs = [abs(y - x) for p, _, _ in ev.values() for x, y in p]
    ka_, kb_ = weigh(fa), weigh(fb)
    fw = []
    for key, k in (("starts", "from"), ("ends", "to")):
        p, m, x = ev[key]
        ga, gb = {s[k]: ka_[s["id"]] for s in fa["segments"]}, {s[k]: kb_[s["id"]] for s in fb["segments"]}
        hit = sum(ga[u] + gb[v] for u, v in p)
        fw.append(hit / max(hit + sum(ga[u] for u in m) + sum(gb[v] for v in x), 1e-9) if ga or gb else 1.0)
    f_ = np.mean(fw)
    D["tempo"] = 100 * float(np.clip(f_ * (1 - (np.mean(errs) if errs else 0) / (2 * tol)) - (0.05 * abs(L["frames"]) if L else 0), 0, 1))
    det["tempo"] = {"mean_error_frames": float(np.mean(errs)) if errs else None, "max_error_frames": int(max(errs)) if errs else None, "lag_frames": L["frames"] if L else None,
                    "missing_starts": ev["starts"][1], "extra_starts": ev["starts"][2], "tolerance_frames": tol}

    kind = lambda t: "corte" if t["type"] == "corte" else t["hypothesis"].split(" ")[0]
    ta, tb = ([(t["from"], t["to"], kind(t)) for t in f["transitions"]] for f in (fa, fb))
    if ta or tb:
        p, m, x = match_events([t[0] for t in ta], [t[0] for t in tb], tol)
        kb, ka = {t[0]: t for t in tb}, {t[0]: t for t in ta}
        good = [float(np.clip(1 - (abs(u - v) + abs(ka[u][1] - kb[v][1])) / (4 * tol), 0, 1)) * (1 if ka[u][2] == kb[v][2] else 0.5) for u, v in p]
        D["transições"] = 100 * sum(good) / max(len(good) + len(m) + len(x), 1)
        det["transições"] = {"pairs": [{"reference": ka[u], "render": kb[v]} for u, v in p], "missing": [ka[u] for u in m], "extra": [kb[v] for v in x]}

    ca, cb = R.load("camera.json"), C.load("camera.json")
    if ca["segments"] or cb["segments"]:
        def path(c):
            q = np.zeros((n, 4))
            for s in c["segments"]:
                p = np.array(s["path"])
                p = np.c_[p[:, 0] / R.w, p[:, 1] / R.w, np.log(np.maximum(p[:, 2], 1e-3)), np.radians(p[:, 3])]
                m = min(len(p), n - s["from"])
                if m > 0:
                    q[s["from"] : s["from"] + m] = p[:m]
            return q
        u, v = path(ca), path(cb)
        err = np.abs(u - v).max(1)
        amp = max(np.abs(u).max(), np.abs(v).max(), 1e-3)
        on = (np.abs(u).max(1) > 0) | (np.abs(v).max(1) > 0)
        D["câmera"] = 100 * float(np.clip(1 - 1.5 * err[on].mean() / amp, 0, 1)) if on.any() else 100.0
        det["câmera"] = {"mean_error_share": float(err[on].mean() / amp) if on.any() else 0, "reference": [s["name"] for s in ca["segments"]], "render": [s["name"] for s in cb["segments"]]}

    tx = {r["name"] for r in regions if r.get("type") == "texto"}
    vals = [q["ssim"] for k in tx for q in reg[k]]
    if vals:
        D["tipografia"] = 100 * float(np.clip(0.6 * np.mean(vals) + 0.4 * np.percentile(vals, 10), 0, 1))
        det["tipografia"] = {k: float(np.mean([q["ssim"] for q in reg[k]])) for k in tx if reg[k]}
    if aud is not None:
        D["som"] = aud
    det["som"] = aud_d

    un = [k for k in GOAL if k not in D]
    low = min(D, key=lambda k: D[k] - GOAL[k])
    ok = all(D[k] >= GOAL[k] for k in D)
    worst = sorted(rows, key=lambda r: r["ssim_active"])[:60]
    pick = []
    for r in worst:
        # Espalha os piores no tempo: dez quadros vizinhos contam a mesma história.
        if all(abs(r["frame"] - q) > max(3, n // 40) for q in pick):
            pick.append(r["frame"])
        if len(pick) == 5:
            break
    tiles = []
    for i in sorted(pick):
        x = R.frame(i, W)
        y = cv2.resize(C.frame(i), (x.shape[1], x.shape[0]), interpolation=cv2.INTER_AREA)
        d = cv2.applyColorMap(np.clip(cv2.absdiff(x, y).max(axis=2).astype(np.int32) * 3, 0, 255).astype(np.uint8), cv2.COLORMAP_INFERNO)
        s = rows[i]["ssim_active"]
        tiles += [(f"q{i} {tc(i, R.fps)} REF", x), (f"render  ssim {s:.3f}", y), ("diferenca x3", d)]
    contact_sheet(tiles, qa / "worst.png", cols=3, cell_w=400)
    if not a.no_video:
        hh = min(540, R.h) // 2 * 2
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(R.video), "-i", str(C.video), "-filter_complex",
                        f"[0:v]scale={R.w}:{R.h},format=gbrp,split[a][x];[1:v]scale={R.w}:{R.h},format=gbrp,split[b][y];[x][y]blend=all_mode=difference,lutrgb=r=val*3:g=val*3:b=val*3[d];"
                        f"[a][b][d]hstack=inputs=3,scale=-2:{hh},format=yuv420p[v]", "-map", "[v]", "-shortest", "-c:v", "libx264", "-crf", "18", "-movflags", "+faststart", str(qa / "side_by_side.mp4")], check=True)
    out = {"scores": D, "targets": GOAL, "passed": ok, "weakest": low, "not_measured": un, "details": det, "worst_frames": sorted(pick), "lpips_available": bool(lp), "per_frame": rows, "regions": reg}
    save_json(qa / "fidelity.json", out)
    md = ["# Relatório de fidelidade", "", f"Referência: {R.n} quadros a {R.fps:.3f} qps · Reconstrução: {C.n} quadros", "", "| Dimensão | Nota | Meta | Situação |", "|---|---|---|---|"]
    md += [f"| {k} | {D[k]:.1f} | {GOAL[k]} | {'atingida' if D[k] >= GOAL[k] else '**abaixo**'} |" if k in D else f"| {k} | não medido | {GOAL[k]} | verificar a olho |" for k in GOAL]
    md += ["", f"**Resultado:** {'todas as dimensões medidas atingem a meta' if ok else 'há dimensões abaixo da meta'}. Ponto mais fraco: {low}.", "", f"Piores quadros: {', '.join(f'q{i}' for i in sorted(pick))} (ver `worst.png` e `side_by_side.mp4`).", "",
           "As notas são medidas deste script, não porcentagem de fidelidade percebida. " + ("" if lp else "LPIPS não disponível neste ambiente. ") + "Timbre, intenção e sensação exigem revisão humana.", "", "## Detalhes", "", "```json", json.dumps(__import__("common").clean(det, 3), ensure_ascii=False, indent=1, default=float), "```", ""]
    (qa / "fidelity.md").write_text("\n".join(md), "utf-8")
    for k in GOAL:
        print(f"  {k:12} " + (f"{D[k]:5.1f}  meta {GOAL[k]}  {'ok' if D[k] >= GOAL[k] else 'ABAIXO'}" if k in D else "não medido"))
    print(f"{'Metas atingidas' if ok else 'Corrigir primeiro: ' + low} · piores quadros {sorted(pick)}")
    if L and L["frames"]:
        print(f"Render {'atrasado' if L['frames'] > 0 else 'adiantado'} em {abs(L['frames'])} quadro(s)")
    print(f"{qa}/fidelity.md · worst.png · side_by_side.mp4")


if __name__ == "__main__":
    main()
