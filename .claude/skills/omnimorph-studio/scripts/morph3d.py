#!/usr/bin/env python3
"""Motor 3D: traços (rig), volumes (SDF) e grãos na mesma cena, com câmera contínua. Precisa do módulo `bpy`
(pip install bpy) ou de `blender -b --python morph3d.py -- <args>`.

  python morph3d.py plano.json --check                                   # só geometria, sem render
  python morph3d.py plano.json --out stills --frames 0,60,120 --scale .35 --samples 8
  python morph3d.py plano.json --out quadros [--frames 10-60] [--shard 0/4 --threads 1]   # retomável
  python morph3d.py plano.json --blend cena.blend --frames 90            # salva o estado para abrir no Blender

Nos traços a malha tem topologia fixa: cada vértice é um ponto material, por isso escamas, cor e volume ficam presos
ao corpo. Volumes mudam de topologia à vontade (volume_morph.py). Formato do plano: references/3d-animation.md
"""
import argparse, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as mo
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


def gauss(a, sigma, ring=False):
    """Suaviza ao longo do traço prolongando as pontas em linha reta (não encolhe terminais); anel usa a volta."""
    a = np.asarray(a, float)
    r = int(sigma * 3)
    pad = lambda e, i: 2 * e - i[::-1]
    x = np.concatenate([a[-r - 1:-1], a, a[1:r + 1]] if ring else [pad(a[:1], a[1:r + 1]), a, pad(a[-1:], a[-r - 1:-1])])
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

        ends = []
        for spec, u in ((d.get("source"), us), (d.get("target") or {"path": d["path"], "radius": d["radius"], "square": d.get("square", 2.0)}, ut)):
            if spec is None:  # brota do pai: caminho dobrado, comprimento e raio nulos
                ends.append((at(catmull(d.get("fold", d.get("path")), dense), ut), [np.zeros(s.n)] * 3, 2.0, None))
            elif "path" in spec:  # curva livre: [u, dorsal, ventral, lateral] por seção
                ends.append((at(catmull(spec["path"], dense), u), [table(spec["radius"], u, i) for i in (1, 2, 3)], spec.get("square", 2.0), None))
            else:
                ends.append(s.stroke(spec, spec.get("font", font), u, dense, at))
        s.grown = d.get("source") is None
        (sp, s.sr, s.ssq, s.shear), (tp, s.tr, s.tsq, s.tshear) = ends
        s.sp, s.tp = sp, tp
        s.sT, s.sL = s._intrinsic(sp)
        s.tT, s.tL = s._intrinsic(tp)
        # caminhos que saem do plano da letra não têm ângulo estável: interpola a direção como vetor
        s.free = s.grown or max(np.abs(s.sT[:, 1]).max(), np.abs(s.tT[:, 1]).max()) > 0.75
        if not s.free:  # plano: interpola ângulos, com voltas contadas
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

    def stroke(s, src, font, us, dense, at):
        """Traço real de um glifo ou imagem, em unidades de cena: (centro, raios, quadratura, inclinação do corte)."""
        if "word" in src:  # letra de uma palavra: x, base e altura saem da fonte; `x` e `z` são o centro e a linha de base da palavra
            w = ol.typeset({**src, "height": src.get("height", 3.0), "at": [src.get("x", 0), 0]}, font)
            src = {**w, "x": w["at"][0], "z": src.get("z", 0) + src.get("height", 3.0) / 2 - w["at"][1] - w["height"] / 2}
        g = np.linspace(0, 1, dense)
        mask = ol.load_shape(src["shape"], font)
        st = ol.strands(mask)[src.get("stroke", 0)]
        ys, xs = np.nonzero(mask)
        sc = src.get("height", 3.0) / (ys.max() - ys.min())

        def world(q):
            return np.stack([(q[:, 0] - (xs.max() + xs.min()) / 2) * sc + src.get("x", 0),
                             np.full(len(q), src.get("y", 0.0)), (ys.max() - q[:, 1]) * sc + src.get("z", 0)], 1)
        c, edge = world(st["path"]), world(st["left"]) - world(st["path"])
        if {"right": c[0, 0] < c[-1, 0], "left": c[0, 0] > c[-1, 0], "top": c[0, 2] < c[-1, 2],
                "bottom": c[0, 2] > c[-1, 2]}[src.get("start", "top")]:
            c, edge = c[::-1], edge[::-1]
        e = np.linalg.norm(np.diff(c, axis=0), axis=1)
        arc = np.r_[0, np.cumsum(e)] / e.sum()
        c = gauss(catmull(c, dense), dense * 0.008, st["closed"])  # sem facetas: tangente contínua
        edge = np.stack([gauss(np.interp(g, arc, edge[:, i]), dense * 0.006, st["closed"]) for i in range(3)], 1)
        p = at(c, us)
        edge = np.stack([np.interp(us, g, edge[:, i]) for i in range(3)], 1)
        half = np.linalg.norm(edge, axis=1)
        T = unit(np.gradient(p, axis=0))
        N = unit(np.cross(s.ref, T))
        side = np.sign((edge * N).sum(1).mean())
        # inclinação do corte real da letra em relação à perpendicular do traço
        shear = np.arctan2((edge * T).sum(1) * side, (edge * N).sum(1) * side)
        flat = np.full(s.n, src.get("depth", 0.5) / 2 * (1 - 0.008 * src.get("stroke", 0)))  # faces nunca coplanares
        return p, [half, half, flat], src.get("square", 10.0), shear

    @staticmethod
    def _intrinsic(p):
        e = np.diff(p, axis=0)
        return unit(e), np.linalg.norm(e, axis=1)

    @staticmethod
    def _angles(T):
        return [np.unwrap(np.arctan2(T[:, 2], T[:, 0])), np.arcsin(np.clip(T[:, 1], -1, 1))]

    def pose(s, t, world):
        k = mo.staged(t, s.d, s.phase, 0.0, window=s.window)
        kc = ol.clamp01(k)
        ke = (k[1:] + k[:-1]) / 2
        if s.free:
            T = unit(s.sT * (1 - ke)[:, None] + s.tT * ke[:, None])
            L = s.tL * np.maximum(ke, 0) if s.grown else s.sL ** (1 - ke) * s.tL ** ke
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
                dz = z0 - P[-1, 2]
                if dz > 1e-4:  # o apoio entra aos poucos, conforme a perna aponta para baixo: ligado de uma vez, o pé saltava
                    a, b = s.window  # quem apoia não oscila: o chão cortaria a mola em seco
                    f = (z0 - foot) * float(ol.smooth((t - a) / ((b - a) * (1 - s.d.get("stagger", mo.FEEL.get(s.d.get("feel"), {}).get("stagger", 0)))))) / dz
                    P[:, 2] = z0 + (P[:, 2] - z0) * (1 + (f - 1) * float(ol.smooth(dz / (0.4 * L.sum()))))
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
        if s.shear is not None or s.tshear is not None:
            q = ((0 if s.shear is None else s.shear) * (1 - kc) + (0 if s.tshear is None else s.tshear) * kc)[:, None]
            N = np.cos(q) * N + np.sin(q) * T
        g = ol.clamp01(k) ** (0.6 if s.grown else s.d.get("thicken", 1))  # thicken > 1: engrossa só ao chegar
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
            sw = mo.staged(t, sf, s.phase, 0.5)[:, None]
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
        attr = np.stack([src[q] * (1 - skin) + dst[q] * skin for q in ("metallic", "roughness", "coat", "transmission")], -1)
        glow = s.sf.get("front_glow", 0) * 4 * skin * (1 - skin) + src["glow"] * (1 - skin) + dst["glow"] * skin
        V = V.reshape(-1, 3)
        V = np.vstack([V, w["P"][:1], w["P"][-1:]])
        ext = lambda A: np.vstack([A.reshape(-1, A.shape[-1]), A[0].mean(0)[None], A[-1].mean(0)[None]])
        return V, ext(np.broadcast_to(col3, (n, K, 3))), ext(np.broadcast_to(attr, (n, K, 4))), ext(np.asarray(glow)[..., None])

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
                u = g * (1 - s.d.get("scallop", 0.2) * max(math.sin(math.pi * v), 0) ** 0.8)
                p = at(a, ra, u) * (1 - v) + at(b, rb, u) * v
                gap = np.linalg.norm(at(a, ra, u) - at(b, rb, u), axis=1)[:, None]
                p = p + np.array(s.d.get("billow", [0, 0, 0.1])) * gap * math.sin(math.pi * v) * np.array([1, s.side, 1])
                V.append(p)
                vein = 0.75 + 0.25 * np.cos(2 * math.pi * (v * 3 + 0.25 * np.sin(g * 9)))
                C.append(np.array(s.mat["color"]) * (0.55 + 0.6 * g[:, None]) * vein[:, None])
        V, C = np.vstack(V), np.vstack(C)
        attr = np.tile([s.mat["metallic"], s.mat["roughness"], s.mat["coat"], s.mat["transmission"]], (len(V), 1)).astype(float)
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
        k = float(mo.staged(t, s.d, 0, 0))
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
        attr = np.tile([s.mat["metallic"], s.mat["roughness"], s.mat["coat"], s.mat["transmission"]], (len(V), 1)).astype(float)
        return V, C, attr, (np.where(slit | (rad > 0.72), 0, s.mat["glow"]) * k)[:, None]

    def faces(s):
        i, j = np.meshgrid(np.arange(s.r - 1), np.arange(s.k), indexing="ij")
        a, b = i * s.k + j, i * s.k + (j + 1) % s.k
        return np.stack([a, b, b + s.k, a + s.k], -1).reshape(-1, 4), np.zeros((0, 3), int)


