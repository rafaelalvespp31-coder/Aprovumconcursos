"""Biblioteca de construção de mundos (numpy/scipy; sem Blender).

Texturas PBR ladrilháveis, alvenaria pedra a pedra, árvores, relevo e escrita no formato "a3d world".
Todo gerador recebe `level`: "master" (offline) ou 0,1,2 (LOD web). Mesma semente = mesmo mundo em qualquer nível.
Convenção: metros, Z para cima (Blender). A escrita web converte para Y para cima.
"""
import json
import math
import os
import struct

import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import cKDTree


# ====================================================================== ruído
def fft_noise(n, beta=2.0, lo=1, hi=None, seed=0, aniso=(1, 1)):
    """Ruído periódico (ladrilha sem emenda), espectro 1/f^beta entre as frequências lo..hi. Normal(0,1)."""
    r = np.random.default_rng(seed); f = np.fft.fft2(r.standard_normal((n, n)))
    fy, fx = np.meshgrid(np.fft.fftfreq(n) * n * aniso[1], np.fft.fftfreq(n) * n * aniso[0], indexing="ij"); k = np.hypot(fx, fy)
    amp = np.where((k >= lo) & (k <= (hi or n)), np.maximum(k, 1e-6) ** (-beta / 2), 0)
    x = np.fft.ifft2(f * amp).real
    return ((x - x.mean()) / (x.std() + 1e-9)).astype(np.float32)


def worley(n, cells, seed=0, k=2, warp=0.0):
    """Distâncias F1..Fk periódicas (em células) e id da célula mais próxima."""
    r = np.random.default_rng(seed); g = np.stack(np.meshgrid(np.arange(cells), np.arange(cells), indexing="ij"), -1).reshape(-1, 2)
    p = (g + r.random(g.shape)) / cells; t = cKDTree(p % 1.0, boxsize=1.0)
    y, x = np.meshgrid((np.arange(n) + .5) / n, (np.arange(n) + .5) / n, indexing="ij")
    if warp: y, x = (y + warp / cells * fft_noise(n, 2.2, 3, 90, seed + 500)) % 1, (x + warp / cells * fft_noise(n, 2.2, 3, 90, seed + 501)) % 1
    d, i = t.query(np.stack([y, x], -1), k=k); return d.astype(np.float32) * cells, i[..., 0]


class Noise3:
    """Ruído suave 3D determinístico para deslocar geometria em coordenadas de mundo."""
    def __init__(self, seed=0, n=48):
        self.g = ndi.gaussian_filter(np.random.default_rng(seed).standard_normal((n,) * 3), 0.7, mode="wrap"); self.g /= self.g.std(); self.n = n

    def __call__(self, p, scale, octaves=1):
        p = np.asarray(p, float); s = p.shape[:-1]; q = (p.reshape(-1, 3) / scale).T; o, a = 0, 1
        for _ in range(octaves):
            o = o + a * ndi.map_coordinates(self.g, q, order=1, mode="grid-wrap"); q = q * 2.03 + 11.7; a *= .5
        return np.asarray(o).reshape(s)


def smoothstep(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)


def lerp3(a, b, t):
    return np.asarray(a, np.float32) + (np.asarray(b, np.float32) - np.asarray(a, np.float32)) * t[..., None]


# ====================================================================== texturas PBR
def finish(col, height, rough, size_m, strength=1.0, ao_px=10, metal=0.0, alpha=None):
    """Altura em metros -> normal (convenção OpenGL/glTF, +Y para cima), ORM e cor sRGB em uint8."""
    n = height.shape[0]; px = size_m / n; gy, gx = np.gradient(np.pad(height, 1, mode="wrap")); gx, gy = gx[1:-1, 1:-1] / px * strength, gy[1:-1, 1:-1] / px * strength
    nv = np.stack([-gx, gy, np.ones_like(gx)], -1); nv /= np.linalg.norm(nv, axis=-1, keepdims=True)      # linha 0 = topo da imagem
    d = ndi.gaussian_filter(height, ao_px, mode="wrap") - height; ao = np.clip(1 - np.clip(d, 0, None) / (np.abs(d).max() * .75 + 1e-9), .25, 1)
    srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - .055)
    u8 = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    base = u8(srgb(col)); base = base if alpha is None else np.dstack([base, u8(alpha)])
    return {"base": base, "normal": u8(nv * .5 + .5), "orm": u8(np.stack([ao, np.clip(rough, .04, 1), np.full_like(ao, metal)], -1)), "size_m": size_m}


def tex_limestone(n=2048):
    s = 1.6; broad = fft_noise(n, 2.4, 1, 14, 1); mid = fft_noise(n, 1.8, 8, 160, 2); fine = fft_noise(n, 1.0, 120, None, 3)
    d, _ = worley(n, 70, 4); pits = smoothstep(.34, .12, d[..., 0]) * smoothstep(.1, 1.0, fft_noise(n, 2, 3, 30, 5)); d2, _ = worley(n, 190, 6); micro = smoothstep(.3, .1, d2[..., 0]) * smoothstep(-.2, .8, mid)
    chis = fft_noise(n, .8, 40, 160, 7, (1, .18)) * smoothstep(-.3, .9, fft_noise(n, 2, 1, 7, 8))
    h = .0022 * broad + .0011 * mid + .00028 * fine - .0042 * pits - .0016 * micro + .0004 * chis
    c = lerp3((.36, .285, .20), (.56, .475, .355), smoothstep(-1.8, 1.8, broad + .7 * mid)); c = c * (1 + .055 * fine)[..., None]
    iron = smoothstep(.9, 2.0, fft_noise(n, 2.2, 2, 40, 9)); c = lerp3(c, (.40, .22, .095), .55 * iron)
    lich = smoothstep(1.05, 1.5, fft_noise(n, 1.9, 5, 90, 10)); c = lerp3(c, (.30, .305, .25), .75 * lich); och = smoothstep(1.75, 2.1, fft_noise(n, 1.8, 7, 110, 11)); c = lerp3(c, (.50, .30, .06), .7 * och)
    c = c * (1 - .5 * pits - .3 * micro)[..., None]; h = h + .0005 * lich
    return finish(c, h, .82 + .05 * mid + .08 * lich, s)


