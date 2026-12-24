#!/usr/bin/env python3
"""Morph de partículas com física integrada (mola amortecida + turbulência sem divergência + gravidade).
  python particles.py glyph:S dragao.png --font F.otf --out quadrosP --count 40000 --colors "#ffb347,#28e0b0"
Cada grão tem destino próprio (partição espacial, sem cruzamentos aleatórios), massa própria e hora de largar.
Origem ou destino em imagem colorida: --sample-colors usa as cores reais do pixel."""
import argparse, json, os, sys
import numpy as np
from PIL import Image, ImageColor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol


def sample(mask, n, rng):
    ys, xs = np.nonzero(mask)
    i = rng.permutation(np.resize(rng.permutation(len(ys)), n))
    s = max(np.ptp(xs), np.ptp(ys))
    p = np.stack([xs[i] + rng.random(n) - 0.5 - (xs.max() + xs.min()) / 2, ys[i] + rng.random(n) - 0.5 - (ys.max() + ys.min()) / 2], 1) / s
    return np.c_[p, rng.uniform(-0.06, 0.06, n)]


def assign(a, b):
    """Divide as duas nuvens pela mediana, no eixo mais longo, até casar 1 para 1: vizinho segue vizinho."""
    out = np.empty(len(a), int)
    stack = [(np.arange(len(a)), np.arange(len(b)))]
    while stack:
        i, j = stack.pop()
        if len(i) == 1:
            out[i] = j
            continue
        ax = int(np.argmax(np.ptp(a[i], 0) + np.ptp(b[j], 0)))
        h = len(i) // 2
        i, j = i[np.argpartition(a[i, ax], h)], j[np.argpartition(b[j, ax], h)]
        stack += [(i[:h], j[:h]), (i[h:], j[h:])]
    return out