class Rig:
    def __init__(s, plan):
        s.plan, r = plan, plan["rig"]
        mats = s.materials(r["materials"])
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

    @staticmethod
    def materials(m):
        return {k: {"metallic": 0, "roughness": 0.5, "coat": 0, "transmission": 0, "glow": 0, **v} for k, v in m.items()}

    def at(s, t):
        world, out = {}, {}
        for st in s.strands:
            out[st.id] = st.surface(st.pose(t, world), t)
        for m in s.membranes:
            out[m.id] = m.build(world)
        for e in s.eyes:
            out[e.id] = e.build(world, t)
        return out


class Scene:
    """Junta tudo o que o plano pedir: rig (traços), volumes (SDF) e grains (grãos). Cada parte é função pura de t."""
    def __init__(s, plan):
        mo.inherit(plan)
        s.rig = Rig(plan) if plan.get("rig") else None
        s.more = []
        if plan.get("volumes") or plan.get("grains"):
            import volume_morph as vm
            mats = Rig.materials(plan.get("materials") or plan["rig"]["materials"])
            s.more = [vm.Volume(d, mats, plan.get("font")) for d in plan.get("volumes", [])]
            s.more += [vm.Grains(d, mats, plan.get("font")) for d in plan.get("grains", [])]

        s.spatial, s.floor = [], plan.get("look", {}).get("floor") is not False and not plan.get("surfaces")
        if any(plan.get(k) for k in ("surfaces", "blocks", "letters")):
            import bpy  # noqa: F401  (dá acesso ao mathutils)
            import spatial_type as sp
            mats, f = Rig.materials(plan["materials"]), plan.get("font")
            s.spatial = [sp.Surface(d, mats, f, plan) for d in plan.get("surfaces", [])]
            s.spatial += [sp.Blocks(d, mats, f) for d in plan.get("blocks", [])] + [sp.Letters(d, mats, f) for d in plan.get("letters", [])]

    def at(s, t):
        out = {}
        for m in s.spatial:
            out.update(m.parts(t))
        if s.rig:
            for p, (V, C, A, G) in zip(s.rig.parts, s.rig.at(t).values()):
                out[p.id] = dict(V=V, C=C, A=A[:, :3], G=G, X=A[:, 3] if A.shape[1] > 3 else np.zeros(len(V)), faces=p.faces(), flat_caps=isinstance(p, Strand),
                                 shader="omni_membrane" if isinstance(p, Membrane) else "omni")
        for m in s.more:
            out[m.id] = m.at(t)
        return out


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    ap = argparse.ArgumentParser()
    ap.add_argument("plan")
    ap.add_argument("--out", default="frames")
    ap.add_argument("--frames", default="all", help="all | 0,40,90 | 10-60")
    ap.add_argument("--shard", default="0/1")
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--samples", type=int)
    ap.add_argument("--threads", type=int, default=0)
    ap.add_argument("--blend")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args(argv)
    plan = json.load(open(a.plan))
    total = round(plan["meta"]["fps"] * plan["meta"]["duration"])
    if a.frames == "all":
        todo = list(range(total))
    elif "-" in a.frames:
        i, j = map(int, a.frames.split("-"))
        todo = list(range(i, j + 1))
    else:
        todo = [int(f) for f in a.frames.split(",")]
    si, sn = map(int, a.shard.split("/"))
    scene = Scene(plan)
    if a.check:
        if scene.spatial:
            import spatial_type
            print(json.dumps({"integracao": spatial_type.audit(scene.spatial, plan)}, ensure_ascii=False, indent=1))
        return check(scene, total)
    import blender_core
    blender_core.render(plan, a, todo[si::sn], total, scene.at)


