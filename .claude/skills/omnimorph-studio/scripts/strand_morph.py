#!/usr/bin/env python3
"""Motor 3D orgânico: qualquer forma feita de traços -> anatomia. Roda com o módulo `bpy` (pip install bpy)
ou com `blender -b --python strand_morph.py -- <args>`.

  python strand_morph.py plano.json --out quadros --frames all [--shard 0/4] [--scale .5] [--samples 24]
  python strand_morph.py plano.json --out stills --frames 0,60,120
  python strand_morph.py plano.json --blend cena.blend --frames 90     # salva o estado para abrir no Blender
  python strand_morph.py plano.json --check                            # só geometria, sem render

A malha tem topologia fixa do primeiro ao último quadro: cada vértice é um ponto material (m ao longo do traço,
theta em volta), por isso escamas, cor e volume ficam presos ao corpo. Formato do plano: references/3d-animation.md
"""
import argparse, json, math, os, sys, time
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol

Y = np.array([0.0, 1.0, 0.0])


def unit(v):
    return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)


def catmull(pts, n):
    p = np.asarray(pts, float)
    if len(p) == 2:
        return ol.resample(p, n)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        t = np.linspace(0, 1, 40, endpoint=False)[:, None]
        a, b, c, d = q[i - 1:i + 3]
        out.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3))
    return ol.resample(np.vstack(out + [p[-1:]]), n)


def gauss(a, sigma):
    """Suaviza ao longo do traço prolongando as pontas em linha reta (não encolhe terminais)."""
    a = np.asarray(a, float)
    r = int(sigma * 3)
    pad = lambda e, i: 2 * e - i[::-1]
    x = np.concatenate([pad(a[:1], a[1:r + 1]), a, pad(a[-1:], a[-r - 1:-1])])
    w = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    w /= w.sum()
    f = lambda c: np.convolve(c, w, "valid")
    return f(x) if a.ndim == 1 else np.stack([f(x[:, i]) for i in range(a.shape[1])], 1)


def table(rows, m, col):
    """Perfil [[u, v1, v2...], ...] interpolado com monotonia suave."""
    r = np.asarray(rows, float)
    i = np.clip(np.searchsorted(r[:, 0], m, side="right") - 1, 0, len(r) - 2)
    f = ol.clamp01((m - r[i, 0]) / np.maximum(r[i + 1, 0] - r[i, 0], 1e-9))
    f = f * f * (3 - 2 * f)
    return r[i, col] * (1 - f) + r[i + 1, col] * f


