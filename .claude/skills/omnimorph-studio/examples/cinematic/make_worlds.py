#!/usr/bin/env python3
"""Gera os quatro mundos de olho-universo.journey.json (procedural, sem imagens externas). Uso: python make_worlds.py PASTA"""
import math, os, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

OUT = sys.argv[1]
FONT = sys.argv[2] if len(sys.argv) > 2 else "/usr/share/fonts/opentype/inter/Inter-Bold.otf"
W, H = 2880, 1620
rng = np.random.default_rng(11)
os.makedirs(OUT, exist_ok=True)
Y, X = np.mgrid[0:H, 0:W].astype(np.float32)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a * (1 - t[..., None]) + np.array(b, np.float32) * t[..., None]
save = lambda a, n: Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).save(f"{OUT}/{n}.png")


def noise(u, v, period):
    """Ruído de valor em coordenadas arbitrárias; u periódico."""
    g = rng.random((period + 2, period), np.float32)
    x, y = (u * period) % period, np.clip(v, 0, 0.999) * period
    i, j = x.astype(int), y.astype(int)
    f, h = x - i, y - j
    f, h = f * f * (3 - 2 * f), h * h * (3 - 2 * h)
    a, b = g[j, i % period] * (1 - f) + g[j, (i + 1) % period] * f, g[j + 1, i % period] * (1 - f) + g[j + 1, (i + 1) % period] * f
    return a * (1 - h) + b * h


fbm = lambda u, v, p, o=6: sum(noise(u, v, p * 2 ** k) / 2 ** k for k in range(o)) / (2 - 2 ** (1 - o))

# 1. palavra: o miolo do primeiro O abriga o olho
bg = np.array([0.02, 0.022, 0.03])
im = Image.new("RGB", (W, H), tuple((bg * 255).astype(int)))
d = ImageDraw.Draw(im)
f = ImageFont.truetype(FONT, 860)
x0, y0, x1, y1 = d.textbbox((0, 0), "OLHO", font=f)
ox, oy = (W - (x1 - x0)) / 2 - x0, (H - (y1 - y0)) / 2 - y0
d.text((ox, oy), "OLHO", font=f, fill=(236, 226, 206))
b = d.textbbox((ox, oy), "O", font=f)
im.save(f"{OUT}/1-palavra.png")
print("portal 1: x %.4f y %.4f" % ((b[0] + b[2]) / 2 / W, (b[1] + b[3]) / 2 / H))

# 2. olho: íris com fibras; pupila = portal
r, a = np.hypot(X - W / 2, Y - H / 2) / H, np.arctan2(Y - H / 2, X - W / 2) / (2 * math.pi) + 0.5
fib = fbm(a, np.clip(r * 1.2, 0, 1), 90, 4)
fib2 = fbm(a, r * 0.25, 260, 3)
q = np.clip((r - 0.13) / 0.29, 0, 1)
iris = mix(np.broadcast_to(np.array([0.95, 0.55, 0.12], np.float32), (H, W, 3)), [0.05, 0.36, 0.42], sm(0.12, 0.5, q + 0.25 * (fib - 0.5)))
iris = iris * (0.25 + 1.25 * (0.55 * fib + 0.45 * fib2) ** 1.4)[..., None] * (1 - 0.85 * sm(0.8, 1, q))[..., None]
eye = mix(iris, [0.55, 0.5, 0.47], sm(0.415, 0.43, r)) * (1 - 0.97 * sm(0.42, 0.49, r))[..., None]
eye = eye * sm(0.118, 0.14, r + 0.012 * (fib2 - 0.5))[..., None] + np.array([0.012, 0.013, 0.02]) * (1 - sm(0.118, 0.14, r))[..., None]
gl = np.exp(-(((X / W - 0.415) / 0.018) ** 2 + ((Y / H - 0.32) / 0.045) ** 4))
save(eye + gl[..., None] * 0.9, "2-olho")

# 3. galáxia: braços logarítmicos; um ponto do braço = portal
th = np.radians(-28)
gx, gy = (X - W / 2) / H, (Y - H / 2) / H
u, v = gx * math.cos(th) + gy * math.sin(th), (-gx * math.sin(th) + gy * math.cos(th)) / 0.52
gr, ga = np.hypot(u, v) + 1e-4, np.arctan2(v, u)
cl = fbm(ga / (2 * math.pi) + 0.5 + 0.35 * np.log(gr + 0.05), np.clip(gr, 0, 1), 10, 7)
arm = (0.5 + 0.5 * np.cos(2 * ga - 7.5 * np.log(gr + 0.03))) ** 2.2
disk = np.exp(-gr * 3.6)
g = (disk * arm * (0.25 + 1.6 * cl ** 2) * 1.9)[..., None] * np.array([0.42, 0.62, 1.0]) + (np.exp(-gr * 13) * 1.5)[..., None] * np.array([1, 0.83, 0.58])
g = g + (disk * arm * sm(0.55, 0.75, cl) * 1.1)[..., None] * np.array([1.0, 0.32, 0.5])
g = g + np.array([0.012, 0.013, 0.02])
st = np.zeros((H, W), np.float32)
n = 16000
st[rng.integers(0, H, n), rng.integers(0, W, n)] = rng.pareto(2.2, n).clip(0, 9) * 0.35
s1 = np.asarray(Image.fromarray(np.uint8(np.clip(st, 0, 1) * 255)).filter(ImageFilter.GaussianBlur(1.3)), np.float32) / 255 * 5
save(1 - np.exp(-1.5 * (g + s1[..., None])), "3-galaxia")

# 4. planeta: chegada
sx, sy = (X - W / 2) / H / 0.36, (Y - H / 2) / H / 0.36
rr = np.hypot(sx, sy)
z = np.sqrt(np.clip(1 - rr ** 2, 0, 1))
lon, lat = np.arctan2(sx, z) / (2 * math.pi) + 0.5, np.arcsin(np.clip(sy, -1, 1)) / math.pi + 0.5
h = fbm(lon, lat * 0.5, 9, 8)
land = sm(0.5, 0.53, h)
col = mix(np.broadcast_to(np.array([0.02, 0.10, 0.25], np.float32), (H, W, 3)), [0.13, 0.24, 0.09], land)
col = mix(col, [0.42, 0.33, 0.2], sm(0.57, 0.66, h))
col = mix(col, [0.9, 0.93, 0.97], np.maximum(sm(0.38, 0.45, np.abs(lat - 0.5) + 0.1 * (h - 0.5)), sm(0.5, 0.72, fbm(lon + 0.12 * h, lat * 0.5, 14, 7)) * 0.85))
lit = np.clip(-0.55 * sx - 0.45 * sy + 0.72 * z, 0, 1)
p = col * (lit ** 0.8 * 1.35 + 0.012)[..., None]
p = p + ((1 - z) ** 3 * lit * 0.9)[..., None] * np.array([0.35, 0.6, 1.0])
halo = np.exp(-np.clip(rr - 1, 0, None) * 26) * np.clip(-0.55 * sx - 0.45 * sy + 0.35, 0, 1) * 0.7
sky = s1[..., None] * 0.8 + np.array([0.012, 0.013, 0.02]) + halo[..., None] * np.array([0.3, 0.55, 1.0])
e = sm(0.997, 1.003, rr)[..., None]
save(p * (1 - e) + sky * e, "4-planeta")
