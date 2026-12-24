"""Volumes e grãos para morph3d.py. Numpy puro (malha externa usa mathutils, já incluído no Blender).

Volume: campo de distância alinhado por caixa, frente de onda no espaço e VOLUME CONSERVADO por construção
(o nível da superfície é escolhido a cada quadro para o volume seguir de A a B sem murchar).
Aceita qualquer número de estágios e qualquer topologia."""
import math, os
import numpy as np
import motion as mo
import omnilib as ol
from particles import assign, curl

FRONTS = {"up": (0, 0, 1), "down": (0, 0, -1), "right": (1, 0, 0), "left": (-1, 0, 0), "back": (0, 1, 0), "front": (0, -1, 0)}


def edt(mask):
    """Distância euclidiana exata até o pixel falso mais próximo (separável)."""
    h, w = mask.shape
    idx = np.arange(w)
    far = 1e6
    last = np.maximum.accumulate(np.where(mask, -far, idx), 1)
    nxt = np.minimum.accumulate(np.where(mask, far, idx)[:, ::-1], 1)[:, ::-1]
    g2 = np.minimum(idx - last, nxt - idx).astype(np.float32) ** 2
    y = np.arange(h, dtype=np.float32)
    out = np.empty((h, w), np.float32)
    for i in range(h):
        out[i] = np.sqrt((g2 + ((y - i) ** 2)[:, None]).min(0))
    return out


def lerp3(grid, q):
    """Amostragem linear; q em índices contínuos, preso à borda."""
    q = [np.clip(a, 0, n - 1.001) for a, n in zip(q, grid.shape)]
    i = [a.astype(int) for a in q]
    f = [a - b for a, b in zip(q, i)]
    out = 0
    for c in np.ndindex(*(2,) * grid.ndim):
        w = 1
        for k, e in enumerate(c):
            w = w * (f[k] if e else 1 - f[k])
        out = out + w * grid[tuple(a + e for a, e in zip(i, c))]
    return out


def load_mesh(path, height=None, at=(0, 0, 0)):
    """Malha externa em triângulos; `height` reescala, `at` é a base central."""
    import bpy
    ext, p = os.path.splitext(path)[1].lower(), os.path.abspath(path)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    {".obj": lambda: bpy.ops.wm.obj_import(filepath=p), ".stl": lambda: bpy.ops.wm.stl_import(filepath=p),
     ".ply": lambda: bpy.ops.wm.ply_import(filepath=p), ".fbx": lambda: bpy.ops.import_scene.fbx(filepath=p),
     ".glb": lambda: bpy.ops.import_scene.gltf(filepath=p), ".gltf": lambda: bpy.ops.import_scene.gltf(filepath=p)}[ext]()
    V, F = [], []
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            n = len(V)
            V += [tuple(o.matrix_world @ v.co) for v in o.data.vertices]
            o.data.calc_loop_triangles()
            F += [[n + i for i in t.vertices] for t in o.data.loop_triangles]
    if not V:
        raise ValueError(f"{path}: nenhum objeto de malha")
    V = np.array(V)
    lo, hi = V.min(0), V.max(0)
    V = V - ((lo + hi) / 2 * (1, 1, 0) + lo * (0, 0, 1))
    return V * (height / (hi - lo)[2] if height else 1) + np.array(at, float), np.array(F, int)