def tex_mortar(n=1024):
    s = 1.0; g = fft_noise(n, .6, 90, 420, 21); b = fft_noise(n, 2.2, 1, 24, 22); d, i = worley(n, 85, 23); peb = smoothstep(.42, .1, d[..., 0]) * (np.random.default_rng(1).random(85 * 85)[i] > .55)
    c = lerp3((.25, .195, .135), (.42, .345, .25), smoothstep(-2, 2, b + .5 * g)); c = lerp3(c, (.44, .40, .34), .5 * peb)
    return finish(c, .0011 * g + .004 * b + .0022 * peb, .93 + .03 * g, s)


def tex_terracotta(n=1024):
    s = .8; b = fft_noise(n, 2.2, 1, 20, 31); m = fft_noise(n, 1.4, 14, 200, 32); f = fft_noise(n, .7, 130, None, 33); st = fft_noise(n, 1.2, 8, 260, 34, (1, .12))
    c = lerp3((.30, .105, .05), (.53, .235, .125), smoothstep(-1.9, 1.9, b + .5 * m)); c = lerp3(c, (.60, .40, .27), .4 * smoothstep(.7, 1.9, fft_noise(n, 2, 3, 60, 35)))
    li = smoothstep(.85, 1.4, fft_noise(n, 1.8, 6, 120, 36)); c = lerp3(c, (.17, .165, .125), .8 * li); w = smoothstep(1.6, 2.1, fft_noise(n, 1.7, 9, 120, 37)); c = lerp3(c, (.45, .43, .33), .8 * w)
    return finish(c * (1 + .06 * f + .05 * st)[..., None], .0007 * m + .00022 * f + .0004 * st + .0005 * li, .8 + .06 * m + .06 * li, s)


def tex_wood(n=1024):
    """Veio ao longo de V. Madeira de carvalho envelhecida ao tempo."""
    s = 1.0; w = fft_noise(n, 2.4, 1, 10, 41, (.3, 1)); g = fft_noise(n, 1.1, 30, 420, 42, (.025, 1)); g2 = fft_noise(n, 1.5, 8, 90, 43, (.05, 1)); u = np.arange(n) / n
    rings = np.sin(2 * np.pi * (u[None] * 14 + .55 * w + .12 * g2)); crack = smoothstep(1.7, 2.5, fft_noise(n, 1.0, 20, 200, 44, (.015, 1)))
    c = lerp3((.115, .072, .042), (.27, .185, .118), smoothstep(-2.2, 2.2, g + .8 * rings + .6 * g2)); grey = smoothstep(-1.2, 1.6, .75 * fft_noise(n, 1.5, 3, 90, 45, (.045, 1)) + .5 * g2); c = lerp3(c, (.235, .205, .170), .62 * grey)
    return finish(c * (1 - .75 * crack)[..., None], .0005 * g + .0005 * rings + .0004 * g2 - .003 * crack, .74 + .06 * g + .1 * grey, s, ao_px=5)


def tex_dirt(n=2048):
    s = 2.4; b = fft_noise(n, 2.2, 1, 20, 51); f = fft_noise(n, .9, 60, None, 52); h = .010 * b + .0014 * f; c = lerp3((.185, .125, .075), (.36, .265, .175), smoothstep(-2, 2, b + .6 * f))
    r = np.random.default_rng(5)
    for cells, amp, thr, sd in ((26, .017, .62, 53), (62, .008, .5, 54), (150, .0032, .42, 55)):               # seixos em três granulometrias
        d, i = worley(n, cells, sd); on = (r.random(cells * cells) > thr)[i]; rad = (.22 + .2 * r.random(cells * cells))[i]; q = np.clip(1 - (d[..., 0] / rad) ** 2, 0, 1) * on; dome = np.sqrt(q)
        tint = lerp3((.27, .225, .17), (.47, .425, .36), r.random(cells * cells).astype(np.float32)[i]); k = smoothstep(.05, .5, dome); c = c * (1 - k[..., None]) + tint * (1 + .07 * f)[..., None] * k[..., None]; h = np.maximum(h, h * .3 + amp * dome * 1.0 + .001 * f * dome)
    return finish(c, h, .9 + .04 * f, s, ao_px=8)


def tex_grass(n=2048):
    """Solo com palha e folhas rasteiras: traços reais rasterizados, não ruído."""
    s = 1.8; r = np.random.default_rng(6); b = fft_noise(n, 2.2, 1, 16, 61); f = fft_noise(n, .9, 60, None, 62); h = .006 * b + .001 * f; c = lerp3((.16, .12, .072), (.28, .22, .14), smoothstep(-2, 2, b + .5 * f))
    N = 26000; x, y, a = r.random(N) * n, r.random(N) * n, r.random(N) * 2 * np.pi; L = r.uniform(.025, .085, N) / s * n; W = r.uniform(.9, 2.3, N); cur = r.normal(0, .5, N); lvl = r.random(N) * .012; green = np.clip(r.normal(.52, .3, N) + .2 * b[y.astype(int) % n, x.astype(int) % n], 0, 1)
    col = lerp3((.52, .42, .235), (.185, .235, .070), green.astype(np.float32)) * r.uniform(.65, 1.25, N)[:, None]
    for t in np.linspace(0, 1, 74):
        aa = a + cur * t; px = x + np.cos(aa) * L * t; py = y + np.sin(aa) * L * t; hw = W * (1 - t ** 3); z = lvl + .010 * np.sin(t * np.pi)
        for o in (-1, -.5, 0, .5, 1):
            ix = (px - np.sin(aa) * hw * o).astype(int) % n; iy = (py + np.cos(aa) * hw * o).astype(int) % n; zz = z + .002 * (1 - abs(o)); m = zz > h[iy, ix] - .002; ix, iy = ix[m], iy[m]; h[iy, ix] = zz[m]; c[iy, ix] = (col * (.72 + .4 * t) * (1 - .22 * abs(o)))[m]
    return finish(c, ndi.gaussian_filter(h, .7, mode="wrap"), .86 + .04 * f, s, ao_px=7)


