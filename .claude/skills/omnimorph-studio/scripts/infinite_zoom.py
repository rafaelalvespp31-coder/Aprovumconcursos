#!/usr/bin/env python3
"""Zoom contínuo entre escalas: cada mundo mora dentro de um portal do anterior.
  python infinite_zoom.py viagem.json --out quadros [--scale .5] [--frames 0,40] [--check]
Mundos são imagens (render, foto, IA) ou quadros de um motor em pasta (mundo vivo). Velocidade constante em escala
logarítmica, com aceleração e freio; mundos fundem só na borda do portal, enquanto ele é pequeno na tela.
--check mede a emenda de cada portal e a ampliação máxima de cada imagem. Formato: references/infinite-scale.md"""
import argparse, glob, json, math, os, sys
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol


class World:
    def __init__(s, d, base, aspect):
        s.d, p = d, os.path.join(base, d["image"])
        s.files = sorted(glob.glob(p + "/*.png")) if os.path.isdir(p) else [p]
        if not s.files:
            raise ValueError(f"mundo vazio: {p}")
        s.aspect, s.cache = aspect, (None, None)
        s.portal = d.get("portal")  # {"x","y","w"} em fração da largura/altura; w = largura do portal

    def img(s, t):
        i = min(len(s.files) - 1, int(t * len(s.files)))
        if s.cache[0] != i:
            im = Image.open(s.files[i]).convert("RGB")
            w, h = im.size  # recorta ao formato do filme
            if w / h > s.aspect:
                c = round(h * s.aspect)
                im = im.crop(((w - c) // 2, 0, (w - c) // 2 + c, h))
            else:
                c = round(w / s.aspect)
                im = im.crop((0, (h - c) // 2, w, (h - c) // 2 + c))
            s.cache = (i, im)
        return s.cache[1]


def travel(cfg, n):
    """Posição na viagem (0..mundos-1) por quadro, com ritmo: pausas em `stops` [{at, hold}]."""
    N = len(cfg["worlds"]) - 1
    ks = cfg.get("pace") or [[0, 0], [1, N]]
    T, V = np.array(ks, float).T
    m = np.gradient(V, T) if len(T) > 2 else np.zeros(2)
    m[0] = m[-1] = 0
    d = np.diff(V) / np.diff(T)
    for i in range(1, len(T) - 1):  # monótono: a câmera nunca recua sem querer
        m[i] = 0 if d[i - 1] * d[i] <= 0 else 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])
    t = np.linspace(0, 1, n)
    i = np.clip(np.searchsorted(T, t, side="right") - 1, 0, len(T) - 2)
    h = np.diff(T)[i]
    x = (t - T[i]) / h
    v = (2 * x ** 3 - 3 * x ** 2 + 1) * V[i] + (x ** 3 - 2 * x ** 2 + x) * h * m[i] + (-2 * x ** 3 + 3 * x ** 2) * V[i + 1] + (x ** 3 - x ** 2) * h * m[i + 1]
    return v[::-1] if cfg.get("direction", "in") == "out" else v


def view(portal, f):
    """Janela visível (centro, largura) no mundo externo quando a viagem está na fração f até o portal."""
    w = portal["w"] ** f
    p = np.array([portal["x"], portal["y"]])
    fix = (p - 0.5 * portal["w"]) / (1 - portal["w"])  # ponto fixo da homotetia: trajetória reta, sem deriva lateral
    return fix + (0.5 - fix) * w, w


def crop(im, c, w, size):
    W, H = im.size
    q = (W * w / size[0], 0, (c[0] - w / 2) * W, 0, H * w / size[1], (c[1] - w / 2) * H)
    if q[0] > 1.5:  # reduz antes para não cintilar
        k = int(q[0])
        im = im.reduce(k)
        q = tuple(v / k for v in q)
    return im.transform(size, Image.AFFINE, q, Image.BICUBIC)


def mask(size, f, portal, soft):
    """Janela do mundo interno já visível dentro do externo."""
    c, w = view(portal, f)
    cx, cy, r = (portal["x"] - c[0]) / w + 0.5, (portal["y"] - c[1]) / w + 0.5, portal["w"] / w / 2
    x = (np.arange(size[0]) + 0.5) / size[0]
    y = (np.arange(size[1]) + 0.5) / size[1]
    shape = portal.get("shape", "ellipse")
    if shape == "circle":  # redondo na tela; r = meia altura do portal
        d = np.hypot((x - cx)[None] * size[0] / size[1], (y - cy)[:, None]) / r
    elif shape == "ellipse":
        d = np.hypot((x - cx)[None], (y - cy)[:, None]) / r
    else:
        d = np.maximum(np.abs(x - cx)[None], np.abs(y - cy)[:, None]) / r
    return ol.smooth((1 - d) / soft), (cx, cy, r)


def frame(cfg, W, pos, t, size):
    i = int(min(max(pos, 0), len(W) - 1 - 1e-9)) if len(W) > 1 else 0
    f = pos - i
    if i + 1 >= len(W):
        return np.asarray(W[-1].img(t).resize(size, Image.LANCZOS), np.float32)
    p = W[i].portal
    out = np.asarray(crop(W[i].img(t), *view(p, f), size), np.float32)
    m, (cx, cy, r) = mask(size, f, p, p.get("soft", 0.35))
    # o mundo interno acende enquanto o portal cresce; no fim ele cobre a tela toda e a máscara some
    a = ol.smooth((f - p.get("wake", 0.15)) / 0.45)
    if p.get("reveal") == "dark":  # o mundo interno mora ATRÁS: aparece só onde o externo é escuro (vão da letra, pupila)
        box, _ = mask(size, f, {**p, "shape": p.get("shape", "box")}, p.get("soft", 0.12))
        lum = Image.fromarray(np.uint8(out.max(-1).clip(0, 255))).filter(ImageFilter.GaussianBlur(max(1, size[0] / 900)))
        m = box * (1 - ol.smooth((np.asarray(lum, float) / 255 - 0.06) / 0.16))
    full = ol.smooth((f - (0.93 if p.get("reveal") == "dark" else 0.72)) / (0.07 if p.get("reveal") == "dark" else 0.28))
    m = (m * (1 - full) + full) * a
    w_in = 2 * r
    q = (W[i + 1].img(t).width / (size[0] * w_in), 0, (0.5 - cx / w_in) * W[i + 1].img(t).width,
         0, W[i + 1].img(t).height / (size[1] * w_in), (0.5 - cy / w_in) * W[i + 1].img(t).height)
    im = W[i + 1].img(t)
    if q[0] > 1.5:
        k = int(q[0])
        im, q = im.reduce(k), tuple(v / k for v in q)
    pad = Image.fromarray(np.pad(np.asarray(im), ((2, 2), (2, 2), (0, 0)), "edge"))
    inner = np.asarray(pad.transform(size, Image.AFFINE, (q[0], 0, q[2] + 2, 0, q[4], q[5] + 2), Image.BICUBIC), np.float32)
    return out * (1 - m[..., None]) + inner * m[..., None]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("journey")
    ap.add_argument("--out", default="framesZ")
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--frames", default="all")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    cfg = json.load(open(a.journey))
    me = cfg["meta"]
    w, h = me["resolution"]
    size = (round(w * a.scale / 2) * 2, round(h * a.scale / 2) * 2)
    base = os.path.dirname(os.path.abspath(a.journey))
    W = [World(d, base, w / h) for d in cfg["worlds"]]
    for i, e in enumerate(W[:-1]):
        if not e.portal or not 0.004 <= e.portal["w"] <= 0.5:
            sys.exit(f"mundo {i}: portal ausente ou w fora de 0.004..0.5")
        m = e.portal["w"] / 2
        if not (m <= e.portal["x"] <= 1 - m and m <= e.portal["y"] <= 1 - m):
            sys.exit(f"mundo {i}: portal sai da imagem")
    n = round(me["fps"] * me["duration"])
    pos = travel(cfg, n)
    rep = []
    for i, e in enumerate(W[:-1]):
        A = np.asarray(crop(e.img(0), (e.portal["x"], e.portal["y"]), e.portal["w"], (64, 36)), float)
        B = np.asarray(W[i + 1].img(0).resize((64, 36), Image.BILINEAR), float)
        up = w / (e.img(0).width * e.portal["w"] ** 0.72)  # depois disso o mundo interno já domina a tela
        rep.append({"portal": f"{i}->{i + 1}", "diferenca_de_cor_%": round(float(np.abs(A.mean((0, 1)) - B.mean((0, 1))).mean() / 2.55), 1),
                    "ampliacao_visivel_max": round(float(up), 1), "zoom": round(1 / e.portal["w"])})
    sp = np.abs(np.diff(pos)) * np.log2([1 / e.portal["w"] for e in W[:-1]] + [1]).max() * me["fps"]
    warn = [f"portal {r['portal']}: cor média difere {r['diferenca_de_cor_%']}%, a troca pode ser percebida" for r in rep if r["diferenca_de_cor_%"] > 18]
    warn += [f"mundo {r['portal'][0]}: ampliado {r['ampliacao_visivel_max']}x, vai borrar; use imagem maior ou portal mais largo" for r in rep if r["ampliacao_visivel_max"] > 6]
    if sp.max() > 4.5:
        warn.append(f"pico de {sp.max():.1f} oitavas/s: rápido demais para ler; alongue a duração")
    print(json.dumps({"quadros": n, "mundos": len(W), "zoom_total": f"10^{sum(math.log10(1 / e.portal['w']) for e in W[:-1]):.1f}",
                      "velocidade_max_oitavas_s": round(float(sp.max()), 2), "portais": rep, "avisos": warn}, ensure_ascii=False, indent=1))
    if a.check:
        return
    os.makedirs(a.out, exist_ok=True)
    for f in range(n) if a.frames == "all" else map(int, a.frames.split(",")):
        k = me.get("blur", 1)
        acc = 0
        for j in range(k):  # desfoque radial real: média de subquadros
            q = f + 0.5 * j / k
            acc = acc + frame(cfg, W, float(np.interp(q, np.arange(n), pos)), f / max(1, n - 1), size)
        Image.fromarray(np.clip(acc / k, 0, 255).astype(np.uint8)).save(f"{a.out}/{f:05d}.png")


if __name__ == "__main__":
    main()