class Solid:
    """Um estágio: {"shape": glyph:X|imagem, "profile": extrude|inflate} | {"sphere": raio} | {"mesh": arquivo}."""
    def __init__(s, d, font):
        s.d = d
        s.c = np.array(d.get("at", [0, 0, 1.5]), float)
        if "sphere" in d:
            s.size = np.full(3, 2.0 * d["sphere"])
        elif "mesh" in d:
            s._mesh(d)
        else:
            m = np.pad(ol.load_shape(d["shape"], d.get("font", font), 720), 42)
            m = np.pad(m, [(0, -n % 3) for n in m.shape])
            ys, xs = np.nonzero(m)
            s.px = 3 * d.get("height", 3.0) / np.ptp(ys)
            f = np.where(m, 0.5 - edt(m), edt(~m) - 0.5) / 3  # a borda passa entre pixels; média de 3x3 tira o degrau
            s.f2 = f.reshape(f.shape[0] // 3, 3, -1, 3).mean((1, 3)).astype(np.float32) * s.px
            s.mid = (((xs.max() + xs.min()) / 2 - 1) / 3, ((ys.max() + ys.min()) / 2 - 1) / 3)
            s.size = np.array([np.ptp(xs) * s.px / 3, d.get("depth", 0.6), np.ptp(ys) * s.px / 3])
            s.thick = max(1e-6, float(-s.f2.min()))

    def _mesh(s, d):
        from mathutils import Vector
        from mathutils.bvhtree import BVHTree
        P, F = load_mesh(d["mesh"], d.get("height", 3.0))
        lo, hi = P.min(0), P.max(0)
        k = 1.0
        s.size, mid = (hi - lo) * k, (hi + lo) / 2
        tree = BVHTree.FromPolygons([Vector((p - mid) * k) for p in P], F.tolist())
        s.step = float(s.size.max()) * 1.3 / 56
        n = np.ceil(s.size * 1.3 / s.step).astype(int) + 1
        s.org = -(n - 1) * s.step / 2
        dirs = [Vector(v).normalized() for v in ((1, .03, .02), (-.02, 1, .03), (.03, -.02, 1))]
        g = np.empty(n, np.float32)
        for i in np.ndindex(*n):
            p = Vector(s.org + np.array(i) * s.step)
            dist = tree.find_nearest(p)[3]
            votes = 0  # dentro = número ímpar de travessias, por maioria de 3 raios (tolera furos)
            for r in dirs:
                q, c = p, 0
                while c < 64:
                    hit = tree.ray_cast(q, r)
                    if hit[0] is None:
                        break
                    c, q = c + 1, hit[0] + r * 1e-4
                votes += c % 2
            g[i] = -dist if votes >= 2 else dist
        s.grid = g

    def sdf(s, x, y, z):
        """Coordenadas relativas ao centro do estágio."""
        if "sphere" in s.d:
            return np.sqrt(x * x + y * y + z * z) - s.d["sphere"]
        if "mesh" in s.d:
            q = [(a - o) / s.step for a, o in zip(np.broadcast_arrays(x, y, z), s.org)]
            out = sum(np.maximum(np.maximum(-a, a - (n - 1)), 0) ** 2 for a, n in zip(q, s.grid.shape)) ** 0.5 * s.step
            return lerp3(s.grid, q) + out
        d2 = lerp3(s.f2, (s.mid[1] - z / s.px, x / s.px + s.mid[0]))
        over = np.maximum(np.abs(x) - s.size[0] * 0.5 - 13 * s.px, 0) + np.maximum(np.abs(z) - s.size[2] * 0.5 - 13 * s.px, 0)
        d2, ay, D = d2 + over, np.abs(y), s.size[1] / 2
        if s.d.get("profile", "extrude") == "inflate":
            u = np.maximum(s.thick + d2, 0) / s.thick  # perfil de meia elipse, medido como distância: sem isso a borda pula de célula em célula
            k0, k1 = np.hypot(u, ay / D), np.hypot(u / s.thick, ay / D ** 2)
            return np.where(k0 < 1e-3, -min(s.thick, D), k0 * (k0 - 1) / np.maximum(k1, 1e-9))
        r = s.d.get("bevel", 0.04)
        a, b = d2 + r, ay - D + r
        return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - r


def surface_nets(f, org, step):
    """Malha de quads na isosuperfície zero, um vértice por célula cruzada."""
    s = f < 0
    n = np.array(f.shape) - 1
    corners = list(np.ndindex(2, 2, 2))
    cut = lambda a, c: a[tuple(slice(e, e + m) for e, m in zip(c, n))]
    cnt = sum(cut(s, c).astype(np.int8) for c in corners)
    cell = np.argwhere((cnt > 0) & (cnt < 8))
    if not len(cell):
        return np.zeros((0, 3)), np.zeros((0, 4), int)
    ident = np.full(n, -1)
    ident[tuple(cell.T)] = np.arange(len(cell))
    acc, w = np.zeros((len(cell), 3)), np.zeros(len(cell))
    for c in corners:
        for ax in range(3):
            if c[ax] == 0:
                e = list(c)
                e[ax] = 1
                a, b = f[tuple((cell + c).T)], f[tuple((cell + e).T)]
                x = (a < 0) != (b < 0)
                t = np.where(x, a / np.where(x, a - b, 1), 0)
                p = np.tile(np.array(c, float), (len(cell), 1))
                p[:, ax] = t
                acc += p * x[:, None]
                w += x
    p = cell + acc / w[:, None]
    G = np.gradient(f)
    for _ in range(2):  # a média das arestas corta caminho nas quinas: assenta o vértice na superfície
        v, g = lerp3(f, p.T), np.stack([lerp3(a, p.T) for a in G], 1)
        p = p - np.clip(v / np.maximum((g * g).sum(1), 1e-9), -0.5, 0.5)[:, None] * g
    V = org + p * step
    Q = []
    for ax in range(3):
        u, v = (ax + 1) % 3, (ax + 2) % 3
        lo = [slice(1, -1)] * 3
        lo[ax] = slice(0, -1)
        hi = list(lo)
        hi[ax] = slice(1, None)
        a, b = s[tuple(lo)], s[tuple(hi)]
        for inside in (True, False):
            e = np.argwhere((a != b) & (a == inside)) + 1
            e[:, ax] -= 1
            du, dv = np.eye(3, dtype=int)[u], np.eye(3, dtype=int)[v]
            ring = [e - du - dv, e - dv, e, e - du]
            q = np.stack([ident[tuple(r.T)] for r in ring], 1)
            Q.append(q if inside else q[:, ::-1])
    Q = np.vstack(Q)
    return V, Q[(Q >= 0).all(1)]


class Volume:
    def __init__(s, d, mats, font):
        s.d, s.id, s.mats = d, d["id"], mats
        s.st = [Solid(e, font) for e in d["stages"]]
        s.res = d.get("res", 110)
        s.moves = d["moves"]
        if len(s.moves) != len(s.st) - 1:
            raise ValueError(f"volume {s.id}: {len(s.st)} estágios pedem {len(s.st) - 1} moves")
        s.vol = []
        for q in s.st:
            f, step, _ = s.field(q, q, 0, None, 0, 0)
            s.vol.append(float(ol.clamp01(0.5 - f / step).sum()) * step ** 3)

    def field(s, A, B, t, mv, va, vb):
        g = ol.smooth(ol.clamp01((t - mv["window"][0]) / (mv["window"][1] - mv["window"][0]))) if mv else 0.0
        size, c = A.size * (1 - g) + B.size * g, A.c * (1 - g) + B.c * g
        liq = (mv or {}).get("liquid", {})
        arc = np.array((mv or {}).get("arc", [0, 0, 0])) * 4 * g * (1 - g)
        c = c + arc
        extra = liq.get("ripple", 0) * 2 + (liq.get("reach", 0.5) if liq.get("drops") else 0)
        pad = 0.16 * size.max() + extra
        big = max(A.size.max(), B.size.max())
        step = float(1.32 * big + 2 * extra) / s.res  # grade presa ao mundo e de passo fixo: se ela andasse, a superfície tremeria
        org = np.floor((c - size / 2 - pad) / step) * step
        n = np.ceil((c + size / 2 + pad - org) / step).astype(int) + 1
        s.org = org
        ax = [np.float32(org[i] - c[i] + np.arange(n[i]) * step).reshape([-1 if j == i else 1 for j in range(3)]) for i in range(3)]

        def pull(S):  # a mesma fração da caixa em A e em B: as partes viajam juntas em vez de evaporar
            r = S.size / size
            return S.sdf(*(a * e for a, e in zip(ax, r))) / float(r.max())
        if A is B:
            return pull(A), step, None
        nrm = [a / size[i] + 0.5 for i, a in enumerate(ax)]
        fr = mv.get("front", "up")
        if fr == "center":
            ph = np.sqrt(sum((a - 0.5) ** 2 for a in nrm)) * 1.3
        else:
            ph = sum((a if v > 0 else 1 - a) * abs(v) for a, v in zip(nrm, FRONTS[fr]))
        k = mo.staged(t, mv, ol.clamp01(ph), 0.35).astype(np.float32)
        f = pull(A) * (1 - k) + pull(B) * k
        k = np.broadcast_to(k, f.shape)
        act = 4 * k * (1 - k)
        if liq.get("ripple"):
            q = liq.get("scale", 5.0)
            x, y, z = [a * q for a in ax]
            w_ = t * mo.DUR[0] / 5  # onda em segundos, não em fração do vídeo
            f = f + liq["ripple"] * act * (np.sin(x + 1.7 * np.sin(z * 0.7 + 9 * w_) + 14 * w_) * np.sin(z * 1.1 - 11 * w_ + y) + 0.4 * np.sin(2.1 * z + 2 * x + 23 * w_))
        if A is not B and 0 < g < 1:  # conserva volume: acha o nível que encerra o volume interpolado
            want = (va ** (1 - g) * vb ** g) / step ** 3
            lo, hi = -0.25 * float(size.min()), 0.25 * float(size.min())
            for _ in range(12):
                mid = (lo + hi) / 2
                if np.clip(0.5 - (f - mid) / step, 0, 1).sum() < want:
                    lo = mid
                else:
                    hi = mid
            f = f - (lo + hi) / 2
        for i in range(liq.get("drops", 0)):  # gotas que saem e voltam, fundidas por tensão
            rnd = np.modf(np.abs(np.sin(np.arange(5) * 127.1 + i * 311.7) * 43758.5453))[0]
            a, b = mv["window"]
            u = (t - a - (b - a) * (0.1 + 0.35 * rnd[0])) / ((b - a) * (0.3 + 0.2 * rnd[1]))
            if 0 < u < 1:
                h, r = 2 * math.pi * rnd[2], liq.get("reach", 0.5)
                p0 = np.array([math.cos(h) * 0.35, 0, rnd[3] - 0.5]) * size
                off = np.array([math.cos(h), math.sin(h) * 0.5, 0.7]) * r * 4 * u * (1 - u)
                rad = (0.05 + 0.06 * rnd[4]) * size.max() * 0.5 * max(math.sin(math.pi * u), 0) ** 0.5
                dr = np.sqrt(sum((e - v) ** 2 for e, v in zip(ax, p0 + off))) - rad
                w = 0.05 * size.max()
                h_ = np.clip(0.5 + 0.5 * (f - dr) / w, 0, 1)
                f = f * (1 - h_) + dr * h_ - w * h_ * (1 - h_)
        return f, step, k

    def at(s, t):
        i = 0
        while i < len(s.moves) - 1 and t >= s.moves[i + 1]["window"][0]:
            i += 1
        mv = s.moves[i]
        if s.d.get("window") and not s.d["window"][0] <= t <= s.d["window"][1]:
            V = np.zeros((0, 3))
        else:
            f, step, k = s.field(s.st[i], s.st[i + 1], t, mv, s.vol[i], s.vol[i + 1])
            V, Q = surface_nets(f, s.org, step)
        if not len(V):
            return dict(V=V, C=V, A=V, G=np.zeros(0), faces=(np.zeros((0, 4), int), np.zeros((0, 3), int)), mutant=True)
        kv = lerp3(k, tuple(((V - s.org) / step).T))
        skin = ol.smooth(kv * 1.35 - 0.35)[:, None]  # matéria muda atrás da forma
        a, b = (s.mats[q.d["material"]] for q in (s.st[i], s.st[i + 1]))
        C = np.array(a["color"]) * (1 - skin) + np.array(b["color"]) * skin
        P = lambda q: a[q] * (1 - skin) + b[q] * skin
        return dict(V=V, C=C, A=np.hstack([P("metallic"), P("roughness"), P("coat")]), G=P("glow")[:, 0], X=P("transmission")[:, 0],
                    faces=(Q, np.zeros((0, 3), int)), mutant=True)


class Grains:
    """Grãos com caminho fechado em t (qualquer quadro sai isolado): {"source","target"} em shape, box ou sphere."""
    def __init__(s, d, mats, font):
        s.d, s.id = d, d["id"]
        s.mats = mats[d.get("material_from", d["material"])], mats[d["material"]]
        s.rng = np.random.default_rng(d.get("seed", 3))
        n = s.n = d.get("count", 1500)
        s.A = s.sample(d["source"], font)
        s.B = s.sample(d["target"], font) if "target" in d else s.A
        if "target" in d:
            s.B = s.B[assign(s.A, s.B)]
        s.r = d.get("size", 0.02) * s.rng.lognormal(0, 0.35, n)
        fr = np.array(FRONTS.get(d.get("front", "right"), (1, 0, 0)), float)
        q = s.A @ fr
        s.ph = ol.clamp01((q - q.min()) / max(np.ptp(q), 1e-9) * 0.85 + 0.15 * s.rng.random(n))
        g = (1 + 5 ** 0.5) / 2
        ico = np.array([(-1, g, 0), (1, g, 0), (-1, -g, 0), (1, -g, 0), (0, -1, g), (0, 1, g), (0, -1, -g), (0, 1, -g), (g, 0, -1), (g, 0, 1), (-g, 0, -1), (-g, 0, 1)])
        s.ico = ico / np.linalg.norm(ico[0])
        T = np.array([(0, 11, 5), (0, 5, 1), (0, 1, 7), (0, 7, 10), (0, 10, 11), (1, 5, 9), (5, 11, 4), (11, 10, 2), (10, 7, 6), (7, 1, 8),
                      (3, 9, 4), (3, 4, 2), (3, 2, 6), (3, 6, 8), (3, 8, 9), (4, 9, 5), (2, 4, 11), (6, 2, 10), (8, 6, 7), (9, 8, 1)])
        P = s.ico
        for _ in range(3 if n <= 20 else 1 if n <= 400 else 0):  # poucos grãos aparecem de perto: esfera lisa
            e = np.sort(np.stack([T[:, [0, 1]], T[:, [1, 2]], T[:, [2, 0]]], 1).reshape(-1, 2), 1)
            u, inv = np.unique(e, axis=0, return_inverse=True)
            m = len(P) + inv.reshape(-1, 3)
            P = np.vstack([P, P[u].mean(1)])
            T = np.vstack([np.c_[T[:, 0], m[:, 0], m[:, 2]], np.c_[T[:, 1], m[:, 1], m[:, 0]], np.c_[T[:, 2], m[:, 2], m[:, 1]], m])
        s.ico = P / np.linalg.norm(P, axis=1, keepdims=True)
        s.faces = (np.zeros((0, 4), int), (T[None] + np.arange(n)[:, None, None] * len(P)).reshape(-1, 3))

    def sample(s, d, font):
        n = s.n
        if "box" in d:
            lo, hi = np.array(d["box"], float)
            if d.get("soft"):  # nuvem densa no meio e rala na borda; nunca abaixo da base da caixa
                q = 0.5 + s.rng.normal(0, 0.24, (n, 3))
                q[:, 2] = np.abs(s.rng.normal(0, 0.42, n))
                return lo + q * (hi - lo)
            return lo + s.rng.random((n, 3)) * (hi - lo)
        if "sphere" in d:
            v = s.rng.normal(size=(n, 3))
            return np.array(d.get("at", [0, 0, 1.5])) + v / np.linalg.norm(v, axis=1, keepdims=True) * d["sphere"] * s.rng.random((n, 1)) ** (1 / 3)
        m = ol.load_shape(d["shape"], d.get("font", font))
        ys, xs = np.nonzero(m)
        i = s.rng.permutation(np.resize(s.rng.permutation(len(ys)), n))
        k = d.get("height", 3.0) / np.ptp(ys)
        at = d.get("at", [0, 0, 1.5])
        return np.stack([(xs[i] + s.rng.random(n) - 0.5 - (xs.max() + xs.min()) / 2) * k + at[0],
                         at[1] + s.rng.uniform(-0.5, 0.5, n) * d.get("depth", 0.3),
                         ((ys.max() + ys.min()) / 2 - ys[i] - s.rng.random(n) + 0.5) * k + at[2]], 1)

    def at(s, t):
        d = s.d
        k = mo.staged(t, d, s.ph, 0.4)[:, None] if "target" in d else np.zeros((s.n, 1))
        act = 4 * k * (1 - k)
        P = s.A * (1 - k) + s.B * k
        P = P + curl(P * 0.4 + s.ph[:, None], t * 6, 3.0) * d.get("swirl", 0.3) * act
        P[:, 2] -= (d.get("gravity", 0) * act)[:, 0]
        P = P + curl(s.A * 0.5, t * 5, 2.0) * d.get("drift", 0) * (1 - k)
        a, b = d.get("fade", [-1, 0]), d.get("vanish", [2, 3])
        vis = ol.smooth((t - a[0]) / (a[1] - a[0])) * (1 - ol.smooth((t - b[0]) / (b[1] - b[0])))
        V = (P[:, None] + s.ico[None] * (s.r * max(vis, 1e-4))[:, None, None]).reshape(-1, 3)
        k = np.repeat(k, len(s.ico), 0)
        m0, m1 = s.mats
        q = lambda n_: m0[n_] * (1 - k) + m1[n_] * k
        return dict(V=V, C=np.array(m0["color"]) * (1 - k) + np.array(m1["color"]) * k, A=np.hstack([q("metallic"), q("roughness"), q("coat")]),
                    G=q("glow")[:, 0], X=q("transmission")[:, 0], faces=s.faces)