def tex_rock(n=2048):
    s = 3.0; b = fft_noise(n, 2.5, 1, 18, 71); m = fft_noise(n, 1.7, 10, 200, 72); f = fft_noise(n, .9, 100, None, 73); d, i = worley(n, 7, 74, warp=.30); d2, i2 = worley(n, 24, 75, warp=.34); crack = smoothstep(.07, 0, d[..., 1] - d[..., 0]) + .55 * smoothstep(.07, 0, d2[..., 1] - d2[..., 0]) * smoothstep(-.2, .8, b); r = np.random.default_rng(8)
    strata = np.abs(fft_noise(n, 1.7, 3, 120, 76, (.12, 1))); h = .03 * r.random(49)[i] + .010 * r.random(576)[i2] + .016 * b + .005 * m + .0007 * f - .016 * crack - .006 * strata
    c = lerp3((.20, .18, .155), (.43, .395, .34), smoothstep(-2, 2, b + .8 * m)); c = lerp3(c, (.36, .25, .15), .4 * smoothstep(.6, 1.8, fft_noise(n, 2, 2, 40, 77))); li = smoothstep(.8, 1.3, fft_noise(n, 1.8, 6, 130, 78)); c = lerp3(c, (.33, .345, .27), .7 * li)
    return finish(c * (1 + .07 * f)[..., None] * (1 - .38 * np.clip(crack, 0, 1))[..., None], h, .86 + .05 * m, s, ao_px=14)


def tex_bark(n=1024):
    s = 1.0; w = fft_noise(n, 2.2, 2, 14, 81); r1 = np.abs(fft_noise(n, 1.6, 5, 60, 82, (.22, 1))); m = fft_noise(n, 1.2, 40, 300, 83, (.4, 1)); ridge = 1 - smoothstep(0, .55, r1)
    h = -.014 * ridge + .003 * w + .0011 * m; c = lerp3((.235, .20, .155), (.36, .325, .27), smoothstep(-2, 2, w + .6 * m)); c = lerp3(c, (.07, .052, .036), .85 * ridge); c = lerp3(c, (.24, .26, .17), .45 * smoothstep(.9, 1.7, fft_noise(n, 1.9, 4, 70, 84)))
    return finish(c, h, .9 + .04 * m, s, ao_px=8)


def tex_sprig(kind, n=1024):
    """Ramo com folhas em alfa. O broto nasce embaixo (V=0) e aponta para cima."""
    r = np.random.default_rng(91 if kind == "olive" else 92); col = np.zeros((n, n, 3), np.float32); a = np.zeros((n, n), np.float32); h = np.zeros((n, n), np.float32)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n; yy = 1 - yy
    def leaf(bx, by, ang, L, W, c, z):
        x0, x1 = max(int((bx - L * 1.05) * n), 0), min(int((bx + L * 1.05) * n), n); r0, r1 = max(int((1 - by - L * 1.05) * n), 0), min(int((1 - by + L * 1.05) * n), n)
        if x1 <= x0 or r1 <= r0: return
        X, Y = xx[r0:r1, x0:x1] - bx, yy[r0:r1, x0:x1] - by; t = (X * math.sin(ang) + Y * math.cos(ang)) / L; u = X * math.cos(ang) - Y * math.sin(ang); u = u - .06 * L * np.sin(t * 3)
        hw = W * np.clip(np.sin(np.clip(t, 0, 1) ** .8 * math.pi), 0, 1) ** .75; m = (t > 0) & (t < 1) & (np.abs(u) < hw); q = np.abs(u) / np.maximum(hw, 1e-6); sh = (.78 + .32 * t) * (1 - .18 * q) * np.where(q < .10, 1.4, 1) * np.where(u > 0, 1.06, .9)
        col[r0:r1, x0:x1][m] = (np.asarray(c)[None] * sh[m][:, None]); a[r0:r1, x0:x1][m] = 1; h[r0:r1, x0:x1][m] = z + .0015 * (1 - q[m] ** 2)
    def stem(p0, p1, w, c):
        d = np.subtract(p1, p0); L2 = d @ d; t = np.clip(((xx - p0[0]) * d[0] + (yy - p0[1]) * d[1]) / L2, 0, 1); q = np.hypot(xx - p0[0] - t * d[0], yy - p0[1] - t * d[1]); m = q < w * (1.15 - .6 * t); col[m] = c; a[m] = 1; h[m] = .001
    if kind == "olive":
        tw = [((.5, .0), (.50, .97)), ((.5, .22), (.20, .66)), ((.5, .34), (.80, .76)), ((.5, .12), (.82, .40)), ((.5, .06), (.17, .33))]
        for p0, p1 in tw: stem(np.array(p0), np.array(p1), .0055, (.20, .165, .11))
        ls = []
        for p0, p1 in tw:
            p0, p1 = np.array(p0), np.array(p1); d = p1 - p0; base = math.atan2(d[0], d[1]); k = int(np.linalg.norm(d) / .042)
            for j in range(1, k + 1):
                for sgn in (-1, 1): ls.append((p0 + d * (j / k), base + sgn * r.uniform(.45, 1.05) * (1 - .55 * j / k), r.uniform(.115, .175), r.uniform(.014, .021)))
        r.shuffle(ls)
        for p, an, L, W in ls:
            c = lerp3((.105, .135, .058), (.215, .245, .135), np.float32(r.random())[None])[0] if r.random() > .25 else np.array([.34, .37, .285])      # verso prateado
            leaf(p[0], p[1], an, L, W, c * r.uniform(.8, 1.15), r.uniform(.001, .004))
    else:                                                                                                    # cipreste: escamas densas em plumas
        def plume(p0, ang, L, depth):
            p1 = p0 + L * np.array([math.sin(ang), math.cos(ang)])
            if depth == 0:
                k = max(int(L / .011), 3)
                for j in range(k):
                    p = p0 + (p1 - p0) * j / k; c = lerp3((.030, .055, .022), (.085, .125, .045), np.float32(np.clip(.15 + .8 * j / k + r.normal(0, .15), 0, 1))[None])[0]
                    for sg in (-1, 0, 1): leaf(p[0], p[1], ang + sg * .5, .022, .0055, c, .001 + .002 * r.random())
                return
            k = 13 if depth == 2 else 8
            for j in range(k):
                t = (j + 1) / k; p = p0 + (p1 - p0) * t * .97
                for sg in (-1, 1): plume(p, ang + sg * r.uniform(.42, .72), L * (.46 if depth == 2 else .42) * (1.05 - .72 * t) * r.uniform(.8, 1.15) + .012, depth - 1)
            plume(p0 + (p1 - p0) * .6, ang, L * .4, 0)
        plume(np.array([.5, .02]), 0.0, .93, 2)
    m = a > 0; _, (iy, ix) = ndi.distance_transform_edt(~m, return_indices=True); col = col[iy, ix]                  # dilata a cor sob o alfa: sem halo no mipmap
    return finish(col, h, np.full((n, n), .55 if kind == "olive" else .7), .3, .6, alpha=ndi.gaussian_filter(a, .6))


