"""Tipografia espacial: o texto é triangulado DENTRO da malha da superfície, não colado por cima.
  plan["surfaces"]    parede, chão, teto, encosta, água, malha importada; textos engraved|embossed|extruded|inlaid|painted
  plan["blocks"]      texto construído com tijolos, prédios, tábuas ou capim (stages: cidade -> palavra -> cidade)
  plan["letters"]     letras com volume, soltas no espaço
  plan["projections"] texto projetado por um refletor físico (distorção e oclusão corretas)
Mesma câmera, materiais, render e auditoria de morph3d.py. Formato e receitas: references/spatial-typography.md"""
import math
import numpy as np
import motion as mo
import omnilib as ol

FACING = {"front": ((1, 0, 0), (0, 0, 1)), "back": ((-1, 0, 0), (0, 0, 1)), "up": ((1, 0, 0), (0, 1, 0)), "down": ((1, 0, 0), (0, -1, 0)),
          "left": ((0, 1, 0), (0, 0, 1)), "right": ((0, -1, 0), (0, 0, 1))}  # left = parede à esquerda de quem olha para +Y
# relevo (unidades), ruído do shader: escala, esticamento, bump, contraste
KINDS = {
    "smooth": dict(relief=0.0, scale=4, stretch=(1, 1), bump=0.0, contrast=0.0),
    "concrete": dict(relief=0.012, scale=7, stretch=(1, 1), bump=0.25, contrast=0.35),
    "plaster": dict(relief=0.008, scale=12, stretch=(1, 1), bump=0.2, contrast=0.15),
    "asphalt": dict(relief=0.01, scale=60, stretch=(1, 1), bump=0.7, contrast=0.6),
    "rock": dict(relief=0.16, scale=5, stretch=(1, 1.8), bump=0.8, contrast=0.6),
    "sand": dict(relief=0.05, scale=90, stretch=(1, 1), bump=0.35, contrast=0.25),
    "snow": dict(relief=0.06, scale=70, stretch=(1, 1), bump=0.15, contrast=0.05),
    "wood": dict(relief=0.006, scale=5, stretch=(0.12, 3), bump=0.35, contrast=0.75),
    "metal": dict(relief=0.0, scale=30, stretch=(0.03, 4), bump=0.06, contrast=0.12),
    "water": dict(relief=0.03, scale=3, stretch=(1, 1), bump=0.0, contrast=0.0),
}


def noise(x, y, seed=0):
    i, j = np.floor(x).astype(np.int64), np.floor(y).astype(np.int64)
    f, g = x - i, y - j
    f, g = f * f * f * (f * (f * 6 - 15) + 10), g * g * g * (g * (g * 6 - 15) + 10)

    def h(a, b):
        n = (a * 374761393 + b * 668265263 + seed * 1274126177) & 0xffffffff
        n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
        return ((n ^ (n >> 16)) & 0xffff) / 65535.0
    return (h(i, j) * (1 - f) + h(i + 1, j) * f) * (1 - g) + (h(i, j + 1) * (1 - f) + h(i + 1, j + 1) * f) * g


def fbm(x, y, seed=0, o=5):
    return sum(noise(x * 2 ** k + 17 * k, y * 2 ** k - 9 * k, seed + k) / 2 ** k for k in range(o)) / (2 - 2 ** (1 - o)) * 2 - 1


def basis(d):
    f = d.get("facing", "front")
    if isinstance(f, dict):
        N, W = (np.array(f[k], float) for k in ("normal", "up"))
        N /= np.linalg.norm(N)
        U = np.cross(W, N)
        U /= np.linalg.norm(U)
        return U, np.cross(N, U), N
    U, W = (np.array(v, float) for v in FACING[f])
    return U, W, np.cross(U, W)


class Frame:
    """Superfície paramétrica (u direita, v acima, em unidades de cena): plana, curva, encosta ou malha importada."""
    def __init__(s, d):
        s.d, s.at = d, np.array(d.get("at", [0, 0, 0]), float)
        s.U, s.W, s.N = basis(d)
        s.R, s.hills, s.bvh, s.memo = d.get("radius"), d.get("hills"), None, {}
        if d.get("mesh"):
            from volume_morph import load_mesh
            from mathutils.bvhtree import BVHTree
            s.V, s.F = load_mesh(d["mesh"], d.get("mesh_height"), d.get("mesh_at", d.get("at", [0, 0, 0])))
            s.bvh = BVHTree.FromPolygons(s.V.tolist(), s.F.tolist())

    def base(s, u, v):
        if s.R:
            a = u / s.R
            P = s.at + (s.R * np.sin(a))[:, None] * s.U + (s.R * (np.cos(a) - 1))[:, None] * s.N
            N = np.sin(a)[:, None] * s.U + np.cos(a)[:, None] * s.N
        else:
            P, N = s.at + u[:, None] * s.U, np.repeat(s.N[None], len(u), 0)
        P = P + v[:, None] * s.W
        if s.hills:
            h = s.hills
            P = P + N * ((fbm(u / h["scale"] + 3.1, v / h["scale"], h.get("seed", 5), 4) + h.get("bias", 0)) * h["amount"])[:, None]
        if s.bvh:
            from mathutils import Vector
            far = 100.0
            Q = np.full(len(u), np.nan)
            for i, p in enumerate(P):
                hit = s.bvh.ray_cast(Vector(p + s.N * far), Vector(-s.N))
                if hit[0] is not None:
                    Q[i] = far - hit[3]
            s.miss = np.isnan(Q)
            P = P + s.N * np.nan_to_num(Q)[:, None]
        return P, N