class Strand:
    def __init__(s, d, mats, font=None):
        s.d, s.id, s.mats = d, d["id"], mats
        s.n, s.k = d.get("rings", 90), d.get("sides", 28)
        s.m = np.linspace(0, 1, s.n)
        s.window, s.stagger = d.get("window", [0.2, 0.7]), d.get("stagger", 0.0)
        s.over = d.get("overshoot", 0.0)
        s.phase = s.m if d.get("direction", "forward") == "forward" else 1 - s.m
        s.attach, s.ref = d.get("attach"), unit(np.asarray(d.get("ref", [0, 1, 0]), float))
        lm = np.asarray(d.get("landmarks", [[0, 0], [1, 1]]), float)  # [u_origem, u_destino]
        mid = lm.mean(1)
        mid[0], mid[-1] = 0, 1
        us, ut = np.interp(s.m, mid, lm[:, 0]), np.interp(s.m, mid, lm[:, 1])
        s.ut = ut
        dense = 1200
        g = np.linspace(0, 1, dense)

        def at(path, u):
            return np.stack([np.interp(u, g, path[:, i]) for i in range(3)], 1)

        tp = at(catmull(d["path"], dense), ut)
        prof = d["radius"]  # [u, dorsal, ventral, lateral]
        s.tr = [table(prof, ut, i) for i in (1, 2, 3)]
        s.tsq = d.get("square", 2.0)
        src = d.get("source")
        s.grown, s.shear = src is None, None
        if src:  # nasce de um traço real da forma de origem
            mask = ol.load_shape(src["shape"], src.get("font", font))
            st = ol.strands(mask)[src.get("stroke", 0)]
            ys = np.nonzero(mask)[0]
            xs = np.nonzero(mask)[1]
            sc = src.get("height", 3.0) / (ys.max() - ys.min())
            def world(q):
                return np.stack([(q[:, 0] - (xs.max() + xs.min()) / 2) * sc + src.get("x", 0),
                                 np.full(len(q), src.get("y", 0.0)), (ys.max() - q[:, 1]) * sc], 1)
            c, edge = world(st["path"]), world(st["left"]) - world(st["path"])
            flip = {"right": c[0, 0] < c[-1, 0], "left": c[0, 0] > c[-1, 0], "top": c[0, 2] < c[-1, 2],
                    "bottom": c[0, 2] > c[-1, 2]}[src.get("start", "top")]
            if flip:
                c, edge = c[::-1], edge[::-1]
            e = np.linalg.norm(np.diff(c, axis=0), axis=1)
            arc = np.r_[0, np.cumsum(e)] / e.sum()
            c = gauss(catmull(c, dense), dense * 0.008)  # sem facetas: tangente contínua
            edge = np.stack([gauss(np.interp(g, arc, edge[:, i]), dense * 0.006) for i in range(3)], 1)
            sp = at(c, us)
            edge = np.stack([np.interp(us, g, edge[:, i]) for i in range(3)], 1)
            half = np.linalg.norm(edge, axis=1)
            T = unit(np.gradient(sp, axis=0))
            N = unit(np.cross(s.ref, T))
            side = np.sign((edge * N).sum(1).mean())
            # inclinação do corte real da letra em relação à perpendicular do traço
            s.shear = np.arctan2((edge * T).sum(1) * side, (edge * N).sum(1) * side)
            s.sr = [half, half, np.full(s.n, src.get("depth", 0.5) / 2 * (1 - 0.008 * src.get("stroke", 0)))]  # faces nunca coplanares
            s.ssq = src.get("square", 10.0)
        else:  # brota do pai: caminho dobrado, comprimento e raio nulos
            sp = at(catmull(d.get("fold", d["path"]), dense), ut)
            s.sr = [np.zeros(s.n)] * 3
            s.ssq = 2.0
        s.sp, s.tp = sp, tp
        s.sT, s.sL = s._intrinsic(sp)
        s.tT, s.tL = s._intrinsic(tp)
        if not s.grown:  # plano: interpola ângulos, com voltas contadas
            s.sA, s.tA = s._angles(s.sT), s._angles(s.tT)
            a = int(d.get("anchor", 0.5) * (s.n - 2))
            s.tA[0] += 2 * math.pi * round((s.sA[0][a] - s.tA[0][a]) / (2 * math.pi))
        # coordenada de linhas de escama: passo proporcional à circunferência local do destino
        sf = d.get("surface", {})
        s.sf = sf
        if sf.get("type") == "scales":
            r = (s.tr[0] + s.tr[1] + 2 * s.tr[2]) / 4
            pitch = np.maximum(2 * math.pi * r / sf["around"] * 0.8, sf.get("min_pitch", 0.03))
            ds = np.r_[0, s.tL]
            s.row = np.cumsum(ds / pitch)
            s.pitch = pitch
        s.th = np.linspace(0, 2 * math.pi, s.k, endpoint=False)

    @staticmethod
    def _intrinsic(p):
        e = np.diff(p, axis=0)
        return unit(e), np.linalg.norm(e, axis=1)

    @staticmethod
    def _angles(T):
        return [np.unwrap(np.arctan2(T[:, 2], T[:, 0])), np.arcsin(np.clip(T[:, 1], -1, 1))]

    def pose(s, t, world):
        k = ol.staged(t, s.window, s.stagger, s.phase, s.over)
        kc = ol.clamp01(k)
        ke = (k[1:] + k[:-1]) / 2
        if s.grown:
            T = unit(s.sT * (1 - ke)[:, None] + s.tT * ke[:, None])
            L = s.tL * np.maximum(ke, 0)
        else:
            az, el = [(1 - ke) * a + ke * b for a, b in zip(s.sA, s.tA)]
            for w in s.d.get("life", []):  # vida: onda corporal que entra com a anatomia
                az = az + w["amp"] * np.interp(s.m[1:], [w["u"][0], w["u"][1]], [0, 1]) * ke * ol.smooth(
                    (t - s.window[1]) / 0.12) * np.sin(2 * math.pi * (w["cycles"] * t - w.get("lag", 0.6) * s.m[1:]))
            T = np.stack([np.cos(az) * np.cos(el), np.sin(el), np.sin(az) * np.cos(el)], 1)
            L = s.sL ** (1 - ke) * s.tL ** ke
        P = np.vstack([np.zeros(3), np.cumsum(T * L[:, None], 0)])
        T = unit(np.vstack([T[:1], T[1:] + T[:-1], T[-1:]]))
        if s.attach:
            P = P + anchor_point(world, s.attach, s.d.get("_side", 1))
            if s.d.get("ground") is not None:  # o pé encontra o chão: o membro sustenta o corpo
                z0, foot = P[0, 2], s.d["ground"]
                if P[-1, 2] < z0 - 1e-4:
                    want = z0 + (foot - z0) * kc.max()
                    P[:, 2] = z0 + (P[:, 2] - z0) * (want - z0) / (P[-1, 2] - z0)
        else:
            i = int(s.d.get("anchor", 0.5) * (s.n - 1))
            a = s.sp[i] * (1 - k[i]) + s.tp[i] * k[i]
            P = P + a - P[i]
        sq = s.d.get("squash")  # antecipação/recuperação de peso, volume conservado
        if sq:
            f = 1 + sum(q["amount"] * math.exp(-((t - q["t"]) / q["width"]) ** 2) for q in sq)
            P = P * np.array([f ** -0.5, 1, f])
        N = unit(np.cross(s.ref, T))
        B = np.cross(T, N)
        if s.shear is not None:
            q = (s.shear * (1 - kc))[:, None]
            N = np.cos(q) * N + np.sin(q) * T
        g = ol.clamp01(k) if not s.grown else ol.clamp01(k) ** 0.6
        rad = [a * (1 - g) + b * g for a, b in zip(s.sr, s.tr)]
        for b in s.d.get("bulge", []):  # onda de volume que precede a anatomia (músculo sob a casca)
            rad = [r * (1 + b["amount"] * np.sin(math.pi * k_) ** 2) for r, k_ in zip(rad, [kc] * 3)]
        world[s.id] = {"P": P, "T": T, "N": N, "B": B, "rad": rad, "k": kc, "m": s.ut}
        return world[s.id]

    def surface(s, w, t):
        n, K, th = s.n, s.k, s.th
        kc = w["k"][:, None]
        sq = (s.ssq ** (1 - kc)) * (s.tsq ** kc)
        c, sn = np.cos(th)[None], np.sin(th)[None]
        r = (np.abs(c) ** sq + np.abs(sn) ** sq) ** (-1 / sq)
        rn = np.where(c > 0, w["rad"][0][:, None], w["rad"][1][:, None])
        a, b = r * c * rn, r * sn * w["rad"][2][:, None]
        V = w["P"][:, None] + a[..., None] * w["N"][:, None] + b[..., None] * w["B"][:, None]
        src, dst = s.mats[s.d.get("material_from", s.d["material"])], s.mats[s.d["material"]]
        skin = np.broadcast_to(kc, (n, K)).copy()
        shade = np.ones((n, K, 1))
        belly = np.zeros((n, K))
        if s.sf.get("type") == "scales":
            sf = s.sf
            sw = ol.staged(t, sf["window"], sf.get("stagger", 0.5), s.phase)[:, None]
            row, col = np.broadcast_to(s.row[:, None], (n, K)), np.broadcast_to(th / (2 * math.pi) * sf["around"], (n, K))
            h, grow = np.zeros((n, K)), np.zeros((n, K))
            tint = np.zeros((n, K))
            for back in (0, 1):  # duas fileiras candidatas: a mais próxima da cabeça cobre a seguinte
                ri = np.floor(row) - back
                y = (row - ri) / 2
                x = (col + 0.5 * (ri % 2))
                ci = np.floor(x) % sf["around"]
                x = x - np.floor(x) - 0.5
                rnd = np.modf(np.abs(np.sin(ri * 12.9898 + ci * 78.233) * 43758.5453))[0]
                g = ol.smooth(sw * 1.7 - rnd * 0.7)
                gs = np.maximum(g, 1e-3)
                y, x = y / gs, x / gs ** 0.5
                hw = 0.54 * np.sqrt(np.clip(1 - np.clip((y - 0.4) / 0.6, 0, 1) ** 2, 0, 1))
                inside = (np.abs(x) < hw) & (y < 1)
                hh = (0.25 + 0.75 * y - 1.0 * (x / 0.54) ** 2 + 0.28 * np.clip(1 - np.abs(x) * 9, 0, 1)) * g
                hh = np.where(inside, np.maximum(hh, 0), 0)
                up = hh > h
                tint = np.where(up, rnd, tint)
                grow = np.maximum(grow, np.where(inside, g, 0))
                h = np.maximum(h, hh)
            # placas ventrais: guardam o material da origem
            belly = ol.smooth((-np.cos(th)[None] - sf.get("belly", 0.8)) / 0.08) * np.ones((n, 1))
            plate = np.modf(row / 2.2)[0]
            hb = (0.2 + 0.8 * plate) * (1 - ol.smooth((plate - 0.9) / 0.1)) * sw
            amp = sf["height"] * s.pitch[:, None] * table(sf.get("mask", [[0, 1], [1, 1]]), s.ut, 1)[:, None]
            H = h * (1 - belly) + hb * belly * 0.8
            O = unit(r[..., None] * (c[..., None] * w["N"][:, None] + sn[..., None] * w["B"][:, None]))
            V = V + O * (H * amp)[..., None]
            skin = np.where(belly > 0.5, 0.0, np.maximum(grow, sw * sf.get("underskin", 0.75)))
            edge = np.clip((h - 0.72) / 0.3, 0, 1) * grow
            shade = (0.35 + 0.8 * np.clip(H, 0, 1) + 0.35 * (tint - 0.5))[..., None] * skin[..., None] + 1 - skin[..., None]
            shade = np.where(belly[..., None] > 0.5, (0.45 + 0.6 * hb)[..., None] * sw[..., None] + 1 - sw[..., None], shade)
        else:
            edge = np.zeros((n, K))
        sk = skin[..., None]
        col3 = (np.array(src["color"]) * (1 - sk) + np.array(dst["color"]) * sk) * shade
        if "accent" in dst:
            e = edge[..., None] * dst.get("accent_mix", 0.5)
            col3 = col3 * (1 - e) + np.array(dst["accent"]) * e
        tip = s.d.get("tip")  # garras, pontas de chifre
        if tip:
            f = ol.smooth((s.ut - tip["from"]) / max(1e-3, 1 - tip["from"]) * 2)[:, None, None]
            col3 = col3 * (1 - f) + np.array(s.mats[tip["material"]]["color"]) * f
        attr = np.stack([src[q] * (1 - skin) + dst[q] * skin for q in ("metallic", "roughness", "coat")], -1)
        glow = s.sf.get("front_glow", 0) * 4 * skin * (1 - skin) if s.sf else np.zeros((n, K))
        V = V.reshape(-1, 3)
        V = np.vstack([V, w["P"][:1], w["P"][-1:]])
        ext = lambda A: np.vstack([A.reshape(-1, A.shape[-1]), A[0].mean(0)[None], A[-1].mean(0)[None]])
        return V, ext(np.broadcast_to(col3, (n, K, 3))), ext(np.broadcast_to(attr, (n, K, 3))), ext(np.asarray(glow)[..., None])

    def faces(s):
        n, K = s.n, s.k
        i, j = np.meshgrid(np.arange(n - 1), np.arange(K), indexing="ij")
        a, b = i * K + j, i * K + (j + 1) % K
        quads = np.stack([a, b, b + K, a + K], -1).reshape(-1, 4)
        j = np.arange(K)
        c0, c1 = n * K, n * K + 1
        return quads, np.vstack([np.stack([(j + 1) % K, j, np.full(K, c0)], 1),
                                 np.stack([(n - 1) * K + j, (n - 1) * K + (j + 1) % K, np.full(K, c1)], 1)])