# ====================================================================== geometria por lotes
def grid_faces(nx, ny):
    i = np.arange(nx * ny).reshape(ny, nx) // nx * (nx + 1) + np.arange(nx)[None]; a = i.ravel(); w = nx + 1
    return np.r_[np.c_[a, a + 1, a + w + 1], np.c_[a, a + w + 1, a + w]]


class Geo:
    """Acumula itens (pedra, tábua, telha...) de mesma topologia por material. Cada item fica inteiro num setor."""
    def __init__(self): self.b = {}

    def add(self, mat, pos, uv, faces, tint=None):
        pos = np.asarray(pos, np.float32); pos = pos[None] if pos.ndim == 2 else pos; uv = np.broadcast_to(np.asarray(uv, np.float32), (*pos.shape[:2], 2))
        tint = np.ones((len(pos), 3), np.float32) if tint is None else np.broadcast_to(np.asarray(tint, np.float32), (len(pos), 3)); self.b.setdefault(mat, []).append((pos, uv, np.asarray(faces, np.int64), tint))

    def merge(self, mat, keep=None, shade=None):
        """-> dict(pos, nor, uv, tint, idx) dos itens cujo centro satisfaz keep(xy)."""
        P, U, T, I, o = [], [], [], [], 0
        for pos, uv, f, t in self.b.get(mat, []):
            if keep is not None:
                m = keep(pos.mean(1)[:, :2]); pos, uv, t = pos[m], uv[m], t[m]
            n, k = pos.shape[:2]
            if not n: continue
            P.append(pos.reshape(-1, 3)); U.append(uv.reshape(-1, 2)); T.append(np.repeat(t, k, 0)); I.append((f[None] + (np.arange(n) * k)[:, None, None]).reshape(-1, 3) + o); o += n * k
        if not P: return None
        P, I = np.vstack(P), np.vstack(I); N = vnormals(P, I); T = np.vstack(T); T = T if shade is None else (T * shade(P, N)).astype(np.float32); return {"pos": P, "nor": N, "uv": np.vstack(U), "tint": T, "idx": I}


def vnormals(p, f):
    n = np.zeros(p.shape); fn = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    for c in range(3):
        for a in range(3): n[:, a] += np.bincount(f[:, c], fn[:, a], len(p))
    return (n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)).astype(np.float32)


def frame(origin, along, up=(0, 0, 1)):
    """Mapa parede -> mundo: u ao longo, v para cima, w para fora (along x up)."""
    o, a, b = (np.asarray(x, float) for x in (origin, along, up)); a = a / np.linalg.norm(a); w = np.cross(a, b)
    return lambda u, v, d: o + u[..., None] * a + v[..., None] * b + d[..., None] * w


def courses(rng, height, free, hmin=.2, hmax=.36, lmin=.28, lmax=.78, joint=.014):
    """Fiadas irregulares. free(v0, v1) -> intervalos livres [(u0,u1)]. Retorna retângulos u0,u1,v0,v1."""
    out, v = [], 0.0
    while v < height - .05:
        h = min(rng.uniform(hmin, hmax), height - v); h = height - v if height - v - h < hmin * .6 else h
        for a, b in free(v, v + h):
            u = a
            while u < b - .02:
                l = rng.uniform(lmin, lmax) * (1.15 if h > .3 else .9); l = b - u if b - u - l < lmin * .7 else l; out.append((u + joint / 2, u + l - joint / 2, v + joint / 2, v + h - joint / 2)); u += l
        v += h
    return np.array(out, np.float32).reshape(-1, 4)


STEPS = {"master": (12, 9), 0: (5, 4), 1: (3, 3), 2: (1, 1)}


def stones(geo, mat, rects, fmap, level, noise, rng, proud=(.012, .038), tile=1.6, tint=.16, rough=1.0):
    """Pedras com volume: cantos irregulares, borda arredondada que mergulha na argamassa, face deslocada."""
    N = len(rects)
    seeds = rng.random((N, 16)).astype(np.float32)                         # consome o RNG igual em todos os níveis
    if not N: return
    nx, ny = STEPS[level]; ring = {"master": .93, 0: .87, 1: .9, 2: 1}[level]
    axis = lambda n: np.array([-1, 1.]) if n == 1 else np.r_[-1, np.linspace(-ring, ring, n - 1), 1]
    sx, sy = np.meshgrid(axis(nx), axis(ny)); sx, sy = sx.ravel()[None], sy.ravel()[None]; u0, u1, v0, v1 = (rects[:, i, None] for i in range(4)); a, b = (sx + 1) / 2, (sy + 1) / 2
    j = (seeds[:, :8, None] - .5) * .024 * rough; bl = lambda q: (q[:, 0] * (1 - a) + q[:, 1] * a) * (1 - b) + (q[:, 2] * (1 - a) + q[:, 3] * a) * b
    u, v = u0 + (u1 - u0) * a + bl(j[:, :4]), v0 + (v1 - v0) * b + bl(j[:, 4:]); pr = proud[0] + (proud[1] - proud[0]) * seeds[:, 8, None]; edge = np.maximum(np.abs(sx), np.abs(sy)); rim = edge > .999
    if level == 2: w = np.broadcast_to(pr * .8, u.shape)
    else:
        q = np.stack([u + seeds[:, 9, None] * 90, v + seeds[:, 10, None] * 90, np.broadcast_to(seeds[:, 11, None] * 90, u.shape)], -1); nz = noise(q, .16, 1) * .0045 + (noise(q, .045, 2) * .0022 if level != 1 else 0) + (noise(q, .014, 2) * .0011 if level == "master" else 0)
        tilt = (seeds[:, 12, None] - .5) * .016 * sx + (seeds[:, 13, None] - .5) * .014 * sy; w = pr + nz * rough + tilt - .010 * smoothstep(.45, 1, edge) ** 2; w = np.where(rim, -.022, w)
    P = fmap(u, v, w); flip = np.where(seeds[:, 14, None] > .5, 1, -1); uv = np.stack([(u * flip) / tile + seeds[:, 9, None] * 7, v / tile + seeds[:, 10, None] * 7], -1)
    g = 1 + (seeds[:, 11] - .5) * 2 * tint; warm = (seeds[:, 15] - .5) * tint * .8; geo.add(mat, P, uv, grid_faces(nx, ny), np.stack([g * (1 + warm), g, g * (1 - warm)], -1))