def check(rig, total):
    """Auditoria geométrica: valores inválidos, saltos entre quadros, chão."""
    prev, worst, bad, low = None, (0, 0, ""), 0, 0.0
    n = min(total, 48)
    for i in range(n):
        g = rig.at(i / (n - 1))
        for pid, p in g.items():
            V = p["V"]
            if not len(V):
                continue
            bad += int(~np.isfinite(V).all())
            low = min(low, float(V[:, 2].min()))
            if prev is not None and not p.get("mutant"):
                d = float(np.linalg.norm(V - prev[pid]["V"], axis=1).max())
                worst = max(worst, (d, i, pid))
        prev = g
    pid, t0 = worst[2], (worst[1] - 1) / (n - 1)  # refaz o pior trecho na cadência real: a medida vale por quadro
    size = np.ptp(np.concatenate([v["V"] for v in g.values() if len(v["V"])]), 0).max()
    jump = 0.0
    if pid:
        ts = [t0 + k / (total - 1) for k in range(int(math.ceil((total - 1) / (n - 1))) + 1)]
        q = [rig.at(min(t, 1.0))[pid]["V"] for t in ts]
        jump = max(float(np.linalg.norm(b - a, axis=1).max()) for a, b in zip(q, q[1:]))
    rep = {"pecas": len(g), "vertices": sum(len(v["V"]) for v in g.values()), "malhas_invalidas": bad,
           "maior_passo_por_quadro": {"unidades": round(jump, 3), "%_da_cena": round(100 * jump / size, 1), "t": round(t0, 3), "peca": pid}}
    if rig.floor:
        rep["penetracao_no_chao"] = round(max(0.0, -low), 3)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    return sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