def anchor_point(world, at, side=1):
    p = world[at["to"] + (":m" if side < 0 and at["to"] + ":m" in world else "")]
    i = int(np.argmin(np.abs(p["m"] - at["u"])))
    return (p["P"][i] + p["N"][i] * p["rad"][0][i] * at.get("n", 0) + p["B"][i] * p["rad"][2][i] * at.get("b", 0) * side)


def mirrored(d):
    m = json.loads(json.dumps(d))
    m["id"] += ":m"
    m["_side"] = -1
    for key in ("path", "fold"):
        if key in m:
            m[key] = [[x, -y, z] for x, y, z in m[key]]
    return m


class Membrane:
    """Pele esticada entre traços vizinhos, com borda em catenária."""
    def __init__(s, d, mats, side):
        s.d, s.side, s.mat = d, side, mats[d["material"]]
        s.id, s.nu, s.nv = d["id"] + (":m" if side < 0 else ""), 40, 14

    def build(s, world):
        rails = [world[r["strand"] + (":m" if s.side < 0 and r["strand"] + ":m" in world else "")] for r in s.d["rails"]]
        V, C = [], []
        g = np.linspace(0, 1, s.nu)
        for a, b, ra, rb in zip(rails, rails[1:], s.d["rails"], s.d["rails"][1:]):
            at = lambda w, r, u: np.stack([np.interp(r.get("u", [0, 1])[0] + (r.get("u", [0, 1])[1] - r.get("u", [0, 1])[0]) * u,
                                                     w["m"], w["P"][:, i]) for i in range(3)], 1)
            # a pele só alcança o trilho vizinho à medida que este traço se abre
            reach = float(ol.smooth(a["k"].mean()))
            for v in np.linspace(0, 1, s.nv) * reach:
                u = g * (1 - s.d.get("scallop", 0.2) * math.sin(math.pi * v) ** 0.8)
                p = at(a, ra, u) * (1 - v) + at(b, rb, u) * v
                gap = np.linalg.norm(at(a, ra, u) - at(b, rb, u), axis=1)[:, None]
                p = p + np.array(s.d.get("billow", [0, 0, 0.1])) * gap * math.sin(math.pi * v) * np.array([1, s.side, 1])
                V.append(p)
                vein = 0.75 + 0.25 * np.cos(2 * math.pi * (v * 3 + 0.25 * np.sin(g * 9)))
                C.append(np.array(s.mat["color"]) * (0.55 + 0.6 * g[:, None]) * vein[:, None])
        V, C = np.vstack(V), np.vstack(C)
        attr = np.tile([s.mat["metallic"], s.mat["roughness"], s.mat["coat"]], (len(V), 1)).astype(float)
        return V, C, attr, np.zeros((len(V), 1))

    def faces(s):
        q = []
        for p in range(len(s.d["rails"]) - 1):
            o = p * s.nu * s.nv
            i, j = np.meshgrid(np.arange(s.nv - 1), np.arange(s.nu - 1), indexing="ij")
            a = o + i * s.nu + j
            q.append(np.stack([a, a + 1, a + s.nu + 1, a + s.nu], -1).reshape(-1, 4))
        return np.vstack(q), np.zeros((0, 3), int)