class Text:
    """Contornos vetoriais do texto (ou da imagem) em unidades (u, v), por letra, com anéis prontos para virar parede."""
    def __init__(s, d, font):
        s.d = d
        name = d.get("shape") or "glyph:" + d["text"]
        m = s.mask = ol.load_shape(name, d.get("font", font), 420)
        ys, xs = np.nonzero(m)
        s.k = d["height"] / (np.ptp(ys) + 1)
        s.o = np.array([(xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2])
        s.c = np.array(d.get("center", [0, 0]), float)
        s.rot = math.radians(d.get("rotate", 0))
        s.box = (np.ptp(xs) + 1) * s.k, d["height"]
        from volume_morph import edt
        q = np.pad(m, 4)
        f = edt(~q) * -1.0 + edt(q)
        for _ in range(4):
            g = np.pad(f, 1, mode="edge")
            f = (g[1:-1, 1:-1] * 4 + 2 * (g[:-2, 1:-1] + g[2:, 1:-1] + g[1:-1, :-2] + g[1:-1, 2:]) + g[:-2, :-2] + g[:-2, 2:] + g[2:, :-2] + g[2:, 2:]) / 16
        s.field = f  # distância até a borda, em pixels da máscara (positiva por dentro)
        s.label, n = label(m)
        cx = np.array([np.nonzero(s.label == i)[1].mean() for i in range(1, n + 1)])
        s.phase = np.zeros(n + 1)
        s.phase[1:] = (cx - cx.min()) / max(np.ptp(cx), 1e-9)
        s.count = n

    def uv(s, p):
        q = (np.asarray(p, float) - s.o) * s.k * (1, -1)
        c, r = math.cos(s.rot), math.sin(s.rot)
        return q @ np.array([[c, r], [-r, c]]) + s.c

    def px(s, uv):
        c, r = math.cos(s.rot), math.sin(s.rot)
        return (np.asarray(uv, float) - s.c) @ np.array([[c, -r], [r, c]]) / s.k * (1, -1) + s.o

    def at(s, uv):
        """Rótulo da letra (0 = fora) em cada ponto."""
        p = np.round(s.px(uv)).astype(int)
        H, W = s.mask.shape
        ok = (p[:, 0] >= 0) & (p[:, 1] >= 0) & (p[:, 0] < W) & (p[:, 1] < H)
        out = np.zeros(len(p), int)
        out[ok] = s.label[p[ok, 1], p[ok, 0]]
        return out

    def dist(s, uv):
        """Distância assinada até a borda (unidades; positiva por dentro)."""
        p = s.px(uv) + 4
        H, W = s.field.shape
        c = np.clip(p, 0, (W - 1.001, H - 1.001))
        i = c.astype(int)
        f = c - i
        g = s.field
        v = (g[i[:, 1], i[:, 0]] * (1 - f[:, 0]) + g[i[:, 1], i[:, 0] + 1] * f[:, 0]) * (1 - f[:, 1]) + (g[i[:, 1] + 1, i[:, 0]] * (1 - f[:, 0]) + g[i[:, 1] + 1, i[:, 0] + 1] * f[:, 0]) * f[:, 1]
        return (v - np.linalg.norm(p - c, axis=1)) * s.k

    def rings(s, offs):
        """Curvas de nível da distância até a borda, uma por deslocamento para dentro: nunca se cruzam, nem em quina aguda."""
        out = []
        H, W = s.mask.shape
        seg = s.d["height"] / 40 / s.k
        for r, o in enumerate(offs):
            for c in ol.contours(s.field - o / s.k + 0.5, 0):
                if abs(ol.area(c)) < 20:
                    continue
                c = simplify(c - 4, 0.12)
                e = np.linalg.norm(np.roll(c, -1, 0) - c, axis=1)
                c = np.vstack([c[i] + (c[(i + 1) % len(c)] - c[i]) * np.linspace(0, 1, max(1, math.ceil(e[i] / seg)), endpoint=False)[:, None] for i in range(len(c))])
                near = [s.label[tuple(np.clip(np.round(c + d).astype(int), 0, (W - 1, H - 1)).T[::-1])] for d in ((0, 0), (2, 0), (-2, 0), (0, 2), (0, -2))]
                l = np.concatenate(near)
                out.append((s.uv(c), int(np.bincount(l[l > 0]).argmax()) if (l > 0).any() else 1, r))
        return out


def simplify(c, tol):
    """Douglas-Peucker fechado: poucos pontos nas retas, canto vivo preservado."""
    j = int(np.argmax(np.linalg.norm(c - c[0], axis=1)))
    keep, st = np.zeros(len(c) + 1, bool), [(0, j), (j, len(c))]
    p = np.vstack([c, c[:1]])
    keep[[0, j, len(c)]] = True
    while st:
        a, b = st.pop()
        if b - a < 2:
            continue
        d = p[b] - p[a]
        q = p[a + 1:b] - p[a]
        e = np.abs(q[:, 0] * d[1] - q[:, 1] * d[0]) / (np.linalg.norm(d) + 1e-9)
        i = int(np.argmax(e))
        if e[i] > tol:
            keep[a + 1 + i] = True
            st += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[:-1][keep[:-1]]


def label(m):
    """Componentes conexos por linhas; peças empilhadas na mesma coluna (i, á, ç) contam como uma letra."""
    parent, runs, prev = [], [], []

    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]
            a = parent[a]
        return a
    for y in range(m.shape[0]):
        e = np.flatnonzero(np.diff(np.concatenate([[0], m[y].astype(np.int8), [0]])))
        cur = []
        for a, b in zip(e[::2], e[1::2]):
            i = len(parent)
            parent.append(i)
            for pa, pb, pi in prev:
                if pa <= b and a <= pb:
                    parent[find(i)] = find(pi)
            cur.append((a, b, i))
            runs.append((y, a, b, i))
        prev = cur
    ext = {}
    for y, a, b, i in runs:
        r = find(i)
        lo, hi = ext.get(r, (a, b))
        ext[r] = min(lo, a), max(hi, b)
    groups = []
    for r, (a, b) in sorted(ext.items(), key=lambda q: q[1]):
        g = next((g for g in groups if min(b, g[1]) - max(a, g[0]) > 0.6 * min(b - a, g[1] - g[0])), None)
        if g:
            g[0], g[1] = min(a, g[0]), max(b, g[1])
            g[2].append(r)
        else:
            groups.append([a, b, [r]])
    num = {r: k + 1 for k, g in enumerate(groups) for r in g[2]}
    out = np.zeros(m.shape, int)
    for y, a, b, i in runs:
        out[y, a:b] = num[find(i)]
    return out, len(groups)


def triangulate(P, E):
    from mathutils import Vector, geometry
    r = geometry.delaunay_2d_cdt([Vector(p) for p in P], [tuple(map(int, e)) for e in E], [], 0, 1e-7)
    uv = np.array([tuple(v) for v in r[0]])
    src = np.array([o[0] if o else -1 for o in r[3]])
    T = np.array(r[2], int)
    a, b, c = uv[T[:, 0]], uv[T[:, 1]], uv[T[:, 2]]
    T[((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]) < 0] = T[((b - a)[:, 0] * (c - a)[:, 1] - (b - a)[:, 1] * (c - a)[:, 0]) < 0][:, ::-1]
    return uv, src, T


def nearest(Q, P):
    from mathutils.kdtree import KDTree
    kd = KDTree(len(P))
    for i, p in enumerate(P):
        kd.insert((p[0], p[1], 0), i)
    kd.balance()
    r = [kd.find((q[0], q[1], 0)) for q in Q]
    return np.array([x[2] for x in r]), np.array([x[1] for x in r])


def spec_of(d):
    k = dict(KINDS[d.get("kind", "smooth")])
    k.update({n: d[n] for n in ("relief", "scale", "stretch", "bump", "contrast", "texture") if n in d})
    return k


def matter(mats, d, base, key="material"):
    """Material do texto; "match" herda o da superfície (peça do mesmo lote, com leve diferença de idade)."""
    m = d.get(key, "match")
    if m != "match":
        return mats[m]
    m = dict(mats[base])
    m["color"] = np.array(m["color"], float) * (1 + d.get("tint", 0.0))
    m["roughness"] = np.clip(np.array(m["roughness"], float) * (1 - 0.4 * d.get("polish", 0)), 0.02, 1)
    return m


CH = ("color", "metallic", "roughness", "coat", "glow", "transmission")