def curl(p, t, f):
    """Rotacional de um potencial de senos: turbulência que não cria acúmulos."""
    x, y, z = (p * f).T
    s, c = np.sin, np.cos
    return np.stack([c(y + 1.3 * t) - s(z * 1.1 - t), c(z + 0.7 * t) - s(x * 0.9 + t), c(x - 1.1 * t) - s(y * 1.2 + 0.5 * t)], 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("target")
    ap.add_argument("--font")
    ap.add_argument("--out", default="framesP")
    ap.add_argument("--count", type=int, default=40000)
    ap.add_argument("--seconds", type=float, default=5)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", type=int, default=1080)
    ap.add_argument("--colors", default="#ffb347,#28e0b0")
    ap.add_argument("--bg", default="#07080c")
    ap.add_argument("--turbulence", type=float, default=1.0)
    ap.add_argument("--gravity", type=float, default=0.25)
    ap.add_argument("--release", default="right", choices=["right", "left", "up", "down", "center"])
    ap.add_argument("--orbit", type=float, default=18, help="graus que a câmera orbita")
    ap.add_argument("--sample-colors", action="store_true")
    ap.add_argument("--seed", type=int, default=7)
    a = ap.parse_args()
    rng = np.random.default_rng(a.seed)
    A = sample(ol.load_shape(a.source, a.font), a.count, rng)
    B = sample(ol.load_shape(a.target, a.font), a.count, rng)
    B = B[assign(A, B)]

    def cols(spec, P, flat):
        if a.sample_colors and not spec.startswith("glyph:"):
            im = Image.open(spec).convert("RGBA")
            m = np.asarray(im)
            on = np.asarray(Image.fromarray((ol.load_shape(spec, px=max(im.size)) * 255).astype(np.uint8)))
            ys, xs = np.nonzero(on)
            s = max(np.ptp(xs), np.ptp(ys))
            al = m[..., 3] > 128 if m[..., 3].min() < 128 else None
            ox, oy = (np.nonzero(al)[1].min(), np.nonzero(al)[0].min()) if al is not None else (0, 0)
            u = np.clip((P[:, 0] * s + (xs.max() + xs.min()) / 2 - 10 + ox).astype(int), 0, im.width - 1)
            v = np.clip((P[:, 1] * s + (ys.max() + ys.min()) / 2 - 10 + oy).astype(int), 0, im.height - 1)
            return (m[v, u, :3] / 255.0) ** 2.2
        return np.tile((np.array(ImageColor.getrgb(flat)) / 255.0) ** 2.2, (len(P), 1))

    ca, cb = a.colors.split(",")
    CA, CB = cols(a.source, A, ca), cols(a.target, B, cb)
    front = {"right": 0.5 - A[:, 0], "left": A[:, 0] + 0.5, "down": 0.5 - A[:, 1], "up": A[:, 1] + 0.5,
             "center": np.linalg.norm(A[:, :2], axis=1) * 1.5}[a.release]
    mass = rng.lognormal(0, 0.35, a.count)
    T = a.seconds
    go = 0.06 * T + 0.26 * T * ol.clamp01(front) + rng.uniform(0, 0.04 * T, a.count)
    back = go + 0.14 * T + 0.08 * T * rng.random(a.count)  # quando a mola do destino assume
    p, v = A.copy(), np.zeros_like(A)
    dt, sub = 1 / a.fps, 4
    n = round(T * a.fps)
    os.makedirs(a.out, exist_ok=True)
    S, bg = a.size, (np.array(ImageColor.getrgb(a.bg)) / 255.0) ** 2.2
    peak = 0
    for f in range(n):
        t = f * dt
        g = 1 + 0.35 * np.sin(np.pi * f / (n - 1))
        th = np.radians(a.orbit) * np.sin(np.pi * f / (n - 1))
        X = p[:, 0] * np.cos(th) + p[:, 2] * np.sin(th)
        Z = -p[:, 0] * np.sin(th) + p[:, 2] * np.cos(th)
        persp = 3 / (3 + Z)
        px, py = (X * persp * 0.72 / g ** 0.3 + 0.5) * S, (p[:, 1] * persp * 0.72 / g ** 0.3 + 0.5) * S
        k = ol.smooth((t - go) / np.maximum(T * 0.86 - go, 0.1))[:, None]
        hot = np.linalg.norm(v, axis=1)[:, None]
        C = (CA * (1 - k) + CB * k) * (1 + 0.5 * np.minimum(hot, 1.5)) / mass[:, None] ** 0.2
        im = np.zeros((S * S, 3))
        r = S / 1080 * 1.5 * persp
        R = int(np.ceil(r.max())) + 1
        ix, iy = np.floor(px).astype(int), np.floor(py).astype(int)
        cov = np.zeros(S * S)
        for dy in range(-R, R + 1):
            for dx in range(-R, R + 1):
                w = np.clip(r + 0.5 - np.hypot(ix + dx + 0.5 - px, iy + dy + 0.5 - py), 0, 1)
                ok = (w > 0) & (ix + dx >= 0) & (ix + dx < S) & (iy + dy >= 0) & (iy + dy < S)
                q = (iy[ok] + dy) * S + ix[ok] + dx
                cov += np.bincount(q, w[ok], S * S)
                for c in range(3):
                    im[:, c] += np.bincount(q, w[ok] * C[ok, c], S * S)
        al = 1 - np.exp(-cov * 1.4)[:, None]
        out = bg * (1 - al) + im / np.maximum(cov, 1e-6)[:, None] * al
        Image.fromarray((np.clip(out, 0, 1).reshape(S, S, 3) ** (1 / 2.2) * 255).astype(np.uint8)).save(f"{a.out}/{f:05d}.png")
        for i in range(sub):
            h, tt = dt / sub, t + i * dt / sub
            free = (tt >= go)[:, None]
            pull = ol.smooth((tt - back) / (0.2 * T))[:, None]
            w = 5.0 / T * (1 + 5 * pull)  # frequência natural; amortecimento crítico
            settle = 1 - ol.smooth((tt - 0.72 * T) / (0.14 * T))
            F = curl(p, tt * 0.9, 7.0) * 0.55 * a.turbulence * (1 - pull) * settle / mass[:, None] + w * w * (B - p) * np.maximum(pull, 0.05)
            F = F + np.array([0, a.gravity, 0]) * (1 - pull) - 2 * w * v
            v = np.where(free, v + F * h, 0)
            p = p + v * h
        peak = max(peak, float(np.linalg.norm(v, axis=1).max()))
    err = np.linalg.norm((p - B)[:, :2], axis=1)
    print(json.dumps({"quadros": n, "particulas": a.count, "erro_final_medio_%": round(float(err.mean()) * 100, 2),
                      "erro_final_p99_%": round(float(np.percentile(err, 99)) * 100, 2), "velocidade_max": round(peak, 2),
                      "alerta": "destino não assentou: aumente --seconds ou reduza --turbulence" if np.percentile(err, 99) > 0.02 else None},
                     ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