class Eye:
    def __init__(s, d, mats, side):
        s.d, s.side, s.mat = d, side, mats[d["material"]]
        s.id, s.k, s.r = d["id"] + (":m" if side < 0 else ""), 32, 24
        u, v = np.meshgrid(np.linspace(0, math.pi, s.r), np.linspace(0, 2 * math.pi, s.k, endpoint=False), indexing="ij")
        s.q = np.stack([np.sin(u) * np.cos(v), np.cos(u), np.sin(u) * np.sin(v)], -1).reshape(-1, 3)  # polo = lateral

    def build(s, world, t):
        k = float(ol.staged(t, s.d["window"], 0, 0))
        p = world[s.d["attach"]["to"]]
        i = int(np.argmin(np.abs(p["m"] - s.d["attach"]["u"])))
        c = anchor_point(world, s.d["attach"], s.side)
        R = np.stack([p["T"][i], p["B"][i] * s.side, p["N"][i]])
        V = c + (s.q * s.d["size"] * max(k, 1e-3)) @ R
        x, z = s.q[:, 0], s.q[:, 2]
        rad = np.hypot(x, z)
        slit = (np.abs(x) < 0.13 * np.sqrt(np.clip(1 - (z / 0.62) ** 2, 0, 1))) & (s.q[:, 1] > 0)
        C = np.array(s.mat["color"]) * (0.5 + 0.8 * (1 - rad))[:, None]
        C[slit | (rad > 0.72)] = 0.004
        attr = np.tile([s.mat["metallic"], s.mat["roughness"], s.mat["coat"]], (len(V), 1)).astype(float)
        return V, C, attr, (np.where(slit | (rad > 0.72), 0, s.mat.get("glow", 1.5)) * k)[:, None]

    def faces(s):
        i, j = np.meshgrid(np.arange(s.r - 1), np.arange(s.k), indexing="ij")
        a, b = i * s.k + j, i * s.k + (j + 1) % s.k
        return np.stack([a, b, b + s.k, a + s.k], -1).reshape(-1, 4), np.zeros((0, 3), int)