class Surface:
    def __init__(s, d, mats, font, plan):
        s.d, s.id, s.plan, s.fr = d, d["id"], plan, Frame(d)
        s.spec = spec_of(d)
        s.mats = mats
        s.texts = [Text(x, font) for x in d.get("texts", [])]
        if "size" not in d and d.get("mesh") and s.texts:  # em malha importada, basta cobrir o texto
            d["size"] = [2 * max(abs(x.c[i]) + 0.7 * x.box[i] for x in s.texts) for i in (0, 1)]
        w, h = d["size"]
        n = d.get("res", 260)  # células no lado maior, fora do texto; perto do texto a malha é mais fina
        cell = max(w, h) / n
        gx, gy = np.meshgrid(np.linspace(-w / 2, w / 2, max(2, round(w / cell))), np.linspace(-h / 2, h / 2, max(2, round(h / cell))))
        G = np.stack([gx.ravel(), gy.ravel()], 1)
        rows, edges, ids, m = [], [], [], 0  # ids: texto, letra, anel
        for ti, t in enumerate(s.texts):
            x = t.d
            H = x["height"]
            wall = x.get("draft", 0.012) * H  # parede quase vertical
            bev = x.get("bevel", 0.02) * H
            offs = [0, 0.12 * wall, wall, wall + bev]
            fine = H / x.get("detail", 60)
            bw, bh = t.box[0] / 2 + 0.25 * H, t.box[1] / 2 + 0.25 * H
            q = np.stack(np.meshgrid(np.arange(-bw, bw, fine), np.arange(-bh, bh, fine)), -1).reshape(-1, 2) + t.c
            if fine < cell and not t.rot:
                G = np.vstack([G[(np.abs(G - t.c) > (bw, bh)).any(1)], q[(np.abs(q) < (w / 2, h / 2)).all(1)]])
            rg = t.rings(offs)
            f = t.dist(G)  # tira os pontos da grade que cairiam dentro da parede
            G = G[(f < -0.3 * min(fine, cell)) | (f > wall + bev + 0.3 * min(fine, cell))]
            for p, l, r in rg:
                e = np.arange(len(p)) + m
                rows.append(p)
                edges.append(np.stack([e, np.roll(e, -1)], 1))
                ids.append(np.c_[np.full(len(p), ti), np.full(len(p), l), np.full(len(p), r)])
                m += len(p)
        P = np.vstack(rows + [G]) if rows else G
        I = np.vstack(ids + [np.full((len(G), 3), -1)]) if ids else np.full((len(G), 3), -1)
        uv, src, T = triangulate(P, np.vstack(edges) if edges else [])
        s.uv, s.faces = uv, (np.zeros((0, 4), int), T)
        I = np.where((src >= 0)[:, None], I[src], -1)
        lost = np.flatnonzero(src < 0)
        if len(lost) and rows:  # vértice criado num cruzamento de anéis: copia o vizinho mais próximo
            R = np.vstack(rows)
            I[lost] = np.vstack(ids)[nearest(uv[lost], R)[1]]
        s.own = np.full(len(uv), -1)
        s.let = np.zeros(len(uv), int)
        s.ring = np.full(len(uv), -1)
        on = I[:, 0] >= 0
        s.own[on], s.let[on], s.ring[on] = I[on].T
        for ti, t in enumerate(s.texts):
            l = t.at(uv)
            q = ~on & (l > 0)
            s.own[q], s.let[q], s.ring[q] = ti, l[q], 4
        s.sd = nearest(uv, np.vstack(rows))[0] if rows else np.full(len(uv), 9.0)
        s.near_text = nearest(uv, np.vstack(rows))[1] if rows else None
        s.all_ids = np.vstack(ids) if ids else None
        s.P, s.N = s.fr.base(*uv.T)
        if s.fr.bvh:  # só as letras viram malha nova; o resto é o objeto original
            if (s.fr.miss & (s.own >= 0)).any():
                raise ValueError(f"superfície {s.id}: {100 * (s.fr.miss & (s.own >= 0)).sum() / max((s.own >= 0).sum(), 1):.0f}% do texto cai fora da malha; mude `center`/`at`, reduza `height` ou aumente `mesh_height`")
            s.faces = (s.faces[0], T[(s.own[T] >= 0).all(1)])
        a = np.pad(np.abs(uv) - (w / 2, h / 2), 0)
        s.edge = -a.max(1)
        rng = np.random.default_rng(d.get("seed", 1))
        s.cell = {}
        for ti, t in enumerate(s.texts):
            x = t.d
            if x.get("order") == "cells" or x.get("cracks"):
                n = x.get("pieces", 90)
                bw, bh = t.box[0] / 2 + 0.3 * x["height"], t.box[1] / 2 + 0.3 * x["height"]
                S = rng.uniform(-1, 1, (n, 2)) * (bw, bh) + t.c
                q = uv + 0.05 * x["height"] * np.stack([fbm(*(uv * 6 / x["height"]).T, 3), fbm(*(uv * 6 / x["height"]).T, 8)], 1)
                f = np.concatenate([np.partition(((c[:, None] - S[None]) ** 2).sum(2), 1, 1)[:, :2] for c in np.array_split(q, len(q) // 20000 + 1)]) ** 0.5
                who = np.concatenate([((c[:, None] - S[None]) ** 2).sum(2).argmin(1) for c in np.array_split(q, len(q) // 20000 + 1)])
                s.cell[ti] = f[:, 1] - f[:, 0], rng.random(n)[who]
        s.debris = [Debris(s, ti, t, mats, rng) for ti, t in enumerate(s.texts) if t.d.get("debris")]

    def relief(s, t):
        k, a = s.d.get("kind", "smooth"), s.spec["relief"]
        u, v = s.uv.T
        if not a:
            return np.zeros(len(u))
        if k == "water":
            w = t * s.plan["meta"]["duration"]
            return a * sum(np.sin((u * math.cos(q) + v * math.sin(q)) * f + w * math.sqrt(9.8 * f) * 0.5 + q * 9) / (1 + i) for i, (q, f) in enumerate(((0.3, 2.1), (1.4, 3.7), (2.3, 5.9), (-0.7, 9.1), (0.9, 14.0)))) * 0.6
        if "r" not in s.fr.memo:
            sd = s.d.get("seed", 1)
            if k == "rock":
                r = 1 - 2 * np.abs(fbm(u * 0.9, v * 1.3, sd, 6)) + 0.5 * fbm(u * 0.3, v * 5, sd + 9, 3)
            elif k == "sand":
                r = 0.5 * np.sin((v + 0.5 * fbm(u * 0.7, v * 0.7, sd)) * 22) * (0.6 + 0.4 * fbm(u, v, sd + 2)) + fbm(u * 0.5, v * 0.5, sd + 4, 3)
            elif k == "wood":
                r = fbm(u * 0.8, v * 14, sd, 4)
            else:
                r = fbm(u * 1.3, v * 1.3, sd, 6 if k in ("concrete", "asphalt") else 3)
            s.fr.memo["r"] = r * a
        return s.fr.memo["r"]

    def progress(s, ti, t, let=None, uv=None, idx=None):
        """Quanto cada letra (ou ponto) já se formou: entrada, permanência, saída, ou distância da câmera."""
        x, T = s.texts[ti].d, s.texts[ti]
        let = s.let[idx] if let is None else let
        ph = T.phase[let]
        o = x.get("order", "letter")
        if o == "together":
            ph = np.zeros_like(ph)
        elif o == "sweep" and uv is not None:
            ph = np.clip((uv[:, 0] - T.c[0]) / T.box[0] + 0.5, 0, 1)
        elif o == "cells" and idx is not None:
            ph = s.cell[ti][1][idx]
        if x.get("reveal"):  # a câmera chega perto e o texto responde
            from blender_core import camera_at
            r = x["reveal"]
            cam = camera_at(s.plan, t)[:3]
            c = np.array([T.uv(np.argwhere(T.label == i + 1).mean(0)[::-1]) for i in range(T.count)])
            C = s.fr.base(*c.T)[0]
            d = np.concatenate([[1e9], np.linalg.norm(C - cam, axis=1)])[let]
            return ol.smooth((r["far"] - d) / (r["far"] - r["near"]))
        g = mo.staged(t, x, ph, 0.5, window=x.get("window", [-1, -0.5]))
        if x.get("out"):
            g = g * (1 - mo.staged(t, x, ph, 0.5, window=x["out"]))
        return g

    def at(s, t):
        base = s.d["material"]
        n = len(s.uv)
        m0 = s.mats[base]
        ch = {c: np.repeat(np.atleast_1d(np.array(m0[c], float))[None], n, 0) for c in CH}
        rel = s.relief(t).copy()
        lift = np.zeros(n)
        for ti, T in enumerate(s.texts):
            x = T.d
            mode, H = x.get("mode", "engraved"), x["height"]
            q = np.flatnonzero(s.own == ti)
            g = s.progress(ti, t, uv=s.uv[q], idx=q)
            depth = x.get("depth", {"engraved": 0.07, "embossed": 0.06, "extruded": 0.35, "inlaid": 0.02, "painted": 0.0}[mode] * H)
            r = s.ring[q]
            bev = min(x.get("bevel", 0.02) * H, 0.6 * abs(depth) + 1e-9)
            k = np.select([r == 0, r == 1, r == 2], [0.0, 0.02, 1 - bev / max(abs(depth), 1e-9)], 1.0)
            sgn = -1 if mode in ("engraved", "inlaid") else 1
            keep = 1 - x.get("finish", {"engraved": 0.5, "embossed": 0.5, "extruded": 0.85, "inlaid": 0.95, "painted": 0}[mode]) * k * np.clip(g, 0, 1)
            lift[q] = sgn * depth * k * g
            if mode == "inlaid":  # metal nivelado com a pedra, separado por um sulco fino
                lift[q] = -depth * np.select([r == 0, r == 1, r == 2], [0, 1.0, 1.0], 0.15) * np.clip(g, 0, 1)
            if mode == "extruded" and s.d.get("kind") == "rock":
                keep = np.maximum(keep, 0.35)
            rel[q] *= keep
            # material: a letra assume a cor dela a partir do pé da parede
            m1 = matter(s.mats, x, base)
            if mode == "painted":
                rough = (rel[q] - rel.mean()) / (rel.std() + 1e-9)
                spot = 0.5 + 0.5 * fbm(*(s.uv[q] * 5 / H).T, 21, 6)
                a = np.clip(g, 0, 1) * (1 - ol.smooth((x.get("wear", 0.25) * 1.3 - spot + 0.08 * rough) / 0.12 + 0.5) * (x.get("wear", 0.25) > 0))
                a = a * (r >= 1)
            else:
                a = np.where(r >= 1, 1.0, 0.0) * ol.clamp01(np.clip(g, 0, 1) * 12)
                if mode in ("extruded", "embossed", "engraved") and x.get("wear"):  # gasto nas arestas: aparece o material de base
                    a = a * (1 - x["wear"] * ((r == 2) | (r == 3)) * (0.5 + 0.5 * fbm(*(s.uv[q] * 9 / H).T, 4)))
            for c in CH:
                ch[c][q] = ch[c][q] * (1 - a[:, None]) + np.atleast_1d(np.array(m1[c], float)) * a[:, None]
            # a superfície reage em volta
            out = np.flatnonzero((s.own < 0) & (s.all_ids[s.near_text, 0] == ti)) if s.near_text is not None else []
            if len(out) and (x.get("heave") or x.get("ripple") or x.get("dust")):
                go = s.progress(ti, t, let=s.all_ids[s.near_text[out], 1])
                sd = s.sd[out]
                if x.get("heave"):  # o chão estufa antes de romper e assenta depois
                    e = x["heave"]
                    lift[out] += e["amount"] * np.exp(-sd / e.get("reach", 0.15 * H)) * np.sin(np.pi * np.clip(go, 0, 1) ** 0.6) * (0.6 + 0.4 * fbm(*(s.uv[out] * 8 / H).T, 6))
                    lift[out] += 0.35 * e["amount"] * np.exp(-sd / (0.4 * e.get("reach", 0.15 * H))) * np.clip(go, 0, 1) * (0.5 + 0.5 * fbm(*(s.uv[out] * 14 / H).T, 7))
                if x.get("ripple"):
                    w = t * s.plan["meta"]["duration"]
                    lift[out] += x["ripple"] * np.sin(sd * 26 / H - w * 7) * np.exp(-sd * 2.2 / H) * np.clip(go, 0, 1) * np.clip(sd / (0.1 * H), 0, 1)
                if x.get("dust"):
                    a = x["dust"] * np.exp(-sd / (0.12 * H)) * np.clip(go, 0, 1) * (0.5 + 0.5 * fbm(*(s.uv[out] * 10 / H).T, 5))
                    ch["color"][out] *= (1 + 0.5 * a)[:, None]
                    ch["roughness"][out] += (0.2 * a)[:, None]
            if x.get("cracks"):  # fissuras correm antes da letra abrir
                c = x["cracks"]
                gap, _ = s.cell[ti]
                w0, w1 = c["window"]
                U = np.abs(s.uv - T.c) / (np.array(T.box) / 2 + 0.25 * H)
                run = ol.smooth((t - w0) / (w1 - w0) * 1.6 - np.linalg.norm(s.uv - T.c, axis=1) / (T.box[0] / 2) * 0.6)
                width = max(c.get("width", 0.02) * H, 1.2 * H / x.get("detail", 60)) * (0.65 + 0.35 * noise(*(s.uv * 9 / H).T, 3))
                f = ol.smooth((width - gap) / (0.7 * width)) * run * (1 - ol.smooth((U.max(1) - 0.75) / 0.25))
                f = f * np.where(s.own == ti, 1 - np.clip(8 * g_all(s, ti, t), 0, 1), 1)
                rel -= f * c.get("depth", 0.03) * H
                ch["color"] *= (1 - 0.75 * f)[:, None]
        V = s.P + s.N * (rel + lift)[:, None]
        if s.fr.bvh:
            V = V + s.N * 0.004  # manta sobre a malha importada
        return dict(V=V, C=ch["color"], A=np.hstack([ch["metallic"], ch["roughness"], ch["coat"]]), G=ch["glow"][:, 0], X=ch["transmission"][:, 0],
                    faces=s.faces, sharp=32, rest=np.c_[s.uv, lift], spec=s.spec, shader="surf_" + s.id, catcher=s.d.get("catcher", False))

    def parts(s, t):
        out = {s.id: s.at(t)}
        if s.fr.bvh:
            n = len(s.fr.V)
            m = s.mats[s.d["material"]]
            f = lambda c: np.repeat(np.atleast_1d(np.array(m[c], float))[None], n, 0)
            out[s.id + "_mesh"] = dict(V=s.fr.V, C=f("color"), A=np.hstack([f("metallic"), f("roughness"), f("coat")]), G=f("glow")[:, 0], X=f("transmission")[:, 0],
                                       faces=(np.zeros((0, 4), int), s.fr.F), sharp=32, rest=s.fr.V, spec=s.spec, shader="surf_" + s.id)
        for d in s.debris:
            out[d.id] = d.at(t)
        return out


def g_all(s, ti, t):
    out = np.zeros(len(s.uv))
    q = np.flatnonzero(s.own == ti)
    out[q] = s.progress(ti, t, uv=s.uv[q], idx=q)
    return out




BOX = np.array([(-1, -1, -1), (1, -1, -1), (1, 1, -1), (-1, 1, -1), (-1, -1, 1), (1, -1, 1), (1, 1, 1), (-1, 1, 1)], float) / 2
BOXF = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])


def rotations(ax, ang):
    ax = ax / (np.linalg.norm(ax, axis=1, keepdims=True) + 1e-9)
    c, s = np.cos(ang)[:, None, None], np.sin(ang)[:, None, None]
    K = np.zeros((len(ax), 3, 3))
    K[:, 0, 1], K[:, 0, 2], K[:, 1, 0], K[:, 1, 2], K[:, 2, 0], K[:, 2, 1] = -ax[:, 2], ax[:, 1], ax[:, 2], -ax[:, 0], -ax[:, 1], ax[:, 0]
    return np.eye(3)[None] + s * K + (1 - c) * (K @ K)


class Debris:
    """Lascas arrancadas da borda da letra: voo balístico, um quique, repouso. Fechado em t; colide só com o plano de queda."""
    def __init__(s, surf, ti, T, mats, rng):
        d = T.d["debris"]
        s.s, s.ti, s.d, s.id = surf, ti, d, f"{surf.id}_debris{ti}"
        n = s.n = d.get("count", 260)
        q = np.flatnonzero((surf.own == ti) & (surf.ring == 0))
        q = q[rng.integers(0, len(q), n)]
        s.p0, s.N, s.let = surf.P[q], surf.N[q], surf.let[q]
        s.delay = rng.random(n) * 0.6 * (T.d["window"][1] - T.d["window"][0]) * (1 - T.d.get("stagger", 0.5))
        H = T.d["height"]
        side = rng.normal(size=(n, 3))
        side -= (side * s.N).sum(1, keepdims=True) * s.N
        s.v0 = (s.N * rng.uniform(0.5, 1.6, (n, 1)) + side * 0.35) * d.get("speed", 1.6)
        s.size = d.get("size", 0.03) * H * rng.lognormal(0, 0.5, n)
        s.shape = BOX[None] * rng.uniform(0.4, 1.2, (n, 1, 3)) + rng.normal(0, 0.13, (n, 8, 3))
        s.ax, s.w = rng.normal(size=(n, 3)), rng.uniform(4, 14, n)
        m = matter(mats, d, surf.d["material"])
        s.ch = {c: np.repeat(np.repeat(np.atleast_1d(np.array(m[c], float))[None], n, 0) * (rng.uniform(0.75, 1.15, (n, 1)) if c == "color" else 1), 8, 0) for c in CH}
        s.floor = d.get("floor", None if surf.fr.N[2] > 0.7 else 0.0)
        s.faces = ((BOXF[None] + np.arange(n)[:, None, None] * 8).reshape(-1, 4), np.zeros((0, 3), int))

    def at(s, t):
        T = s.s.texts[s.ti]
        x, D, g = T.d, s.s.plan["meta"]["duration"], 9.8 * s.d.get("gravity", 0.5)
        w0, w1 = x["window"]
        st = x.get("stagger", 0.5)
        t0 = w0 + T.phase[s.let] * st * (w1 - w0) + s.delay
        tau = np.maximum(0, (t - t0) * D)
        fl = s.p0[:, 2] + 0.3 * s.size if s.floor is None else np.full(s.n, s.floor) + 0.3 * s.size
        h, vz = s.p0[:, 2] - fl, s.v0[:, 2]
        t1 = (vz + np.sqrt(np.maximum(vz ** 2 + 2 * g * np.maximum(h, 0), 0))) / g
        vb = 0.32 * np.abs(vz - g * t1)
        t2 = 2 * vb / g
        a, b = np.minimum(tau, t1), np.clip(tau - t1, 0, t2)
        P = s.p0 + s.v0 * (a + 0.45 * b)[:, None]
        P[:, 2] = np.where(tau < t1, s.p0[:, 2] + vz * a - g * a * a / 2, fl + vb * b - g * b * b / 2)
        R = rotations(s.ax, s.w * (a + 0.4 * b))
        k = np.clip(tau * 12, 0, 1) * s.size
        V = (np.einsum("nij,nkj->nki", R, s.shape) * k[:, None, None] + P[:, None]).reshape(-1, 3)
        return dict(V=V, C=s.ch["color"], A=np.hstack([s.ch["metallic"], s.ch["roughness"], s.ch["coat"]]), G=s.ch["glow"][:, 0], X=s.ch["transmission"][:, 0],
                    faces=s.faces, sharp=25)


class Blocks:
    """Texto construído com peças do lugar. Cada estágio diz a altura e o material de quem está dentro e fora da palavra."""
    def __init__(s, d, mats, font):
        s.d, s.id, s.fr, s.mats = d, d["id"], Frame(d), mats
        rng = np.random.default_rng(d.get("seed", 2))
        w, h = d["size"]
        s.blade = d.get("element") == "blade"
        if s.blade:
            n = d.get("count", 30000)
            s.uv = rng.uniform(-0.5, 0.5, (n, 2)) * (w, h)
            s.sz = np.repeat([[d.get("width", 0.012), 0]], n, 0) * rng.uniform(0.6, 1.3, (n, 1))
        else:
            cw, chh = d["cell"]
            rows = round(h / chh)
            uv = []
            for j in range(rows):
                off = cw / 2 if d.get("bond") and j % 2 else 0
                x = np.arange(-w / 2 + cw / 2 - off, w / 2 + cw / 2 - 1e-6, cw)
                uv.append(np.stack([x, np.full(len(x), -h / 2 + (j + 0.5) * chh)], 1))
            s.uv = np.vstack(uv)
            s.sz = np.repeat([[cw - d.get("gap", 0.06 * chh), chh - d.get("gap", 0.06 * chh)]], len(s.uv), 0)
            if d.get("vary"):  # prédios de plantas diferentes
                s.sz = s.sz * rng.uniform(1 - d["vary"], 1, (len(s.uv), 2))
        n = s.n = len(s.uv)
        s.P, s.N = s.fr.base(*s.uv.T)
        s.st = []
        s.texts = []
        for q in d["stages"]:
            if q.get("text") or q.get("shape"):
                T = Text(q, font)
                s.texts.append(T)
                if s.blade:
                    ins = (T.at(s.uv) > 0).astype(float)
                else:
                    o = (np.stack(np.meshgrid(np.arange(5), np.arange(5)), -1).reshape(-1, 2) + 0.5) / 5 - 0.5
                    ins = np.mean([T.at(s.uv + o_ * d["cell"]) > 0 for o_ in o], 0)
                    ins = ins if q.get("soft") else (ins > 0.5).astype(float)
            else:
                ins = np.zeros(n)
            r = rng.random(n)

            def dep(v):
                v = v["depth"]
                return v[0] + (v[1] - v[0]) * r ** 1.6 if isinstance(v, list) else np.full(n, float(v))
            out = q["outside"]
            inn = q.get("inside", out)
            jit = rng.uniform(1 - d.get("shade", 0.18), 1 + d.get("shade", 0.18), (n, 1))
            mm = {}
            for c in CH:
                a, b = (np.atleast_1d(np.array(mats[z["material"]][c], float)) for z in (out, inn))
                mm[c] = a * (1 - ins[:, None]) + b * ins[:, None]
            mm["color"] = mm["color"] * jit
            s.st.append((dep(out) * (1 - ins) + dep(inn) * ins, mm))
        x = s.uv[:, 0] / w + 0.5
        s.order = {"right": x, "left": 1 - x, "up": s.uv[:, 1] / h + 0.5, "down": 0.5 - s.uv[:, 1] / h, "random": rng.random(n),
                   "center": np.linalg.norm(s.uv / (w / 2, h / 2), axis=1) / 1.42}
        s.rnd = rng.normal(size=(n, 3)), rng.normal(size=(n, 3)), rng.random(n)
        k = 5 if s.blade else 8
        ids = np.arange(n)[:, None, None] * k
        if s.blade:
            s.faces = ((np.array([[0, 1, 3, 2]])[None] + ids).reshape(-1, 4), (np.array([[2, 3, 4]])[None] + ids).reshape(-1, 3))
        else:
            s.faces = ((BOXF[None] + ids).reshape(-1, 4), np.zeros((0, 3), int))

    def at(s, t):
        d = s.d
        dep, mm = s.st[0]
        k = np.zeros(s.n)
        for mv, (d1, m1) in zip(d.get("moves", []), s.st[1:]):
            k = np.clip(mo.staged(t, mv, 0.85 * s.order[mv.get("front", "right")] + 0.15 * s.rnd[2], 0.6), 0, 1.3)
            dep = dep * (1 - k) + d1 * k
            mm = {c: mm[c] * (1 - np.clip(k, 0, 1))[:, None] + m1[c] * np.clip(k, 0, 1)[:, None] for c in CH}
        U, W = s.fr.U, s.fr.W
        if s.blade:
            lean = 0.25 * s.rnd[0][:, :2] + 0.22 * np.stack([np.sin(t * 1.8 * mo.DUR[0] + s.uv[:, 0] * 1.7 + s.uv[:, 1]), 0 * dep], 1)
            wv = np.cos(s.rnd[1][:, :1] * 3) * U + np.sin(s.rnd[1][:, :1] * 3) * W
            hh = dep * (0.7 + 0.6 * s.rnd[2])
            pt = lambda f: s.P + s.N * (hh * f)[:, None] + (lean[:, :1] * U + lean[:, 1:] * W) * (hh * f * f)[:, None]
            a, b = pt(0), pt(0.55)
            x = wv * s.sz[:, :1]
            V = np.stack([a - x, a + x, b - 0.7 * x, b + 0.7 * x, pt(1)], 1).reshape(-1, 3)
            m = 5
        else:
            o = d.get("back", 0.0)  # quanto a peça continua para trás da superfície
            L = np.stack([np.repeat(s.sz[:, :1], 8, 1) * BOX[:, 0], np.repeat(s.sz[:, 1:], 8, 1) * BOX[:, 1],
                          (dep + o)[:, None] * (BOX[:, 2] + 0.5) - o], 2)
            P = s.P
            asm = d.get("assemble")
            if asm:  # peças chegam voando e encaixam
                q = 1 - np.clip(mo.staged(t, asm, 0.8 * s.order[asm.get("front", "up")] + 0.2 * s.rnd[2], 0.7), 0, 1)
                P = P + (s.rnd[0] * asm.get("scatter", 1.5) + s.N * asm.get("from", 2.0)) * (q ** 1.5)[:, None]
                L = np.einsum("nij,nkj->nki", rotations(s.rnd[1], q * asm.get("spin", 3)), L)
                L = L * (1 - ol.smooth((q - 0.9) / 0.1))[:, None, None]
            V = (P[:, None] + L[..., :1] * U + L[..., 1:2] * W + L[..., 2:] * s.N[:, None]).reshape(-1, 3)
            m = 8
        r = {c: np.repeat(v, m, 0) for c, v in mm.items()}
        if s.blade:
            r["color"] = r["color"] * np.tile([0.35, 0.35, 0.8, 0.8, 1.2], s.n)[:, None]
        sp = {} if s.blade else dict(rest=np.repeat(np.c_[s.uv, s.rnd[2] * 7], 8, 0) + np.tile(BOX * [*d["cell"], 1], (s.n, 1)), spec=spec_of(d), shader="surf_" + s.id)
        return dict(V=V, C=r["color"], A=np.hstack([r["metallic"], r["roughness"], r["coat"]]), G=r["glow"][:, 0], X=r["transmission"][:, 0], faces=s.faces,
                    sharp=None if s.blade else 25, **sp)

    def parts(s, t):
        return {s.id: s.at(t)}


class Letters:
    """Letras com volume soltas no espaço, uma a uma: chegam, giram, flutuam, são levadas pelo vento."""
    def __init__(s, d, mats, font):
        s.d, s.id, s.fr = d, d["id"], Frame(d)
        T = s.T = Text(d, font)
        s.texts = [T]
        H, dp = d["height"], d.get("depth", 0.2 * d["height"])
        bev = min(d.get("bevel", 0.02) * H, 0.4 * dp)
        rg = T.rings([0, bev])
        rows, edges, I, m = [], [], [], 0
        for p, l, r in rg:
            e = np.arange(len(p)) + m
            rows.append(p)
            edges.append(np.stack([e, np.roll(e, -1)], 1))
            I.append(np.c_[np.full(len(p), l), np.full(len(p), r)])
            m += len(p)
        fine = H / 24
        q = np.stack(np.meshgrid(np.arange(-T.box[0] / 2, T.box[0] / 2, fine), np.arange(-H / 2, H / 2, fine)), -1).reshape(-1, 2) + T.c
        q = q[T.at(q) > 0]
        R = np.vstack(rows)
        q = q[nearest(q, R)[0] > bev + 0.3 * fine]
        I = np.vstack(I + [np.c_[T.at(q), np.ones(len(q), int)]])
        uv, src, F = triangulate(np.vstack([R, q]), np.vstack(edges))
        lost = src < 0
        J = I[src]
        if lost.any():
            J[lost] = I[nearest(uv[lost], R)[1]]
        F = F[T.at(uv[F].mean(1)) > 0]
        n = len(uv)
        rim = J[:, 1] == 0
        z = np.where(rim, dp / 2 - bev, dp / 2)
        s.L = np.vstack([np.c_[uv, z], np.c_[uv, -z]])
        s.let = np.tile(J[:, 0], 2)
        e = np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]])
        key = {tuple(x) for x in e.tolist()}
        b = np.array([x for x in e.tolist() if (x[1], x[0]) not in key])
        s.faces = (np.stack([b[:, 0], b[:, 0] + n, b[:, 1] + n, b[:, 1]], 1), np.vstack([F, F[:, ::-1] + n]))
        s.C0 = np.zeros((T.count + 1, 3))
        for i in range(1, T.count + 1):
            v = s.L[s.let == i]
            s.C0[i] = (v.min(0) + v.max(0)) / 2
        m = mats[d["material"]]
        s.ch = {c: np.repeat(np.atleast_1d(np.array(m[c], float))[None], 2 * n, 0) for c in CH}
        s.g = np.array([s.fr.U[2], s.fr.W[2], s.fr.N[2]])  # vertical do mundo nos eixos da letra
        s.sim = None
        if d.get("physics"):
            import rigid
            P, N = s.fr.base(s.L[:, 0], s.L[:, 1])
            w, bodies = P + N * s.L[:, 2:], []
            for i in range(1, T.count + 1):
                v = np.flatnonzero(s.let == i)
                r = np.full(2 * n, -1)
                r[v] = np.arange(len(v))
                bodies.append((w[v], [q.tolist() for f in s.faces for q in r[f[(s.let[f] == i).all(1)]]]))
            q = d["physics"]
            s.sim = rigid.simulate(bodies, (q["window"][1] - q["window"][0]) * mo.DUR[0], q.get("feel") or d.get("feel") or m.get("feel") or "metal",
                                   **{k: q[k] for k in ("floor", "gravity", "kick", "spin", "delay", "walls", "seed") if k in q})

    def at(s, t):
        d, T = s.d, s.T
        n = T.count + 1
        off, ang, sc, push = np.zeros((n, 3)), np.zeros((n, 3)), np.ones(n), np.zeros_like(s.L)
        for mv in d.get("moves", []):  # leva de `from` até o lugar, ou do lugar até `to`
            go = lambda q, m: (1 - mo.staged(q, m, T.phase, 0.5)) if "from" in m else mo.staged(q, m, T.phase, 0.5)
            z, m, fall = mv.get("from") or mv["to"], mv, mv.get("ease") == "drop"
            if fall:  # só a altura cai e quica; o resto acompanha sem quicar
                m = {**mv, "ease": "quint", "stagger": mv.get("stagger", mo.FEEL.get(mv.get("feel"), {}).get("stagger", 0.5))}
            w, o = go(t, m), np.array(z.get("offset", [0, 0, 0]), float)
            up = (o @ s.g) * s.g if fall else 0 * o
            h = up * go(t, mv)[:, None]
            off += (o - up) * w[:, None] + h
            if mo.FEEL.get(mv.get("feel"), {}).get("stretch"):
                e = 0.25 / 24 / mo.DUR[0]
                vel = ((o - up) * (go(t + e, m) - go(t - e, m))[:, None] + up * (go(t + e, mv) - go(t - e, mv))[:, None]) / (0.5 / 24)
                for i in range(1, n):
                    sp = np.linalg.norm(vel[i])
                    if sp > 1e-3:
                        a, b = mo.stretch(sp, mv["feel"], d["height"])
                        if fall:  # perto do chão o alongamento vira achatamento
                            c = math.exp(-np.linalg.norm(h[i]) / (0.15 * d["height"]))
                            a = a * (1 - c) + c / a
                            b = 1 / math.sqrt(a)
                        ax = vel[i] / sp
                        q = s.let == i
                        g = (s.L[q] - s.C0[i]) @ ax
                        base = g.min() if fall and vel[i] @ s.g > 0 else g.max() if fall else 0.0  # apoio não atravessa o chão
                        push[q] += (b - 1) * (s.L[q] - s.C0[i]) + ((a - b) * g + (1 - a) * base)[:, None] * ax
            ang += np.radians(z.get("rotate", [0, 0, 0])) * w[:, None]
            sc *= 1 + (z.get("scale", 1) - 1) * w
        if d.get("sway"):
            w = 2 * math.pi * d.get("rate", 0.2) * t * mo.DUR[0] + np.arange(n) * 1.7
            off[:, 1] += d["sway"] * np.sin(w)
            ang[:, 1] += d["sway"] * 1.2 * np.sin(w * 0.8 + 1)
        L = (s.L - s.C0[s.let] + push) * sc[s.let][:, None]
        for ax in range(3):
            a = ang[s.let, ax]
            i, j = [(1, 2), (2, 0), (0, 1)][ax]
            L[:, i], L[:, j] = L[:, i] * np.cos(a) - L[:, j] * np.sin(a), L[:, i] * np.sin(a) + L[:, j] * np.cos(a)
        L = L + s.C0[s.let] + off[s.let]
        P, N = s.fr.base(L[:, 0], L[:, 1])
        W = P + N * L[:, 2:]
        if s.sim and t > d["physics"]["window"][0]:
            import rigid
            q, (C, X, Q) = d["physics"], s.sim
            a, b = q["window"]
            sec = (min(t, b) - a) * mo.DUR[0]
            if q.get("reverse"):  # fita ao contrário: destroços se montam e terminam na letra exata
                sec = (b - a) * mo.DUR[0] - sec
            x, r = rigid.at(X, Q, sec)
            if q.get("return"):  # cada letra se levanta e volta para o lugar
                k = mo.staged(t, {"stagger": 0.4, **q}, T.phase[1:], 0.4, window=q["return"])[:, None]
                x = x * (1 - k) + C * k + np.array([0, 0, 1]) * (q.get("lift", 0.3) * d["height"] * 4 * k * (1 - k))
                r = r * np.where(r[:, :1] < 0, -1, 1) * (1 - k) + np.array([1, 0, 0, 0]) * k
                r = r / np.linalg.norm(r, axis=1, keepdims=True)
            i = s.let - 1
            W = x[i] + rigid.turn(r[i], W - C[i])
        return dict(V=W, C=s.ch["color"], A=np.hstack([s.ch["metallic"], s.ch["roughness"], s.ch["coat"]]), G=s.ch["glow"][:, 0], X=s.ch["transmission"][:, 0],
                    faces=s.faces, sharp=30, rest=s.L, spec=spec_of(d), shader="surf_" + s.id)

    def parts(s, t):
        return {s.id: s.at(t)}


# ---------- lado Blender ----------
def make_shader(bpy, name, spec):
    """Principled por atributos + detalhe fino preso ao material (coordenada de repouso: a textura não escorrega)."""
    m = bpy.data.materials["omni"].copy()
    m.name = name
    nt = m.node_tree
    lk = nt.links.new
    b = nt.nodes["Principled BSDF"]
    rest = nt.nodes.new("ShaderNodeAttribute")
    rest.attribute_name = "Rest"
    col = next(n for n in nt.nodes if n.type == "ATTRIBUTE" and n.attribute_name == "Col").outputs["Color"]
    if spec.get("texture"):
        im = nt.nodes.new("ShaderNodeTexImage")
        im.image = bpy.data.images.load(spec["texture"])
        mp = nt.nodes.new("ShaderNodeMapping")
        k = 1 / spec.get("scale", 4)  # aqui `scale` = largura da foto em unidades
        mp.inputs["Scale"].default_value = (k, k * im.image.size[0] / im.image.size[1], k)
        lk(rest.outputs["Vector"], mp.inputs["Vector"])
        lk(mp.outputs[0], im.inputs[0])
        mx = nt.nodes.new("ShaderNodeMix")
        mx.data_type, mx.blend_type = "RGBA", "MULTIPLY"
        mx.inputs["Factor"].default_value = 1
        lk(im.outputs[0], mx.inputs[6])
        lk(col, mx.inputs[7])
        lk(mx.outputs[2], b.inputs["Base Color"])
        h = im.outputs[0]
    elif spec["bump"] or spec["contrast"]:
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (spec["stretch"][0], spec["stretch"][1], 1)
        lk(rest.outputs["Vector"], mp.inputs["Vector"])
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value, nz.inputs["Detail"].default_value, nz.inputs["Roughness"].default_value = spec["scale"], 9, 0.62
        lk(mp.outputs[0], nz.inputs["Vector"])
        h = nz.outputs[0]
        r = nt.nodes.new("ShaderNodeMapRange")
        c = spec["contrast"]
        r.inputs[1].default_value, r.inputs[2].default_value, r.inputs[3].default_value, r.inputs[4].default_value = 0.3, 0.7, 1 - c * 0.7, 1 + c * 0.45
        lk(h, r.inputs[0])
        sc = nt.nodes.new("ShaderNodeVectorMath")
        sc.operation = "SCALE"
        lk(col, sc.inputs[0])
        lk(r.outputs[0], sc.inputs["Scale"])
        lk(sc.outputs[0], b.inputs["Base Color"])
    else:
        return m
    if spec["bump"]:
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = spec["bump"]
        bp.inputs["Distance"].default_value = spec.get("bump_distance", 0.02)
        lk(h, bp.inputs["Height"])
        lk(bp.outputs[0], b.inputs["Normal"])
    return m


def projectors(bpy, plan, sc):
    """Refletor com máscara (gobo): a luz carrega o texto; sombra, distorção e queda são físicas."""
    from mathutils import Vector
    import os, tempfile
    from PIL import Image
    out = []
    for i, d in enumerate(plan.get("projections", [])):
        T = Text({**d, "height": 1}, plan.get("font"))
        ys, xs = np.nonzero(T.mask)
        m = T.mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
        p = max(m.shape) // 10
        m = np.pad(m, ((p + (max(m.shape) - m.shape[0]) // 2,) * 2, (p + (max(m.shape) - m.shape[1]) // 2,) * 2))
        path = os.path.join(tempfile.mkdtemp(), f"gobo{i}.png")
        Image.fromarray(np.uint8(m[:, ::-1] * 255)).save(path)
        a, b = Vector(d["from"]), Vector(d["to"])
        side = d["width"] * m.shape[1] / (np.ptp(xs) + 1) / (b - a).length  # largura do feixe por unidade de distância
        l = bpy.data.lights.new(f"gobo{i}", "SPOT")
        l.energy, l.color, l.shadow_soft_size, l.spot_blend = d["power"], d.get("color", [1, 1, 1]), d.get("softness", 0.004), 0
        l.spot_size = min(3.0, 2 * math.atan(side * 0.75))
        l.use_nodes = True
        nt = l.node_tree
        lk = nt.links.new
        tc, sp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ")
        lk(tc.outputs["Normal"], sp.inputs[0])
        cb = nt.nodes.new("ShaderNodeCombineXYZ")
        for ax in (0, 1):
            q = nt.nodes.new("ShaderNodeMath")
            q.operation = "DIVIDE"
            lk(sp.outputs[ax], q.inputs[0])
            lk(sp.outputs[2], q.inputs[1])
            e = nt.nodes.new("ShaderNodeMath")
            e.operation = "MULTIPLY_ADD"
            e.inputs[1].default_value = (-1 if ax else 1) * m.shape[1] / m.shape[ax ^ 1] / side if ax == 0 else -m.shape[1] / m.shape[0] / side
            e.inputs[2].default_value = 0.5
            lk(q.outputs[0], e.inputs[0])
            lk(e.outputs[0], cb.inputs[ax])
        im = nt.nodes.new("ShaderNodeTexImage")
        im.image, im.extension = bpy.data.images.load(path), "CLIP"
        lk(cb.outputs[0], im.inputs[0])
        lk(im.outputs[0], nt.nodes["Emission"].inputs["Color"])
        o = bpy.data.objects.new(l.name, l)
        o.location, o.rotation_euler = a, (b - a).to_track_quat("-Z", "Y").to_euler()
        sc.collection.objects.link(o)
        out.append((l, d))

    def update(t):
        for l, d in out:
            w = d.get("window", [-1, -0.5])
            k = float(ol.smooth((t - w[0]) / (w[1] - w[0])))
            if d.get("out"):
                k *= 1 - float(ol.smooth((t - d["out"][0]) / (d["out"][1] - d["out"][0])))
            l.energy = d["power"] * k
    return update


# ---------- auditoria de integração ----------
def audit(items, plan):
    """Mede, no instante de leitura, o que separa texto integrado de adesivo: tamanho, ângulo, quadro, oclusão, profundidade."""
    from blender_core import camera_at
    w, h = plan["meta"]["resolution"]
    rep = []
    for s in items:
        fr = s.fr
        if isinstance(s, Surface):
            for i, A in enumerate(s.texts):
                for B in s.texts[i + 1:]:
                    if (np.abs(A.c - B.c) < (np.array(A.box) + B.box) / 2).all() and not A.rot and not B.rot:
                        rep.append({"em": s.id, "avisos": [f"'{A.d.get('text')}' e '{B.d.get('text')}' se sobrepõem na superfície: a malha sai errada; afaste os centros"]})
        for T in s.texts:
            x = T.d
            hold = x.get("read_at", s.d.get("read_at"))
            if hold is None:
                hold = (x["window"][1] + x.get("out", [1])[0]) / 2 if "window" in x and x.get("out") else 1.0
            c = camera_at(plan, hold)
            q = np.stack(np.meshgrid(np.linspace(-0.5, 0.5, 9), np.linspace(-0.5, 0.5, 5)), -1).reshape(-1, 2) * T.box + T.c
            P, N = fr.base(*q.T)
            f = c[3:6] - c[:3]
            f = f / np.linalg.norm(f)
            r = np.cross(f, [0, 0, 1.0]) if abs(f[2]) < 0.999 else np.array([1.0, 0, 0])
            r /= np.linalg.norm(r)
            u = np.cross(r, f)
            a = math.radians(c[7])
            r, u = r * math.cos(a) + u * math.sin(a), u * math.cos(a) - r * math.sin(a)
            v = P - c[:3]
            z = v @ f
            k = c[6] / 36 * max(w, h)
            X, Y = w / 2 + (v @ r) / np.maximum(z, 1e-3) * k, h / 2 - (v @ u) / np.maximum(z, 1e-3) * k
            ins = (z > 0.01) & (X > 0) & (X < w) & (Y > 0) & (Y < h)
            G = np.stack([X, Y], 1).reshape(5, 9, 2)
            hpx = np.linalg.norm(G[-1] - G[0], axis=1)
            wpx = np.linalg.norm(G[:, -1] - G[:, 0], axis=1).mean()
            face = np.abs((v / np.linalg.norm(v, axis=1, keepdims=True) * N).sum(1)).min()
            asp = (wpx / hpx.mean()) / (T.box[0] / T.box[1])
            e = {"texto": x.get("text") or x.get("shape"), "em": s.id, "modo": x.get("mode", type(s).__name__), "leitura_t": round(float(hold), 2), "dentro_do_quadro_%": round(100 * float(ins.mean())),
                 "altura_px": [round(float(hpx.min())), round(float(hpx.max()))], "angulo_rasante_graus": round(math.degrees(math.asin(min(1, float(face)))), 1),
                 "compressao": round(float(asp), 2)}
            warn = []
            if ins.mean() < 0.98:
                warn.append("parte do texto fora do quadro no instante de leitura")
            if hpx.min() < h * 0.035:
                warn.append(f"letra com {hpx.min():.0f}px: pequena demais para vídeo")
            if face < 0.2:
                warn.append("câmera quase paralela à superfície: ilegível")
            if asp > 2.2 or asp < 0.45:
                warn.append("perspectiva deforma muito a proporção: alongue a letra na direção da câmera ou mude o ângulo")
            if isinstance(s, Blocks) and not s.blade:
                st = 2 * np.median([t["half"].mean() for t in ol.strands(T.mask)]) * T.k / max(s.d["cell"])
                e["pecas_por_haste"] = round(float(st), 1)
                if st < 1.4:
                    warn.append("haste com menos de 1,4 peça: aumente a palavra ou diminua a peça")
            if warn:
                e["avisos"] = warn
            rep.append(e)
    return rep