def slab(geo, mat, fmap, u0, u1, v0, v1, w=0.0, tile=1.0, n=1, tint=None):
    """Painel plano (argamassa, reboco) subdividido n vezes por metro, para receber iluminação assada."""
    nx, ny = max(1, round((u1 - u0) * n)), max(1, round((v1 - v0) * n)); u, v = np.meshgrid(np.linspace(u0, u1, nx + 1), np.linspace(v0, v1, ny + 1)); u, v = u.ravel(), v.ravel()
    geo.add(mat, fmap(u, v, np.full(u.shape, float(w)))[None], np.stack([u, v], -1) / tile, grid_faces(nx, ny), tint)


def box(geo, mat, center, size, rot=None, level=0, bevel=.006, tile=1.0, rng=None, tint=.12, wear=0.0, noise=None):
    """Bloco chanfrado (tábua, viga, pedra solta). UV: veio (V) ao longo do maior eixo."""
    size = np.asarray(size, float); hs = size / 2; long = int(np.argmax(size)); P, U, F, o = [], [], [], 0; r = rng.random(6) if rng is not None else np.full(6, .5); b = min(bevel, hs.min() * .6) if level in ("master", 0) else 0
    seg = {"master": 14, 0: 4}.get(level, 1) if wear else 1
    for ax in range(3):
        o1, o2 = [k for k in range(3) if k != ax]
        for sg in (-1, 1):
            t = lambda h, k: np.array([-h, h]) if not b else np.r_[-h, np.linspace(-h + b, h - b, (seg if k == long else 1) + 1), h]
            A, B = np.meshgrid(t(hs[o1], o1), t(hs[o2], o2)); q = np.zeros((A.size, 3)); q[:, o1], q[:, o2] = A.ravel(), B.ravel(); lim1, lim2 = np.abs(q[:, o1]) > hs[o1] - 1e-9, np.abs(q[:, o2]) > hs[o2] - 1e-9; q[:, ax] = sg * (hs[ax] - (b * .7 * (lim1 | lim2) if b else 0))
            if b: q[lim1, o1] *= 1 - .3 * b / hs[o1]; q[lim2, o2] *= 1 - .3 * b / hs[o2]
            f = grid_faces(A.shape[1] - 1, A.shape[0] - 1); nrm = np.cross(q[f[0, 1]] - q[f[0, 0]], q[f[0, 2]] - q[f[0, 0]]); f = f if nrm[ax] * sg > 0 else f[:, ::-1]
            lu = long if long != ax else o2; cu = o1 if lu == o2 else o2; U.append(np.stack([q[:, cu] / tile + r[0] * 7 + ax * .37, q[:, lu] / tile + r[1] * 7], -1)); P.append(q); F.append(f + o); o += len(q)
    P = np.vstack(P)
    if wear and noise is not None: P = P + (noise(P + r[2] * 50, .3, 2) * wear)[:, None] * np.sign(P) * .5
    if rot is not None: P = P @ np.asarray(rot).T
    g = 1 + (r[3] - .5) * 2 * tint; geo.add(mat, P[None] + np.asarray(center, float), np.vstack(U), np.vstack(F), [[g * (1 + (r[4] - .5) * tint), g, g * (1 - (r[4] - .5) * tint)]])