class Rig:
    def __init__(s, plan):
        s.plan, r = plan, plan["rig"]
        mats = {k: {"metallic": 0, "roughness": 0.5, "coat": 0, **v} for k, v in r["materials"].items()}
        spec = []
        for d in r["strands"]:
            for i in range(d.get("repeat", {}).get("count", 1)):  # fileira (cristas, dentes)
                e = json.loads(json.dumps(d))
                if "repeat" in d:
                    rp, f = d["repeat"], i / max(1, d["repeat"]["count"] - 1)
                    e["id"] = f"{d['id']}{i}"
                    e["attach"]["u"] = rp["u"][0] + (rp["u"][1] - rp["u"][0]) * f
                    q = float(table(rp["size"], np.array([f]), 1)[0])
                    e["path"] = [[c * q for c in p] for p in e["path"]]
                    e["radius"] = [[p[0]] + [c * q for c in p[1:]] for p in e["radius"]]
                    a, b = e["window"]
                    e["window"] = [a + rp.get("delay", 0) * f, b + rp.get("delay", 0) * f]
                spec.append(e)
                if d.get("mirror"):
                    spec.append(mirrored(e))
        s.strands = [Strand(d, mats, r.get("font")) for d in spec]
        sides = lambda d: (1, -1) if d.get("mirror") else (1,)
        s.membranes = [Membrane(d, mats, q) for d in r.get("membranes", []) for q in sides(d)]
        s.eyes = [Eye(d, mats, q) for d in r.get("eyes", []) for q in sides(d)]
        s.parts = s.strands + s.membranes + s.eyes

    def at(s, t):
        world, out = {}, {}
        for st in s.strands:
            out[st.id] = st.surface(st.pose(t, world), t)
        for m in s.membranes:
            out[m.id] = m.build(world)
        for e in s.eyes:
            out[e.id] = e.build(world, t)
        return out


