#!/usr/bin/env python3
"""Morph 2D por correspondência de contorno (sem dissolve): cada ponto da borda tem um destino.
  python morph2d.py glyph:S cobra.png --font F.otf --out quadros2d --seconds 3 --colors "#111111,#0a8f6a" --bg "#f4f1ea"
  opções: --stagger .35 --direction right|left|up|down   --svg caminhos.json (morph para web)   --size 1080
Buracos e partes sem par nascem de, ou fecham em, um ponto da borda vizinha."""
import argparse, json, math, os, sys
import numpy as np
from PIL import Image, ImageColor, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as mo
import omnilib as ol

FEEL = []  # comportamento de material escolhido na linha de comando

N = 220


def norm(mask):
    """Contornos centrados, maior dimensão = 1."""
    ys, xs = np.nonzero(mask)
    s = max(np.ptp(xs), np.ptp(ys))
    c = np.array([(xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2])
    cs = [(q - c) / s for q in ol.contours(mask) if abs(ol.area(q)) > 0.0004 * s * s]
    sg = np.sign(ol.area(cs[0]))
    return [q for q in cs if np.sign(ol.area(q)) == sg], [q for q in cs if np.sign(ol.area(q)) != sg]


def feats(p):
    t = np.roll(p, -2, 0) - np.roll(p, 2, 0)
    return p, t / (np.linalg.norm(t, axis=1, keepdims=True) + 1e-9)


def match(a, b):
    """DTW cíclico: testa vários inícios em b e devolve pares de índices."""
    if np.sign(ol.area(a)) != np.sign(ol.area(b)):
        b = b[::-1]
    pa, ta = feats(ol.resample(a, N, True))
    pb, tb = feats(ol.resample(b, N, True))
    ca, cb = (pa - pa.min(0)) / np.ptp(pa, 0), (pb - pb.min(0)) / np.ptp(pb, 0)
    cost = ((ca[:, None] - cb[None]) ** 2).sum(-1) * 2 + 0.5 * (1 - ta @ tb.T)
    starts = np.unique(np.r_[np.argsort(cost[0])[:10], np.arange(0, N, N // 14)])
    C = np.stack([np.roll(cost, -s, 1) for s in starts])
    D = np.full((len(starts), N, N), np.inf)
    D[:, 0, 0] = C[:, 0, 0]
    pen = 0.02  # custo de esticar: evita que muitos pontos colapsem num só
    for k in range(1, 2 * N - 1):  # antidiagonais
        i = np.arange(max(0, k - N + 1), min(N, k + 1))
        j = k - i
        best = np.full((len(starts), len(i)), np.inf)
        g = (i > 0) & (j > 0)
        best[:, g] = D[:, i[g] - 1, j[g] - 1]
        g = i > 0
        best[:, g] = np.minimum(best[:, g], D[:, i[g] - 1, j[g]] + pen)
        g = j > 0
        best[:, g] = np.minimum(best[:, g], D[:, i[g], j[g] - 1] + pen)
        D[:, i, j] = best + C[:, i, j]
    q = int(np.argmin(D[:, -1, -1]))
    d, i, j, pairs = D[q], N - 1, N - 1, [(N - 1, N - 1)]
    while i or j:
        opt = []
        if i and j:
            opt.append((d[i - 1, j - 1], i - 1, j - 1))
        if i:
            opt.append((d[i - 1, j] + pen, i - 1, j))
        if j:
            opt.append((d[i, j - 1] + pen, i, j - 1))
        _, i, j = min(opt)
        pairs.append((i, j))
    ia, ib = np.array(pairs[::-1]).T
    return pa[ia], pb[(ib + starts[q]) % N], float(D[q, -1, -1] / len(pairs))


def pair_all(A, B, hosts):
    """Pareia por posição+área; sobras colapsam no ponto mais próximo do hospedeiro."""
    out, A, B = [], list(A), list(B)
    f = lambda c: np.r_[(c.max(0) + c.min(0)) / 2, math.sqrt(abs(ol.area(c)))]
    while A and B:
        d = [[np.linalg.norm(f(x) - f(y)) for y in B] for x in A]
        i, j = np.unravel_index(np.argmin(d), (len(A), len(B)))
        out.append(match(A.pop(i), B.pop(j)))
    for rest, born, host in ((A, False, hosts[1]), (B, True, hosts[0])):
        for c in rest:
            c = ol.resample(c, N, True)
            h = np.vstack(host)
            p = h[np.argmin(np.linalg.norm(h - c.mean(0), axis=1))]
            pt = np.repeat(p[None], N, 0)
            out.append((pt, c, 0.0) if born else (c, pt, 0.0))
    return out


def build(src, dst):
    (ao, ah), (bo, bh) = src, dst
    return [(p, q, False, e) for p, q, e in pair_all(ao, bo, (ao, bo))] + [(p, q, True, e) for p, q, e in pair_all(ah, bh, (ao, bo))]


def at(pairs, t, stagger, axis, over):
    out = []
    for p, q, hole, _ in pairs:
        ph = ol.clamp01((p @ axis) + 0.5)
        k = mo.staged(t, {"window": (0, 1), "stagger": stagger, **({"feel": FEEL[0]} if FEEL else {"overshoot": over})}, ph)[:, None]
        out.append((p * (1 - k) + q * k, hole))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("target")
    ap.add_argument("--font")
    ap.add_argument("--out", default="frames2d")
    ap.add_argument("--seconds", type=float, default=3)
    ap.add_argument("--hold", type=float, default=0.5, help="repouso no início e no fim, em segundos")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", type=int, default=1080)
    ap.add_argument("--colors", default="#111111,#111111")
    ap.add_argument("--bg", default="#ffffff")
    ap.add_argument("--feel", choices=sorted(mo.FEEL), help="move-se como este material")
    ap.add_argument("--stagger", type=float, default=0.3)
    ap.add_argument("--overshoot", type=float, default=0.04)
    ap.add_argument("--direction", default="right", choices=["right", "left", "up", "down"])
    ap.add_argument("--svg")
    a = ap.parse_args()
    FEEL[:] = [a.feel] if a.feel else []
    mo.DUR[0] = a.seconds
    ma, mb = ol.load_shape(a.source, a.font), ol.load_shape(a.target, a.font)
    pairs = build(norm(ma), norm(mb))
    axis = np.array({"right": (1, 0), "left": (-1, 0), "down": (0, 1), "up": (0, -1)}[a.direction], float)
    n, h = max(2, round(a.seconds * a.fps)), round(a.hold * a.fps)
    ts = [0] * h + [i / (n - 1) for i in range(n)] + [1] * h
    os.makedirs(a.out, exist_ok=True)
    c0, c1 = [np.array(ImageColor.getrgb(c)) for c in a.colors.split(",")]
    S = a.size * 2
    areas = []
    for f, t in enumerate(ts):
        im = Image.new("RGB", (S, S), a.bg)
        d = ImageDraw.Draw(im)
        col = tuple((c0 + (c1 - c0) * float(ol.smooth(t))).astype(int))
        ps = at(pairs, t, a.stagger, axis, a.overshoot)
        areas.append(sum(-abs(ol.area(p)) if hole else abs(ol.area(p)) for p, hole in ps))
        for p, hole in ps:
            if np.ptp(p, 0).max() > 1e-3:
                d.polygon([tuple(x) for x in (p * 0.72 + 0.5) * S], fill=a.bg if hole else col)
        im.resize((a.size, a.size), Image.LANCZOS).save(f"{a.out}/{f:05d}.png")
    if a.svg:
        enc = lambda P: " ".join("M" + "L".join(f"{x * 100:.2f} {y * 100:.2f}" for x, y in p) + "Z" for p in P)
        json.dump({"viewBox": "-60 -60 120 120", "fill-rule": "evenodd", "from": enc([p for p, *_ in pairs]), "to": enc([q for _, q, *_ in pairs]),
                   "nota": "mesmo número e ordem de vértices: interpolável ponto a ponto"}, open(a.svg, "w"), ensure_ascii=False)
    end = [areas[0], areas[-1]]
    print(json.dumps({"quadros": len(ts), "contornos": len(pairs), "nascem_ou_fecham": sum(e == 0 for *_, e in pairs),
                      "custo_de_correspondencia": round(max(e for *_, e in pairs), 3),
                      "area_minima_relativa": round(min(areas) / min(end), 2),
                      "alerta": "a forma murcha no meio: aumente --stagger, troque a direção ou use strand/volumetric" if min(areas) < 0.6 * min(end) else None},
                     ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