def rotz(a): c, s = math.cos(a), math.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1.]])
def rotx(a): c, s = math.cos(a), math.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def roty(a): c, s = math.cos(a), math.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def lathe(geo, mat, center, prof, level, tile=.8, tint=None, noise=None, amp=.0, rot=None):
    """Sólido de revolução com perfil [(r,z)...] de baixo para cima por fora e voltando por dentro."""
    seg = {"master": 96, 0: 32, 1: 16, 2: 8}[level]; p = np.array(prof, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    if level in ("master", 0) and len(p) > 3:
        t = np.linspace(0, d[-1], (3 if level == "master" else 1) * len(p) * 2); p = np.c_[np.interp(t, d, p[:, 0]), np.interp(t, d, p[:, 1])]; d = t
    A, K = np.meshgrid(np.linspace(0, 2 * np.pi, seg + 1), np.arange(len(p))); r, z = p[K, 0], p[K, 1]; q = np.stack([r * np.cos(A), r * np.sin(A), z], -1).reshape(-1, 3)
    if noise is not None: q[:, :2] *= (1 + noise(np.c_[q[:, :2], q[:, 2]] + 9, .25, 2) * amp)[:, None]
    uv = np.stack([A * max(p[:, 0].max(), .05) / tile, d[K] / tile], -1).reshape(-1, 2); q = q if rot is None else q @ np.asarray(rot).T; geo.add(mat, q[None] + np.asarray(center, float), uv, grid_faces(seg, len(p) - 1), tint)


def tube(path, rad, seg, tile=1.0):
    """Tubo ao longo de pontos com raio variável (transporte paralelo). -> pos, uv, faces"""
    path, rad = np.asarray(path, float), np.asarray(rad, float); t = np.gradient(path, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9; n = np.cross(t[0], [.3, .9, .1]); n /= np.linalg.norm(n); P, d = [], np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]; a = np.linspace(0, 2 * np.pi, seg + 1)
    for p, tt, r in zip(path, t, rad):
        n = n - tt * (n @ tt); n /= np.linalg.norm(n) + 1e-9; b = np.cross(tt, n); P.append(p + r * (np.cos(a)[:, None] * n + np.sin(a)[:, None] * b))
    k = max(1, round(2 * np.pi * rad.max() / tile)); uv = np.stack(np.meshgrid(a / (2 * np.pi) * k, d / tile), -1).reshape(-1, 2); return np.vstack(P), uv, grid_faces(seg, len(path) - 1)


def mesh_of(parts):
    P, U, I, o = [], [], [], 0
    for p, u, f in parts: P.append(p); U.append(u); I.append(np.asarray(f) + o); o += len(p)
    P, I = np.vstack(P).astype(np.float32), np.vstack(I); return {"pos": P, "nor": vnormals(P, I), "uv": np.vstack(U).astype(np.float32), "tint": np.ones((len(P), 3), np.float32), "idx": I}


# ====================================================================== árvores
def tree_skeleton(kind, seed):
    """-> ramos [(pontos, raios)], brotos [(posição, direção, escala)]; independe do LOD."""
    r = np.random.default_rng(seed); br, sp = [], []
    if kind == "cypress":
        H = r.uniform(8, 10.5); z = np.linspace(0, H * .93, 14); br.append((np.c_[np.cumsum(r.normal(0, .015, 14)), np.cumsum(r.normal(0, .015, 14)), z], .17 * (1 - z / H) ** .8 + .012)); W = r.uniform(.78, 1.0)
        for i in range(6400):
            t = r.random() ** .85; zz = .35 + t * (H - .45); prof = W * np.sin(np.clip(t * .93 + .07, 0, 1) ** .62 * np.pi) ** .75 * (1 - .25 * t) + .05; a = i * 2.39996 + r.normal(0, .3); rr = prof * (1 - .45 * r.random() ** 2.6) * (1 + .13 * np.sin(3 * a + zz * 1.4)); o = np.array([np.cos(a), np.sin(a), 0]); sp.append((o * rr * .86 + [0, 0, zz - .1], o * r.uniform(.25, .75) + r.normal(0, .16, 3) + [0, 0, 1], r.uniform(.20, .34) * (1 - .30 * t)))
        return br, sp
    def grow(p, d, L, rad, dep):
        n = 9 if dep < 2 else 6; pts, dd = [p], d / np.linalg.norm(d); wob = [.20, .30, .30, .28, .25][min(dep, 4)]
        for _ in range(n - 1): dd = dd + r.normal(0, wob, 3) + [0, 0, .06 if dep else .0]; dd /= np.linalg.norm(dd); pts.append(pts[-1] + dd * L / (n - 1))
        pts = np.array(pts); end = rad * (.72 if dep == 0 else .5); rr = np.linspace(rad, end, n); 
        if dep == 0: rr[0] *= 1.75; rr[1] *= 1.25
        br.append((pts, rr))
        if dep >= 2:
            for t in np.linspace(.25, 1, 5 if dep == 2 else 8): q = pts[int(t * (n - 1))]; dv = dd * .6 + r.normal(0, .65, 3) + [0, 0, .12]; sp.append((q, dv, r.uniform(.42, .66)))
        if dep >= 4 or rad < .012: return
        k = [r.integers(3, 5), 3, 3, 3][dep]; az = r.random() * 6.28
        for i in range(k):
            side = np.cross(dd, [0, 0, 1.]); side = side / (np.linalg.norm(side) + 1e-6) if np.linalg.norm(side) > .1 else np.array([1., 0, 0]); up2 = np.cross(side, dd); a = az + i * 6.283 / k + r.normal(0, .3); sprd = [.95, .75, .7, .7][dep]; nd = dd * math.cos(sprd) + (side * math.cos(a) + up2 * math.sin(a)) * math.sin(sprd) + [0, 0, .12]
            at = pts[-1] if i < 2 or dep == 0 else pts[-r.integers(2, 4)]; grow(at, nd, L * r.uniform(.6, .85) * (.82 if dep == 0 else 1), end * r.uniform(.62, .85), dep + 1)
    grow(np.zeros(3), np.array([r.normal(0, .18), r.normal(0, .18), 1.]), r.uniform(1.5, 2.0), r.uniform(.24, .31), 0); return br, sp


def tree_mesh(kind, seed, level, noise):
    """LOD web: tronco em tubo + cartões de ramo (alfa) com normais voltadas para fora da copa."""
    br, sp = tree_skeleton(kind, seed); seg = {"master": 20, 0: 10, 1: 6, 2: 4, 3: 3}[level]; minr = {"master": 0, 0: .008, 1: .03, 2: .07, 3: .1}[level]; parts = []
    for pts, rr in br:
        if rr[0] < minr: continue
        if level == "master":
            t = np.linspace(0, 1, len(pts)); T = np.linspace(0, 1, len(pts) * 4); pts = np.stack([np.interp(T, t, pts[:, i]) for i in range(3)], 1); pts = ndi.gaussian_filter1d(pts, 1.6, axis=0, mode="nearest"); rr = np.interp(T, t, rr)
        p, u, f = tube(pts, rr, seg); 
        if rr[0] > .05 and level in ("master", 0): p = p + (p - np.repeat(pts, seg + 1, 0)) * (noise(p * [1, 1, .35], .16, 2) * .20)[:, None]
        parts.append((p, u, f))
    wood = mesh_of(parts); r = np.random.default_rng(seed + 1); keep, grow = ({"master": (1, 1), 0: (.62, 1.2), 1: (.24, 1.75), 2: (.085, 2.7), 3: (.022, 4.4)} if kind == "cypress" else {"master": (1, 1), 0: (1, 1), 1: (.42, 1.5), 2: (.13, 2.5), 3: (.045, 4.0)})[level]; order = r.permutation(len(sp)); sp = [sp[i] for i in order[:max(8, int(len(sp) * keep))]]
    c = np.mean([p for p, *_ in sp], 0); P, N, U, I, M = [], [], [], [], []; quads = 2 if level in ("master", 0) and kind == "olive" else 1
    for k, (p, d, s) in enumerate(sp):
        d = d / np.linalg.norm(d); s = s * grow; ro = np.random.default_rng(seed * 977 + int(order[k])); side = np.cross(d, ro.normal(size=3)); side /= np.linalg.norm(side); M.append((p, d, side, s))
        for q in range(quads):
            e = side if q == 0 else np.cross(d, side); w = s * .5; nn = np.cross(e, d); bend = nn * s * .10; v = np.array([p - e * w, p + e * w, p - e * w + d * s * .5 + bend, p + e * w + d * s * .5 + bend, p - e * w + d * s, p + e * w + d * s]); o = v - (np.array([0, 0, p[2]]) if kind == "cypress" else c - [0, 0, .8]); o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-6; b = len(P) * 6
            P.append(v); N.append(o); U.append([[0, 0], [1, 0], [0, .5], [1, .5], [0, 1], [1, 1]]); I += [[b, b + 1, b + 5], [b, b + 5, b + 4]] if level in (2, 3) else [[b, b + 1, b + 3], [b, b + 3, b + 2], [b + 2, b + 3, b + 5], [b + 2, b + 5, b + 4]]
    P, N = np.vstack(P).astype(np.float32), np.vstack(N).astype(np.float32); rad = np.linalg.norm((P - c)[:, :2] if kind == "cypress" else P - c, axis=1); ao = smoothstep(.15, .95, rad / np.percentile(rad, 96)); hh = (P[:, 2] - P[:, 2].min()) / np.ptp(P[:, 2]); ao = (.30 + .70 * ao) * (.72 + .28 * hh)
    return wood, {"pos": P, "nor": N, "uv": np.vstack(U).astype(np.float32), "tint": np.repeat(ao[:, None], 3, 1).astype(np.float32), "idx": np.array(I)}, M


def olive_sprig(seed=3):
    """Broto com folhas em geometria real (master): lâmina dobrada na nervura, verso prateado por tom."""
    r = np.random.default_rng(seed); parts, tint = [], []
    tw = [((0, 0, 0), (0, 0, .97)), ((0, 0, .22), (-.30, .10, .66)), ((0, 0, .34), (.30, -.12, .78)), ((0, 0, .12), (.26, .22, .42)), ((0, 0, .06), (-.22, -.26, .36))]
    for a, b in tw:
        a, b = np.array(a, float), np.array(b, float); p, u, f = tube([a, (a + b) / 2 + r.normal(0, .01, 3), b], [.007, .005, .002], 4); parts.append((p, u, f)); tint.append(np.full((len(p), 3), [.20, .165, .11])); d = b - a; L = np.linalg.norm(d); d /= L; k = int(L / .046); s0 = np.cross(d, r.normal(size=3)); s0 /= np.linalg.norm(s0)
        for j in range(1, k + 1):
            s0 = np.cross(d, s0); s0 /= np.linalg.norm(s0)                                    # filotaxia oposta e cruzada
            for sg in (-1, 1):
                q = a + (b - a) * j / k; an = r.uniform(.5, 1.1) * (1 - .5 * j / k); ld = d * math.cos(an) + s0 * sg * math.sin(an); ld += r.normal(0, .12, 3); ld /= np.linalg.norm(ld); n = np.cross(ld, np.cross(d, ld)); n /= np.linalg.norm(n) + 1e-9; w = np.cross(ld, n); ll, W = r.uniform(.11, .175), r.uniform(.0125, .019); P = []
                for t, ww in ((0, .15), (.28, .85), (.6, 1), (.85, .55), (1, .02)):
                    c = q + ld * ll * t - n * ll * .14 * t * t
                    P += [c - w * W * ww + n * W * ww * .35, c, c + w * W * ww + n * W * ww * .35]
                parts.append((np.array(P), np.tile([[0, 0]], (15, 1)).astype(float), grid_faces(2, 4))); c = lerp3((.095, .125, .050), (.215, .245, .130), np.float32(r.random())[None])[0] if r.random() > .22 else np.array([.33, .36, .27]); tint.append(np.tile(c * r.uniform(.8, 1.2), (15, 1)))
    m = mesh_of(parts); m["tint"] = np.vstack(tint).astype(np.float32); return m


def place(mesh, M):
    """Replica mesh (eixo Z = crescimento) em cada (posição, direção, lado, escala) de M."""
    n = len(M); p = np.array([m[0] for m in M]); d = np.array([m[1] for m in M]); s = np.array([m[2] for m in M]); k = np.array([m[3] for m in M]); y = np.cross(d, s); B = np.stack([s, y, d], -1); P = np.einsum("nij,vj->nvi", B, mesh["pos"]) * k[:, None, None] + p[:, None]; N = np.einsum("nij,vj->nvi", B, mesh["nor"]); v = len(mesh["pos"])
    return {"pos": P.reshape(-1, 3).astype(np.float32), "nor": N.reshape(-1, 3).astype(np.float32), "uv": np.tile(mesh["uv"], (n, 1)), "tint": np.tile(mesh["tint"], (n, 1)), "idx": (mesh["idx"][None] + (np.arange(n) * v)[:, None, None]).reshape(-1, 3)}


def inst_xform(I):
    """[x,y,z,rotZ,escala,inclX,inclY,tom] -> (posição, Rotation scipy, escala, tom). R = Rz·Rx·Ry."""
    from scipy.spatial.transform import Rotation as R
    return I[:, :3], R.from_euler("z", I[:, 3:4]) * R.from_euler("x", I[:, 5:6]) * R.from_euler("y", I[:, 6:7]), I[:, 4], I[:, 7]


def grass_tuft(seed, blades, seg, spread=.09, h=(.10, .32)):
    r = np.random.default_rng(seed); P, N, T, I, o = [], [], [], [], 0
    for _ in range(blades):
        a = r.random() * 6.283; b = np.array([math.cos(a), math.sin(a), 0]) * spread * math.sqrt(r.random()); H = r.uniform(*h); la = a + r.normal(0, .8); lean = np.array([math.cos(la), math.sin(la), 0]) * H * r.uniform(.15, .75); sd = np.array([-math.sin(la), math.cos(la), 0]); W = r.uniform(.0022, .0045); dry = r.random() ** 1.3; c = np.array([.27, .30, .095]) * (1 - dry) + np.array([.66, .54, .30]) * dry
        for i in range(seg + 1):
            t = i / seg; p = b + lean * t * t + [0, 0, H * t * (1 - .22 * t)]; w = W * (1 - t ** 1.7); P += [p - sd * w, p + sd * w] if i < seg else [p]; N += [[0, 0, 1]] * (2 if i < seg else 1); T += [c * (.45 + .75 * t)] * (2 if i < seg else 1)
        for i in range(seg - 1): k = o + 2 * i; I += [[k, k + 1, k + 3], [k, k + 3, k + 2]]
        I.append([o + 2 * seg - 2, o + 2 * seg - 1, o + 2 * seg]); o += 2 * seg + 1
    P = np.array(P, np.float32); return {"pos": P, "nor": np.array(N, np.float32), "uv": np.zeros((len(P), 2), np.float32), "tint": np.array(T, np.float32), "idx": np.array(I)}


def rock_mesh(seed, sub, noise):
    t = (1 + 5 ** .5) / 2; v = np.array([(-1, t, 0), (1, t, 0), (-1, -t, 0), (1, -t, 0), (0, -1, t), (0, 1, t), (0, -1, -t), (0, 1, -t), (t, 0, -1), (t, 0, 1), (-t, 0, -1), (-t, 0, 1)], float); f = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8), (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
    for _ in range(sub):
        e = np.sort(np.vstack([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1); ue, inv = np.unique(e, axis=0, return_inverse=True); inv = inv.ravel(); m = len(v) + inv.reshape(3, -1); v = np.vstack([v, v[ue].mean(1)]); f = np.vstack([np.c_[f[:, 0], m[0], m[2]], np.c_[f[:, 1], m[1], m[0]], np.c_[f[:, 2], m[2], m[1]], np.c_[m[0], m[1], m[2]]])
    v /= np.linalg.norm(v, axis=1, keepdims=True); r = np.random.default_rng(seed); o = seed * 13.7
    for _ in range(9):                                                                                       # faces de fratura
        d = r.normal(size=3); d /= np.linalg.norm(d); h = r.uniform(.55, .9); k = v @ d; v = v - np.outer(np.clip(k - h, 0, None) * .9, d)
    v = v * (1 + .16 * noise(v + o, .9, 2) + .035 * noise(v + o, .22, 2) + .012 * noise(v + o, .07, 2))[:, None] * r.uniform(.7, 1.15, 3) * [1, 1, .72]; n = vnormals(v, f); ax = np.abs(n).argmax(1); uv = np.where((ax == 0)[:, None], v[:, [1, 2]], np.where((ax == 1)[:, None], v[:, [0, 2]], v[:, [0, 1]])) / 1.6
    return {"pos": v.astype(np.float32), "nor": n, "uv": uv.astype(np.float32), "tint": np.ones((len(v), 3), np.float32), "idx": f}


# ====================================================================== escrita glTF
def yup(v): return np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)


def write_glb(path, prims, extras=None):
    """prims: [(nome_material, dict pos/nor/uv/tint/idx[/gi])]. gi -> atributo _GI (rgb = irradiância, a = visibilidade do sol)."""
    blob, views, acc, ps, mats = bytearray(), [], [], [], []
    def push(a, target, typ, mm=False):
        while len(blob) % 4: blob.append(0)
        views.append({"buffer": 0, "byteOffset": len(blob), "byteLength": a.nbytes, "target": target}); blob.extend(a.tobytes()); d = {"bufferView": len(views) - 1, "componentType": {"f": 5126, "I": 5125, "H": 5123}[a.dtype.char], "count": len(a), "type": typ}
        if mm: d["min"], d["max"] = a.min(0).tolist(), a.max(0).tolist()
        acc.append(d); return len(acc) - 1
    for name, m in prims:
        if m is None or not len(m["idx"]): continue
        if name not in mats: mats.append(name)
        at = {"POSITION": push(yup(m["pos"]).astype("<f4"), 34962, "VEC3", True), "NORMAL": push(yup(m["nor"]).astype("<f4"), 34962, "VEC3"), "TEXCOORD_0": push(np.stack([m["uv"][:, 0], 1 - m["uv"][:, 1]], -1).astype("<f4"), 34962, "VEC2"), "COLOR_0": push(np.clip(m["tint"], 0, 4).astype("<f4"), 34962, "VEC3")}
        if m.get("gi") is not None: at["_GI"] = push(m["gi"].astype("<f4"), 34962, "VEC4")
        ps.append({"attributes": at, "indices": push(m["idx"].ravel().astype("<u4"), 34963, "SCALAR"), "material": mats.index(name)})
    if not ps: return 0
    while len(blob) % 4: blob.append(0)
    g = {"asset": {"version": "2.0", "generator": "advanced-3d-studio"}, "scene": 0, "scenes": [{"nodes": [0]}], "nodes": [{"mesh": 0, "name": os.path.splitext(os.path.basename(path))[0]}], "meshes": [{"primitives": ps}], "materials": [{"name": m, "pbrMetallicRoughness": {"metallicFactor": 0, "roughnessFactor": .9}, "doubleSided": m.startswith("leaf") or m == "grass_blade"} for m in mats], "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": acc}
    if extras: g["asset"]["extras"] = extras
    j = json.dumps(g, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4); os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "wb") as fh: fh.write(struct.pack("<III", 0x46546C67, 2, 28 + len(j) + len(blob)) + struct.pack("<II", len(j), 0x4E4F534A) + j + struct.pack("<II", len(blob), 0x004E4942) + bytes(blob))
    return sum(len(m["idx"]) for _, m in prims if m is not None)