def camera_at(plan, t):
    ks = plan["camera"]
    T = np.array([k["t"] for k in ks], float)
    val = np.array([k["pos"] + k["target"] + [k["lens"], k.get("roll", 0), k.get("fstop", 8)] for k in ks], float)
    if len(ks) == 1:
        return val[0]
    # Hermite monótono (Fritsch-Carlson): passa pelos quadros-chave sem ultrapassar
    h, d = np.diff(T)[:, None], np.diff(val, axis=0) / np.diff(T)[:, None]
    m = np.zeros_like(val)
    same = d[:-1] * d[1:] > 0
    with np.errstate(divide="ignore", invalid="ignore"):
        m[1:-1] = np.where(same, 2 * d[:-1] * d[1:] / (d[:-1] + d[1:]), 0)
    i = int(np.clip(np.searchsorted(T, t, side="right") - 1, 0, len(T) - 2))
    x = float(np.clip((t - T[i]) / h[i, 0], 0, 1))
    v = ((2 * x ** 3 - 3 * x ** 2 + 1) * val[i] + (x ** 3 - 2 * x ** 2 + x) * h[i] * m[i]
         + (-2 * x ** 3 + 3 * x ** 2) * val[i + 1] + (x ** 3 - x ** 2) * h[i] * m[i + 1])
    for q in plan.get("impacts", []):  # impacto físico -> câmera sente, decai
        if t > q["t"]:
            dt = (t - q["t"]) * plan["meta"]["duration"]
            v[2] += q["amount"] * math.exp(-dt * 7) * math.sin(dt * 34)
    return v


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("plan")
    ap.add_argument("--out", default="frames")
    ap.add_argument("--frames", default="all")
    ap.add_argument("--shard", default="0/1")
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--samples", type=int)
    ap.add_argument("--threads", type=int, default=0)
    ap.add_argument("--blend")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args(argv)
    plan = json.load(open(a.plan))
    meta = plan["meta"]
    total = round(meta["fps"] * meta["duration"])
    todo = list(range(total)) if a.frames == "all" else [int(f) for f in a.frames.split(",")]
    si, sn = map(int, a.shard.split("/"))
    todo = todo[si::sn]
    rig = Rig(plan)
    if a.check:
        return check(rig, total)
    import bpy
    from mathutils import Vector
    scene = setup(bpy, plan, a)
    objs = {}
    first = rig.at(0)
    for p in rig.parts:
        V, *_ = first[p.id]
        q, tr = p.faces()
        me = bpy.data.meshes.new(p.id)
        me.from_pydata(V, [], [*map(tuple, q), *map(tuple, tr)])
        me.shade_smooth()
        for nm, ty in (("Col", "FLOAT_COLOR"), ("Mat", "FLOAT_VECTOR"), ("Glow", "FLOAT")):
            me.attributes.new(nm, ty, "POINT")
        me.materials.append(bpy.data.materials["omni_membrane" if isinstance(p, Membrane) else "omni"])
        ob = bpy.data.objects.new(p.id, me)
        scene.collection.objects.link(ob)
        objs[p.id] = ob
    os.makedirs(a.out, exist_ok=True)
    cam = scene.camera
    for f in todo:
        dst = os.path.join(os.path.abspath(a.out), f"{f:05d}.png")
        if os.path.exists(dst) and a.frames == "all":
            continue  # retomável
        t0, t = time.time(), f / (total - 1)
        for pid, (V, C, A, G) in rig.at(t).items():
            me = objs[pid].data
            me.vertices.foreach_set("co", V.astype(np.float32).ravel())
            me.attributes["Col"].data.foreach_set("color", np.c_[np.clip(C, 0, None), np.ones(len(C))].astype(np.float32).ravel())
            me.attributes["Mat"].data.foreach_set("vector", A.astype(np.float32).ravel())
            me.attributes["Glow"].data.foreach_set("value", G.astype(np.float32).ravel())
            objs[pid].hide_render = bool(np.ptp(V, axis=0).max() < 1e-3)
            me.update()
        c = camera_at(plan, t)
        pos, tgt = Vector(c[:3]), Vector(c[3:6])
        cam.location = pos
        q = (tgt - pos).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        from mathutils import Matrix
        cam.matrix_world = Matrix.Translation(pos) @ q @ Matrix.Rotation(math.radians(c[7]), 4, "Z")
        cam.data.lens = c[6]
        cam.data.dof.use_dof = True
        cam.data.dof.focus_distance = (tgt - pos).length
        cam.data.dof.aperture_fstop = c[8]
        scene.cycles.seed = f
        if a.blend:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
            print("salvo", a.blend)
            return
        scene.render.filepath = dst
        bpy.ops.render.render(write_still=True)
        print(f"quadro {f} {time.time() - t0:.1f}s", flush=True)


def check(rig, total):
    """Auditoria geométrica: valores inválidos, saltos entre quadros, chão."""
    prev, worst, bad, low = None, (0, 0, ""), 0, 0.0
    n = min(total, 48)
    for i in range(n):
        g = rig.at(i / (n - 1))
        for pid, (V, *_) in g.items():
            bad += int(~np.isfinite(V).all())
            low = min(low, float(V[:, 2].min()))
            if prev is not None:
                d = float(np.linalg.norm(V - prev[pid][0], axis=1).max())
                worst = max(worst, (d, i, pid))
        prev = g
    print(json.dumps({"pecas": len(rig.parts), "vertices": sum(len(v[0]) for v in g.values()), "malhas_invalidas": bad,
                      "maior_salto": {"unidades": round(worst[0], 3), "t": round(worst[1] / (n - 1), 3), "peca": worst[2]},
                      "penetracao_no_chao": round(-low, 3)}, ensure_ascii=False, indent=1))
    return sys.exit(1 if bad else 0)


def setup(bpy, plan, a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc, meta, look = bpy.context.scene, plan["meta"], plan.get("look", {})
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = a.samples or meta.get("samples", 48)
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = meta.get("bounces", 5)
    sc.cycles.adaptive_threshold = meta.get("noise", 0.05)
    sc.cycles.use_fast_gi = False
    sc.render.use_persistent_data = True
    if a.threads:
        sc.render.threads_mode, sc.render.threads = "FIXED", a.threads
    w, h = meta["resolution"]
    sc.render.resolution_x, sc.render.resolution_y = round(w * a.scale / 2) * 2, round(h * a.scale / 2) * 2
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.exposure = look.get("exposure", 0)

    def node_mat(name):
        m = bpy.data.materials.new(name)
        if not m.node_tree:
            m.use_nodes = True
        nt = m.node_tree
        return nt, nt.nodes["Principled BSDF"]

    for name in ("omni", "omni_membrane"):
        nt, b = node_mat(name)
        at = {}
        for n in ("Col", "Mat", "Glow"):
            at[n] = nt.nodes.new("ShaderNodeAttribute")
            at[n].attribute_name = n
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        lk = nt.links.new
        lk(at["Mat"].outputs["Vector"], sep.inputs[0])
        lk(at["Col"].outputs["Color"], b.inputs["Base Color"])
        lk(sep.outputs[0], b.inputs["Metallic"])
        lk(sep.outputs[1], b.inputs["Roughness"])
        lk(sep.outputs[2], b.inputs["Coat Weight"])
        b.inputs["Coat Roughness"].default_value = 0.12
        lk(at["Col"].outputs["Color"], b.inputs["Emission Color"])
        lk(at["Glow"].outputs["Fac"], b.inputs["Emission Strength"])
        if name == "omni_membrane":  # luz atravessa a pele
            tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
            mx = nt.nodes.new("ShaderNodeMixShader")
            mx.inputs[0].default_value = 0.45
            lk(at["Col"].outputs["Color"], tr.inputs[0])
            lk(b.outputs[0], mx.inputs[1])
            lk(tr.outputs[0], mx.inputs[2])
            lk(mx.outputs[0], nt.nodes["Material Output"].inputs[0])
    fl = look.get("floor", {})
    nt, b = node_mat("omni_floor")
    b.inputs["Base Color"].default_value = [*fl.get("color", [0.02, 0.022, 0.026]), 1]
    b.inputs["Roughness"].default_value = fl.get("roughness", 0.3)
    s = 60  # ciclorama: chão que sobe em curva
    pr = [(-s, 0)] + [(8, 0)] + [(8 + 6 * math.sin(x), 6 - 6 * math.cos(x)) for x in np.linspace(0.1, math.pi / 2, 14)] + [(14, 40)]
    vs = [(x, y, z) for x in (-s, s) for y, z in pr]
    n = len(pr)
    me = bpy.data.meshes.new("floor")
    me.from_pydata(vs, [], [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)])
    me.shade_smooth()
    me.materials.append(bpy.data.materials["omni_floor"])
    sc.collection.objects.link(bpy.data.objects.new("floor", me))
    from mathutils import Vector
    for i, l in enumerate(look["lights"]):
        d = bpy.data.lights.new(f"light{i}", "AREA")
        d.energy, d.color, d.shape = l["power"], l.get("color", [1, 1, 1]), "RECTANGLE"
        d.size, d.size_y = l["size"]
        o = bpy.data.objects.new(d.name, d)
        o.location = l["pos"]
        o.rotation_euler = (Vector(l.get("target", [0, 0, 1.4])) - o.location).to_track_quat("-Z", "Y").to_euler()
        o.visible_camera = False
        sc.collection.objects.link(o)
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    if not wd.node_tree:
        wd.use_nodes = True
    bg = wd.node_tree.nodes.get("Background") or wd.node_tree.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = [*look.get("world", [0.02, 0.025, 0.035]), 1]
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc


if __name__ == "__main__":
    main()
