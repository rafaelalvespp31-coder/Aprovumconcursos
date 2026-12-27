"""Definição do mundo "hilltop-courtyard": pátio rural de pedra no alto de uma colina.

Uma só fonte para os dois produtos. arch(level) -> Geo; instances() -> peças repetidas; terrain -> relevo.
Mapa (Blender, Z para cima): portão ao sul (y=-14), pátio 30x28 m, torre a noroeste, casa a leste.
"""
import math, os, sys
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.environ.get("A3D_SCRIPTS", os.path.expanduser("~/.claude/skills/advanced-3d-studio/scripts")))
import worldlib as W
from worldlib import smoothstep as ss

SIZE, SECTOR = 192.0, 32.0                      # área explorável e lado do setor (6x6)
NZ = W.Noise3(3)
SUN_AZ, SUN_EL = -48.0, 27.0                    # fim de tarde; az 0 = sul (-Y), negativo = oeste
a_, e_ = math.radians(SUN_AZ), math.radians(SUN_EL)
SUN_DIR = np.array([math.sin(a_) * math.cos(e_), -math.cos(a_) * math.cos(e_), math.sin(e_)])   # aponta PARA o sol

# ------------------------------------------------------------------ relevo
PATH = np.array([(0, -13), (0.4, -20), (3, -29), (9, -38), (12, -48), (6, -60), (-4, -72), (-6, -86), (0, -100)], float)
_t = np.linspace(0, 1, len(PATH)); from scipy.interpolate import CubicSpline
PATHD = CubicSpline(_t, PATH)(np.linspace(0, 1, 260)); from scipy.spatial import cKDTree; _pk = cKDTree(PATHD)

def height(x, y):
    x, y = np.asarray(x, float), np.asarray(y, float); p = np.stack([x, y, np.zeros_like(x)], -1)
    r = np.maximum(np.maximum(np.abs(x) / 1.05, np.abs(y)) - 17, 0) * .6 + np.maximum(np.hypot(x, y) - 21, 0) * .4
    hill = -25 * ss(0, 105, r) + 44 * ss(170, 1100, np.hypot(x, y)) * (.5 + .5 * NZ(p + 50, 420, 2)) + 14 * ss(120, 500, np.hypot(x, y)) * NZ(p, 180, 3)
    k = ss(1, 26, r); rough = k * (2.3 * NZ(p + 7, 34, 3) + .55 * NZ(p + 3, 8, 2)); crag = k * 3.0 * ss(.55, 1.3, NZ(p + 90, 27, 2)) * (1 + .4 * NZ(p + 4, 5, 3)); micro = .035 * NZ(p, 1.6, 3)
    d, i = _pk.query(np.stack([x, y], -1).reshape(-1, 2)); d = d.reshape(x.shape); m = 1 - ss(1.6, 5.5, d)
    base = hill + rough + crag; on = hill + .35 * k * NZ(p + 7, 40, 1) * 2.3 - .10
    return base * (1 - m) + on * m + micro * (.35 + .65 * (1 - m))

def splat(x, y, z, nz):
    """pesos (grama, terra, rocha)"""
    p = np.stack([x, y, np.zeros_like(x)], -1); d = _pk.query(np.stack([x, y], -1))[0]; n = NZ(p, 3.2, 3)
    path = 1 - ss(1.0, 2.5, d + .5 * n); inside = (np.abs(x) < 14.6) & (np.abs(y) < 13.6); yard = inside * ss(-1.15, .35, n + .5 - 1.3 * ss(8.5, 13.5, np.maximum(np.abs(x), np.abs(y))))
    rock = ss(.86, .72, nz + .05 * n) * ss(500, 90, np.hypot(x, y)); bare = .7 * ss(.5, 1.9, NZ(p + 31, 7, 4) + .35 * n) * ss(400, 90, np.hypot(x, y)); dirt = np.clip(np.maximum(path, yard) + bare, 0, 1) * (1 - rock); w = np.stack([np.clip(1 - dirt - rock, 0, 1), dirt, rock], -1); return (w / w.sum(-1, keepdims=True)).astype(np.float32)

def terrain_patch(x0, y0, size, n, skirt=.6):
    g = np.linspace(0, size, n + 1); X, Y = np.meshgrid(x0 + g, y0 + g); X, Y = X.ravel(), Y.ravel(); Z = height(X, Y); e = .25
    N = np.stack([height(X - e, Y) - height(X + e, Y), height(X, Y - e) - height(X, Y + e), np.full(X.shape, 2 * e)], -1); N /= np.linalg.norm(N, axis=1, keepdims=True); S = splat(X, Y, Z, N[:, 2]); P = np.stack([X, Y, Z], -1); F = W.grid_faces(n, n)
    if skirt:                                                                                # saia: fecha frestas entre LODs vizinhos
        k = n + 1; idx = np.arange(k * k).reshape(k, k); o = len(P)
        for line, rev in ((idx[0], 1), (idx[-1], 0), (idx[:, 0], 0), (idx[:, -1], 1)):
            q = P[line].copy(); q[:, 2] -= skirt; a, b, c, d = line[:-1], line[1:], np.arange(k - 1) + o, np.arange(1, k) + o; f = np.r_[np.c_[a, b, d], np.c_[a, d, c]]; F = np.r_[F, f if not rev else f[:, ::-1]]; P = np.r_[P, q]; N = np.r_[N, N[line]]; S = np.r_[S, S[line]]; o += k
    return {"pos": P.astype(np.float32), "nor": N.astype(np.float32), "uv": P[:, :2].astype(np.float32), "tint": S, "idx": F}

def far_ring(nr=70, na=160):
    r = np.geomspace(SIZE / 2 * .985, 1700, nr); A, R = np.meshgrid(np.linspace(0, 2 * np.pi, na + 1), r); sq = 1 / np.maximum(np.abs(np.cos(A)), np.abs(np.sin(A))); k = np.linspace(1, 0, nr)[:, None] ** 3; R = R * (sq * k + 1 - k)
    X, Y = (R * np.cos(A)).ravel(), (R * np.sin(A)).ravel(); Z = height(X, Y) - .05; P = np.stack([X, Y, Z], -1).astype(np.float32); F = W.grid_faces(na, nr - 1)[:, ::-1]; n = W.vnormals(P, F); 
    if n[:, 2].mean() < 0: F = F[:, ::-1]; n = -n
    w = splat(X, Y, Z, n[:, 2]); f = ss(-.2, .7, NZ(np.stack([X, Y, 0 * X], -1) + 77, 70, 3)); w[:, 0] += 0; return {"pos": P, "nor": n, "uv": P[:, :2], "tint": w.astype(np.float32), "idx": F, "forest": f}

# ------------------------------------------------------------------ alvenaria com vãos
def free_fn(L, holes, top=None):
    """holes: (u0,u1,v0,v1,arch) arch = raio do arco a partir de v1."""
    def fr(v0, v1):
        vm = (v0 + v1) / 2; a, b = (0, L) if top is None else top(v0, v1)
        iv = [(a, b)]
        for h0, h1, y0, y1, arc in holes:
            c, hw = (h0 + h1) / 2, (h1 - h0) / 2
            if v1 <= y0 + .02: continue
            if vm < y1: g = hw
            elif arc and vm < y1 + arc + .32: g = math.sqrt(max((hw + .32) ** 2 - max(v0 - y1, 0) ** 2, 0))
            elif not arc and vm < y1 + .26: g = hw + .18
            else: continue
            if vm < y1: g += .22 if not arc else .30
            iv = [(p, q) for (s, e) in iv for p, q in ((s, min(e, c - g)), (max(s, c + g), e)) if q - p > .06]
        return iv
    return fr

def wall(g, org, along, L, H, level, seed, holes=(), top=None, thick=.55, inner=True, depth_open=.55, mortar_n=1.2):
    """Parede completa: núcleo de argamassa, pedras, ombreiras, verga ou arco com aduelas."""
    f = W.frame(org, along)
    for side in range(2 if inner else 1):
        rng = np.random.default_rng(seed * 10 + side); hs = holes
        if side: a = np.asarray(along, float); w = np.cross(a, [0, 0, 1.]); fm = W.frame(np.asarray(org, float) + a * L - w * thick, -a); hs = [(L - h[1], L - h[0], *h[2:]) for h in holes]; tp = (lambda v0, v1: (L - top(v0, v1)[1], L - top(v0, v1)[0])) if top else None
        else: fm, tp = f, top
        W.stones(g, "stone", W.courses(rng, H, free_fn(L, hs, tp)), fm, level, NZ, rng)
        # argamassa: fiadas de painel que respeitam os vãos
        fr = free_fn(L, [(h[0] - .0, h[1] + .0, h[2], h[3], h[4]) for h in hs], tp); st = .25 if (top or any(h[4] for h in hs)) else .5
        vv = sorted(set(np.round(np.r_[np.arange(0, H, st), H, [min(q, H) for h in hs for q in (h[2], h[3])]], 3)))
        for v0, v1 in zip(vv[:-1], vv[1:]):
            iv = [tp(v0, v1) if tp else (0, L)]
            for h0, h1, y0, y1, arc in hs:
                c, hw = (h0 + h1) / 2, (h1 - h0) / 2; vm = (v0 + v1) / 2; gg = hw if y0 < vm < y1 else (math.sqrt(max(hw ** 2 - (v0 - y1) ** 2, 0)) if arc and y1 <= vm < y1 + arc else 0)
                if gg: iv = [(p, q) for (s, e) in iv for p, q in ((s, min(e, c - gg)), (max(s, c + gg), e)) if q - p > .01]
            for s, e in iv: W.slab(g, "mortar", fm, s, e, v0, v1, -.004, 1.0, mortar_n if level != 2 else .4)
        for hi, (h0, h1, y0, y1, arc) in enumerate(hs):
            rr = np.random.default_rng(seed * 100 + hi + side * 50); v, rc = y0, []
            while v < y1 - .05:
                hh = min(rr.uniform(.26, .42), y1 - v); hh = y1 - v if y1 - v - hh < .16 else hh
                for s0 in (h0 - (.30 if arc else .22) + .004, h1 + .004): ww = (.30 if arc else .22) - .010; rc.append((s0, s0 + ww, v + .006, v + hh - .006))
                v += hh
            if not arc: rc.append((h0 - .18, h1 + .18, y1 + .006, y1 + .254)); 
            if not arc and y0 > .3: rc.append((h0 - .12, h1 + .12, y0 - .13, y0 - .006))
            W.stones(g, "stone", np.array(rc, np.float32), fm, level, NZ, rr, proud=(.040, .052), tint=.09, rough=.55)
            if arc:
                c, hw = (h0 + h1) / 2, (h1 - h0) / 2; k = max(9, int(math.pi * hw / .27) | 1); an = np.linspace(0, math.pi, k + 1); rc = np.array([(p * (hw + .16) + .006, q * (hw + .16) - .006, .0, .32) for p, q in zip(an[:-1], an[1:])], np.float32)
                fa = lambda u, v, w, c=c, hw=hw, y1=y1, fm=fm: fm(c - np.cos(u / (hw + .16)) * (hw + v), y1 + np.sin(u / (hw + .16)) * (hw + v), w); W.stones(g, "stone", rc, fa, level, NZ, rr, proud=(.048, .066), tint=.10, rough=.6)
    # intradós: ombreiras e abóbada com pedras
    a = np.asarray(along, float); nrm = np.cross(a, [0, 0, 1.]); o = np.asarray(org, float)
    for hi, (h0, h1, y0, y1, arc) in enumerate(holes):
        rr = np.random.default_rng(seed * 100 + 77 + hi); D = thick
        for u, al, sh in ((h0, -nrm, 0), (h1, nrm, D)): fj = W.frame(o + a * u - nrm * sh + np.array([0, 0, y0]), al); W.slab(g, "mortar", fj, 0, D, 0, y1 - y0, -.006, 1, 1.5); W.stones(g, "stone", W.courses(rr, y1 - y0, lambda *_: [(0, D)]), fj, level, NZ, rr, proud=(.008, .018), tint=.1)
        if arc:
            c, hw = (h0 + h1) / 2, (h1 - h0) / 2; S = math.pi * hw
            fv = lambda u, v, w, c=c, hw=hw, y1=y1: o + (c + np.cos(u / hw) * (hw - w))[..., None] * a + (y1 + np.sin(u / hw) * (hw - w))[..., None] * np.array([0, 0, 1.]) - v[..., None] * nrm
            W.stones(g, "stone", W.courses(rr, D, lambda *_: [(0, S)], .3, .42, .22, .34), fv, level if level != 2 else 1, NZ, rr, proud=(.008, .018), tint=.1); W.slab(g, "mortar", fv, 0, S, 0, D, -.004, 1, 4)
        elif y0 > .3 or True: W.box(g, "stone", o + a * (h0 + h1) / 2 - nrm * D / 2 + [0, 0, y1 + .10], (h1 - h0 + .3, D * .92, .2) if abs(a[0]) > .5 else (D * .92, h1 - h0 + .3, .2), level=level, tile=1.6)

def coping(g, org, along, L, z, thick, level, seed):
    """Capeamento de lajes irregulares no topo do muro."""
    r = np.random.default_rng(seed); a = np.asarray(along, float); n = np.cross(a, [0, 0, 1.]); o = np.asarray(org, float) - n * thick / 2; u = 0; ang = math.atan2(a[1], a[0])
    while u < L - .1: l = min(r.uniform(.35, .75), L - u); th = r.uniform(.07, .12); W.box(g, "stone", o + a * (u + l / 2) + [0, 0, z + th / 2 + r.uniform(-.01, .01)], (l - .012, thick + r.uniform(.08, .16), th), W.rotz(ang + r.normal(0, .02)) @ W.rotx(r.normal(0, .025)), level, .018, 1.6, r, .16, .022, NZ); u += l

def planks(g, org, along, w_, h_, level, seed, n, thick=.035, mat="wood", tint=.2):
    r = np.random.default_rng(seed); a = np.asarray(along, float); nr = np.cross(a, [0, 0, 1.]); pw = w_ / n; ang = math.atan2(a[1], a[0])
    for i in range(n): W.box(g, mat, np.asarray(org, float) + a * (i + .5) * pw + nr * r.uniform(-.003, .003) + [0, 0, h_ / 2 + r.uniform(-.006, .006)], (pw - r.uniform(.003, .008), thick, h_), W.rotz(ang) @ W.roty(r.normal(0, .002)), level, .004, .9, r, tint)

HOLES = {"gate": (1.5, 4.7, 0, 2.35, 1.6)}
def arch(level):
    g = W.Geo(); T = .6; Hm = 2.7
    # ---- muros do pátio
    segs = [((-15, -14, 0), (1, 0, 0), 11.9), ((3.1, -14, 0), (1, 0, 0), 11.9), ((15, -14, 0), (0, 1, 0), 28), ((15, 14, 0), (-1, 0, 0), 30), ((-15, 14, 0), (0, -1, 0), 28)]
    for i, (o, a, L) in enumerate(segs):
        o = np.array(o, float); holes = []
        if i == 3: holes = [(9.2, 10.4, 0, 2.02, None)]                                                       # portinhola norte
        wall(g, o - [0, 0, .35], a, L, Hm + .35, level, 11 + i, [(h[0], h[1], h[2] + .35, h[3] + .35, h[4]) for h in holes], thick=T); coping(g, o, a, L, Hm, T, level, 40 + i)
    # ---- portão: bloco 6.2 x 2.4 x 5.2 com passagem em arco
    gx, gy, gw, gd, gh = -3.1, -15.0, 6.2, 2.4, 5.3
    wall(g, (gx, gy, -.35), (1, 0, 0), gw, gh + .35, level, 21, [(1.5, 4.7, 0, 2.6, 1.6)], thick=gd)
    for k, (o, a) in enumerate((((gx + gw, gy, -.35), (0, 1, 0)), ((gx, gy + gd, -.35), (0, -1, 0)))): wall(g, o, a, gd, gh + .35, level, 23 + k, inner=False)
    for k, (o, a, L) in enumerate((((gx, gy, 0), (1, 0, 0), gw), ((gx + gw, gy, 0), (0, 1, 0), gd), ((gx + gw, gy + gd, 0), (-1, 0, 0), gw), ((gx, gy + gd, 0), (0, -1, 0), gd))):
        n_ = np.cross(np.array(a, float), [0, 0, 1.]); coping(g, np.array(o, float) + n_ * .10, a, L, gh - .42, .24, level, 60 + k)                      # cornija
        m = int(L / 1.05) | 1; r = np.random.default_rng(70 + k)
        for j in range(m):
            if j % 2 == 0:                                                                                    # ameias em três fiadas
                for q in range(3): W.box(g, "stone", np.array(o, float) + np.array(a) * (j + .5) * L / m - n_ * .22 + [0, 0, gh + .12 + q * .24], (L / m * r.uniform(.93, 1.0), .42, .232), W.rotz(math.atan2(a[1], a[0]) + r.normal(0, .015)), level, .02, 1.6, r, .16, .025, NZ)
    W.slab(g, "mortar", W.frame((gx, gy, gh), (1, 0, 0), (0, 1, 0)), 0, gw, 0, gd, 0, 1, 2)
    # folhas do portão abertas para dentro
    for sx in (-1, 1):
        o = np.array([sx * 1.58, gy + gd - .02, .03]); al = np.array([sx * .20, .98, 0]); al /= np.linalg.norm(al); planks(g, o, al, 1.5, 3.05, level, 80 + sx, 8, .05); nr = np.cross(al, [0, 0, 1.])
        for z in (.45, 1.55, 2.65): W.box(g, "wood", o + al * .75 - nr * sx * -.05 + [0, 0, z], (1.44, .06, .16), W.rotz(math.atan2(al[1], al[0])), level, .006, .9, np.random.default_rng(int(z * 9)), .1); W.box(g, "iron", o + al * .55 + nr * sx * -.034 + [0, 0, z], (1.05, .012, .055), W.rotz(math.atan2(al[1], al[0])), level, .003)
    # ---- torre 5.6 x 5.6 x 13
    tx, ty, tw, th = -14.2, 7.4, 5.8, 12.6
    sides = [((tx, ty, -.35), (1, 0, 0)), ((tx + tw, ty, -.35), (0, 1, 0)), ((tx + tw, ty + tw, -.35), (-1, 0, 0)), ((tx, ty + tw, -.35), (0, -1, 0))]
    for k, (o, a) in enumerate(sides):
        hs = [(2.45, 3.35, 5.2, 6.7, .45), (2.15, 3.65, 9.7, 10.9, .75)]
        if k == 0: hs = [(2.3, 3.5, .35, 2.55, .6)] + hs
        wall(g, o, a, tw, th + .35, level, 31 + k, hs, inner=False, thick=.7); n_ = np.cross(np.array(a, float), [0, 0, 1.])
        for z, ov in ((4.4, .09), (8.7, .09), (th - .06, .16)): coping(g, np.array(o, float) + [0, 0, .35] + n_ * ov, a, tw, z, .3, level, 90 + k * 7 + int(z))
        for h in hs[(1 if k == 0 else 0):]: planks(g, np.array(o, float) + np.array(a) * (h[0]) - n_ * .42 + [0, 0, h[2]], a, h[1] - h[0], h[3] - h[2] + h[4], level, 100 + k, 5, .04)
    planks(g, (tx + 2.3, ty + .35, 0), (1, 0, 0), 1.2, 2.8, level, 111, 6, .06)
    for z in (.5, 1.9): W.box(g, "iron", (tx + 2.9, ty + .312, z), (1.1, .014, .06), None, level, .003)
    W.slab(g, "mortar", W.frame((tx - .1, ty + tw + .1, th + .02), (1, 0, 0), (0, -1, 0)), 0, tw + .2, 0, tw + .2, 0, 1, 1)
    # ---- casa 6.2 x 10.4, empena norte-sul, cumeeira em Y
    hx, hy, hw, hl, hh, rise = 6.0, -5.2, 6.2, 10.4, 3.5, 1.75
    gab = lambda v0, v1: (0, hw) if v1 <= hh + .36 else (max((v1 - hh - .35) / rise, 0) * hw / 2, hw - max((v1 - hh - .35) / rise, 0) * hw / 2)
    wall(g, (hx, hy, -.35), (1, 0, 0), hw, hh + rise + .3, level, 51, [(2.6, 3.6, 1.45, 2.65, None)], gab, inner=False); wall(g, (hx + hw, hy + hl, -.35), (-1, 0, 0), hw, hh + rise + .3, level, 52, [(2.6, 3.6, 1.45, 2.65, None)], gab, inner=False)
    wall(g, (hx + hw, hy, -.35), (0, 1, 0), hl, hh + .35, level, 53, [(2.2, 3.2, 1.4, 2.7, None), (7.2, 8.2, 1.4, 2.7, None)], inner=False)
    wall(g, (hx, hy + hl, -.35), (0, -1, 0), hl, hh + .35, level, 54, [(1.5, 2.5, 1.35, 2.65, None), (4.6, 5.8, .35, 2.55, None), (7.8, 8.8, 1.35, 2.65, None)], inner=False)
    for y0, k in ((hy + hl - 1.5, 0), (hy + hl - 7.8, 1)): planks(g, (hx + .10, y0, 1.0), (0, -1, 0), 1.0, 1.3, level, 120 + k, 6, .035); [W.box(g, "wood", (hx + .07, y0 - .5, z), (.03, .92, .09), None, level, .004, .9) for z in (1.25, 2.05)]
    planks(g, (hx + .16, hy + hl - 4.6, 0), (0, -1, 0), 1.2, 2.2, level, 123, 6, .05); [W.box(g, "iron", (hx + .128, hy + hl - 5.2, z), (.012, 1.0, .06), None, level, .003) for z in (.4, 1.75)]
    W.box(g, "stone", (hx - .28, hy + hl - 5.2, .07), (.62, 1.7, .16), None, level, .03, 1.6, np.random.default_rng(5), .1, .03, NZ)
    for o, a, L in (((hx + hw, hy, 0), (0, 1, 0), hl),): [planks(g, np.array(o) + np.array([-.10, u, 1.05]), a, 1.0, 1.3, level, 125 + int(u), 6) for u in (2.2, 7.2)]
    for yy, a, ox in ((hy + .10, (1, 0, 0), hx + 2.6), (hy + hl - .10, (-1, 0, 0), hx + hw - 2.6)): planks(g, (ox, yy, 1.1), a, 1.0, 1.2, level, 128, 6)
    slope = math.atan2(rise, hw / 2)                                                                          # caibros aparentes e forro
    for y in np.arange(hy - .1, hy + hl + .2, .58):
        for sx in (-1, 1): L = hw / 2 / math.cos(slope) + .55; c = np.array([hx + hw / 2 + sx * (L / 2 * math.cos(slope)), y, hh + rise - L / 2 * math.sin(slope) + .02]); W.box(g, "wood", c, (L, .10, .13), W.roty(sx * slope), level, .006, .9, np.random.default_rng(int(y * 31) + 999), .15)
    for sx in (-1, 1): L = hw / 2 / math.cos(slope) + .5; W.box(g, "wood", (hx + hw / 2 + sx * L / 2 * math.cos(slope), hy + hl / 2, hh + rise - L / 2 * math.sin(slope) + .10), (hl + .5, L, .03), W.rotz(math.pi / 2) @ W.rotx(sx * slope), level, .004, .9)
    # chaminé
    r = np.random.default_rng(9)
    for q in range(9):
        for dx, dy, s in ((-.2, 0, (.36, .8, .2)), (.2, 0, (.36, .8, .2))) if q % 2 else ((0, -.2, (.8, .36, .2)), (0, .2, (.8, .36, .2))): W.box(g, "stone", (hx + 4.6 + dx, hy + 2.3 + dy, hh + .75 + q * .21), s, W.rotz(r.normal(0, .02)), level, .02, 1.6, r, .16, .025, NZ)
    W.box(g, "stone", (hx + 4.6, hy + 2.3, hh + 2.66), (1.0, 1.0, .09), None, level, .02, 1.6, r, .1, .02, NZ)
    return g

def weather(P, N):
    """Tempo na pedra: escorridos sob capeamentos, umidade e terra no pé, limo nas faces norte, manchas largas."""
    z = P[:, 2] - height(P[:, 0], P[:, 1]); v = N[:, 2] < .5; big = NZ(P, 2.6, 3); st = ss(.15, 1.3, NZ(P * [1, 1, .09] + 40, .30, 3))
    foot = ss(.75, .0, z + .18 * NZ(P + 9, .5, 2)); run = st * v * (.35 + .65 * np.clip(ss(1.6, 2.7, z) + ss(3.6, 4.4, z) * .6, 0, 1)); moss = ss(.0, 1.0, N[:, 1]) * ss(.1, 1.1, NZ(P + 21, .9, 3)) + foot * .5 * ss(0, 1, NZ(P + 5, .6, 2)); m = np.ones((len(P), 3)) * (1 + .10 * big)[:, None]
    m = m * (1 - .42 * run)[:, None]; m = m * (1 - foot[:, None] * np.array([.38, .42, .48])); return m * (1 - np.clip(moss, 0, 1)[:, None] * np.array([.42, .30, .52]))

# ------------------------------------------------------------------ objetos independentes
def prop(name, level):
    g = W.Geo(); r = np.random.default_rng(abs(hash(name)) % 1000 if False else sum(map(ord, name)))
    if name == "well":
        for q in range(4):
            k = 13; ph = r.random()
            for j in range(k): a = (j + ph + (q % 2) * .5) * 2 * math.pi / k; W.box(g, "stone", (math.cos(a) * .82, math.sin(a) * .82, .11 + q * .215), (.27, 2 * math.pi * .86 / k - .012, .205), W.rotz(a + r.normal(0, .02)), level, .028, 1.6, r, .16, .03, NZ)
        for j in range(9): a = j * 2 * math.pi / 9 + .2; W.box(g, "stone", (math.cos(a) * .83, math.sin(a) * .83, .91), (.40, 2 * math.pi * .87 / 9 - .014, .10), W.rotz(a), level, .025, 1.6, r, .12, .02, NZ)
        W.lathe(g, "mortar", (0, 0, 0), [(.95, 0), (.94, .86), (.70, .86), (.70, 0), (.70, -.6)], 1); W.lathe(g, "water", (0, 0, .25), [(.70, 0), (.001, 0)], 1)
        for s in (-1, 1): W.box(g, "wood", (s * .86, 0, 1.55), (.13, .13, 1.5), W.rotz(.05 * s), level, .01, .9, r, .12, .008, NZ)
        W.box(g, "wood", (0, 0, 2.32), (2.1, .14, .15), None, level, .01, .9, r, .1, .008, NZ); p, u, f = W.tube([(-.8, 0, 1.75), (.8, 0, 1.75)], [.07, .07], 14); g.add("wood", p, u[:, ::-1], f); p, u, f = W.tube([(.8, 0, 1.75), (1.05, 0, 1.75), (1.05, 0, 1.45), (1.22, 0, 1.45)], [.016] * 4, 8); g.add("iron", p, u, f)
        for j in range(7): t = np.linspace(0, 6.3, 18 if level in ("master", 0) else 9); x = -.22 + j * .034; p, u, f = W.tube(np.c_[np.full(len(t), x) + t * .005, np.cos(t) * .083, 1.75 + np.sin(t) * .083], np.full(len(t), .012), 6); g.add("rope", p, u, f)
        p, u, f = W.tube([(.05, .08, 1.75), (.052, .08, 1.3), (.05, .078, 1.14)], [.011] * 3, 6); g.add("rope", p, u, f); W.lathe(g, "wood", (.05, .08, .80), [(.105, 0), (.135, .28), (.122, .28), (.095, .02), (.001, .02)], level); t = np.linspace(0, math.pi, 12); p, u, f = W.tube(np.c_[.05 + np.cos(t) * .13, np.full(12, .08), 1.05 + np.sin(t) * .12], np.full(12, .006), 6); g.add("iron", p, u, f)
        for z in (.86, 1.02): W.lathe(g, "iron", (.05, .08, z), [(.113 + (z - .86) * .1, 0), (.121 + (z - .86) * .1, 0), (.121 + (z - .86) * .1, .022), (.113 + (z - .86) * .1, .022)], level)
    elif name.startswith("pot"):
        s = {"pot_a": 1.0, "pot_b": .66, "pot_c": .5}[name]; pr = [(.17, 0), (.20, .015), (.30, .16), (.345, .33), (.335, .48), (.27, .60), (.245, .635), (.285, .665), (.29, .70), (.265, .705), (.235, .655), (.26, .58), (.31, .47), (.31, .3), (.2, .1), (.001, .08)]
        if name == "pot_b": pr = [(.16, 0), (.19, .02), (.25, .30), (.285, .42), (.315, .425), (.315, .50), (.28, .505), (.262, .42), (.24, .40), (.001, .40)]
        W.lathe(g, "terracotta", (0, 0, 0), [(a * s, b * s) for a, b in pr], level, .8, None, NZ, .012)
    elif name == "bench":
        for i in range(3): W.box(g, "wood", (0, (i - 1) * .145, .45), (1.75, .138, .05), None, level, .009, .9, r, .16, .008, NZ)
        for s in (-1, 1): W.box(g, "stone", (s * .62, 0, .21), (.22, .40, .425), W.rotz(r.normal(0, .04)), level, .03, 1.6, r, .12, .035, NZ)
    elif name == "table":
        for i in range(6): W.box(g, "wood", (0, (i - 2.5) * .148, .76), (2.0, .142, .048), None, level, .008, .9, r, .16, .007, NZ)
        for x in (-.78, .78):
            for s in (-1, 1): W.box(g, "wood", (x, s * .27, .37), (.09, .09, .80), W.rotx(s * .32), level, .008, .9, r, .1, .006, NZ)
            W.box(g, "wood", (x, 0, .70), (.09, .80, .08), None, level, .008, .9, r)
        W.box(g, "wood", (0, 0, .30), (1.6, .07, .10), None, level, .008, .9, r)
    elif name == "barrel":
        k = 20
        for j in range(k):
            a0 = j * 2 * math.pi / k; z = np.linspace(0, .92, 9 if level in ("master", 0) else 5); R = .285 + .075 * np.sin(z / .92 * math.pi); w = np.linspace(-1, 1, 3); A, Z = np.meshgrid(a0 + w * (math.pi / k - .006), z); Rr = np.interp(Z, z, R) + np.where(np.abs(np.tile(w, (len(z), 1))) > .5, -.004, 0); gg = 1 + (r.random() - .5) * .3; g.add("wood", np.stack([Rr * np.cos(A), Rr * np.sin(A), Z], -1).reshape(1, -1, 3), np.stack([(A - a0) * .33 + r.random() * 5, Z + r.random()], -1).reshape(-1, 2), W.grid_faces(2, len(z) - 1), [[gg] * 3])
        for z in (.07, .28, .64, .85): R = .285 + .075 * math.sin((z + .02) / .92 * math.pi); W.lathe(g, "iron", (0, 0, z - .02), [(R - .004, 0), (R + .006, 0), (R + .006, .045), (R - .004, .045)], level)
        W.lathe(g, "wood", (0, 0, .87), [(.28, 0), (.001, 0)], level)
    elif name == "logs":
        for i in range(34):
            row = i // 9; x = (i % 9) * .17 - .7 + (row % 2) * .085; L = r.uniform(.44, .54); R = r.uniform(.062, .085); y = r.normal(0, .018); p, u, f = W.tube([(x, y - L / 2, .08 + row * .148), (x + r.normal(0, .008), y, .08 + row * .148), (x, y + L / 2, .08 + row * .148)], [R] * 3, {"master": 24, 0: 12}.get(level, 7)); p = p + (NZ(p + i, .09, 2) * .005)[:, None]; g.add("bark", p, u, f, [[r.uniform(.8, 1.25)] * 3])
            for s in (-1, 1): n = {"master": 24, 0: 12}.get(level, 7); a = np.linspace(0, 2 * math.pi, n + 1)[:-1]; q = np.vstack([[x, y + s * L / 2, .08 + row * .148], np.c_[x + np.cos(a) * R, np.full(n, y + s * L / 2), .08 + row * .148 + np.sin(a) * R]]); i0 = np.arange(n) + 1; i1 = np.roll(i0, -1); g.add("wood", q, q[:, [0, 2]] + i, np.c_[np.zeros(n, int), i1, i0] if s > 0 else np.c_[np.zeros(n, int), i0, i1], [[1.9, 1.55, 1.15]])
    return g

PROPS = [("well", (-2.2, -1.2), .3, 1), ("pot_a", (4.9, -.9), .4, 1), ("pot_b", (5.35, .15), 1.1, 1), ("pot_c", (4.75, -.15), 2.2, 1), ("pot_b", (5.3, -3.0), 4, 1.05), ("pot_a", (-7.6, 6.7), 2, .9), ("pot_c", (-7.9, 6.0), 1, 1), ("pot_b", (2.6, -11.9), .5, 1), ("pot_a", (3.4, -12.3), 3, 1.05), ("bench", (5.2, 3.6), math.pi / 2, 1), ("bench", (-7.2, -8.0), .5, 1), ("table", (.9, 6.8), .12, 1), ("bench", (.8, 5.7), .10, 1), ("bench", (1.0, 7.9), .15, 1), ("barrel", (-8.0, 11.6), 0, 1), ("barrel", (-7.1, 11.9), 1.3, .94), ("barrel", (5.3, 6.4), 2, 1), ("logs", (9.0, 6.0), 0.02, 1.25)]

# ------------------------------------------------------------------ instâncias: [x, y, z, rotZ, escala, inclX, inclY, tom]
def tile_mesh(level):
    seg, nl = {"master": (16, 6), 0: (8, 2), 1: (4, 1), 2: (3, 1)}[level]; parts = []
    for R, s in ((.092, 1), (.078, -1)) if level in ("master", 0) else ((.092, 1),):
        A, L = np.meshgrid(np.linspace(0, math.pi, seg + 1), np.linspace(-.225, .225, nl + 1)); rr = R * (1 - .16 * (L + .225) / .45); p = np.stack([rr * np.cos(A), L, rr * np.sin(A) * .86], -1).reshape(-1, 3)
        if level == "master": p = p + (NZ(p * 1.0 + 3, .08, 2) * .0022)[:, None]
        f = W.grid_faces(seg, nl); parts.append((p, np.stack([A * .1, L], -1).reshape(-1, 2) / .8 + .3, f[:, ::-1] if s > 0 else f))
    if level in ("master", 0):
        A = np.linspace(0, math.pi, seg + 1); p = np.vstack([np.c_[R * np.cos(A), np.full(seg + 1, -.225), R * np.sin(A) * .86] for R in (.078, .092)]); parts.append((p, p[:, [0, 2]] / .8, W.grid_faces(seg, 1)))
    m = W.mesh_of(parts); return m

def roof_tiles():
    out, r = [], np.random.default_rng(66); hx, hy, hw, hl, hh, rise = 6.0, -5.2, 6.2, 10.4, 3.5, 1.75; slope = math.atan2(rise, hw / 2); Ls = hw / 2 / math.cos(slope) + .55; top = np.array([hx + hw / 2, 0, hh + rise + .155])
    def slopef(apex, downdir, across, lat_range, length, ang, limit=None):
        d = np.array(downdir, float); a = np.array(across, float); yaw = math.atan2(-d[0], d[1]) + math.pi; rows = int(length / .335)
        for j in range(rows + 1):
            s = length - .2 - j * .335
            if s < .02: break
            for i, u in enumerate(np.arange(lat_range[0], lat_range[1] + .01, .118)):
                if limit and abs(u) > limit(s): continue
                pan = i % 2; pos = np.array(apex) + d * s * math.cos(ang) + a * u - np.array([0, 0, 1.]) * s * math.sin(ang) + np.array([0, 0, .055 if not pan else .052]) + r.normal(0, .004, 3); out.append((*pos, yaw + r.normal(0, .022), 1.0, ang - .045 + r.normal(0, .012), math.pi if pan else 0, r.uniform(.68, 1.28)))
    for sx in (1, -1): slopef(top + [0, hy + hl / 2, 0], (sx, 0, 0), (0, 1, 0), (-hl / 2 - .28, hl / 2 + .28), Ls, slope)
    for y in np.arange(hy - .25, hy + hl + .3, .36): out.append((top[0], y, top[2] + .045, r.normal(0, .02), 1.35, r.normal(.03, .01), 0, r.uniform(.7, 1.2)))
    tx, ty, tw, th, tr = -14.2, 7.4, 5.8, 12.6, 2.0; c = np.array([tx + tw / 2, ty + tw / 2, th + tr + .1]); half = tw / 2 + .42; an = math.atan2(tr, half); L = half / math.cos(an)
    for d, a in (((0, -1, 0), (1, 0, 0)), ((1, 0, 0), (0, 1, 0)), ((0, 1, 0), (-1, 0, 0)), ((-1, 0, 0), (0, -1, 0))): slopef(c, d, a, (-half, half), L, an, lambda s: s * math.cos(an) + .03)
    for k in range(4):
        dv = np.array([math.cos(math.pi / 4 + k * math.pi / 2), math.sin(math.pi / 4 + k * math.pi / 2)]); LL = half * math.sqrt(2); ha = math.atan2(tr, LL)
        for s in np.arange(.15, LL - .05, .35): out.append((c[0] + dv[0] * s, c[1] + dv[1] * s, c[2] - s * math.tan(ha) + .10, math.atan2(-dv[0], dv[1]) + math.pi + r.normal(0, .02), 1.3, ha - .03, 0, r.uniform(.7, 1.2)))
    return np.array(out, np.float32)

TREES = {"olive_1": ("olive", 101), "olive_2": ("olive", 205), "olive_3": ("olive", 309), "cypress_1": ("cypress", 11), "cypress_2": ("cypress", 23)}
def blocked(x, y, m=.0):
    """dentro de construções ou sobre muros"""
    x, y = np.asarray(x), np.asarray(y); B = [(-15.7, 15.7, -14.7, -13.3), (-15.7, 15.7, 13.3, 14.7), (-15.7, -14.3, -14.7, 14.7), (14.3, 15.7, -14.7, 14.7), (-3.3, 3.3, -15.2, -12.4), (-14.4, -8.2, 7.2, 13.4), (5.8, 12.4, -5.4, 5.4)]; k = np.zeros(x.shape, bool)
    for a, b, c, d in B: k |= (x > a - m) & (x < b + m) & (y > c - m) & (y < d + m)
    return k

def instances():
    r = np.random.default_rng(500); I = {"roof_tile": roof_tiles()}; tr = {k: [] for k in TREES}
    def put(kind, x, y, s, tilt=0): z = float(height(np.array([x]), np.array([y]))[0]) - .06; tr[kind].append((x, y, z, r.random() * 6.283, s, r.normal(0, tilt), r.normal(0, tilt), r.uniform(.85, 1.15)))
    put("olive_2", -8.3, -4.6, 1.18); put("olive_1", 10.6, 9.6, .95); put("cypress_1", 12.9, -11.2, .92); put("cypress_2", -13.0, 5.0, .9)
    tan = np.gradient(PATHD, axis=0); tan /= np.linalg.norm(tan, axis=1, keepdims=True); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(PATHD, axis=0), axis=1))]
    for j, s in enumerate(np.arange(13, 82, 6.2)):
        i = int(np.searchsorted(d, s)); i = min(i, len(PATHD) - 1); n = np.array([-tan[i, 1], tan[i, 0]])
        for sg in (-1, 1): q = PATHD[i] + n * sg * (4.0 + r.normal(0, .3)); put(f"cypress_{r.integers(1, 3)}", *q, r.uniform(.78, 1.12), .015)
    pts = [np.array([a[0], a[1]]) for v in tr.values() for a in v]; tries = 0
    while len(pts) < 120 and tries < 6000:
        tries += 1; q = r.uniform(-SIZE / 2 + 4, SIZE / 2 - 4, 2)
        if np.max(np.abs(q)) < 18 or _pk.query(q)[0] < 6 or min(np.hypot(*(q - p)) for p in pts) < 6.5 or NZ(np.array([q[0], q[1], 5.]), 30, 2) < -.35: continue
        pts.append(q); put(f"olive_{r.integers(1, 4)}", *q, r.uniform(.8, 1.3), .03)
    I.update({k: np.array(v, np.float32).reshape(-1, 8) for k, v in tr.items()})
    # capim: densidade segue o peso de grama e o pé dos muros
    N = 230000; x, y = r.uniform(-SIZE / 2, SIZE / 2, (2, N)); near = np.hypot(x, y) < 48; keep = near | (r.random(N) < .42); x, y = x[keep], y[keep]; X2 = r.uniform(-24, 24, (2, 60000)); x, y = np.r_[x, X2[0]], np.r_[y, X2[1]]
    z = height(x, y); e = .4; nz = 1 / np.sqrt(((height(x + e, y) - height(x - e, y)) / (2 * e)) ** 2 + ((height(x, y + e) - height(x, y - e)) / (2 * e)) ** 2 + 1); w = splat(x, y, z, nz)[:, 0]; cl = ss(-.9, .9, NZ(np.stack([x, y, 0 * x], -1), 1.7, 2)); foot = blocked(x, y, .45) & ~blocked(x, y, .06); k = ((r.random(len(x)) < w ** 1.5 * (.25 + .75 * cl)) | (foot & (r.random(len(x)) < .75))) & ~blocked(x, y, .05); x, y, z = x[k], y[k], z[k]; n = len(x); far = 1 + .35 * ss(40, 80, np.hypot(x, y)); sz = r.uniform(.55, 1.35, n) * far * (.8 + .5 * cl[k]); kind = r.integers(0, 4, n)
    G = np.stack([x, y, z - .01, r.random(n) * 6.283, sz, r.normal(0, .09, n), r.normal(0, .09, n), r.uniform(.7, 1.3, n)], -1).astype(np.float32); [I.__setitem__(f"grass_{q}", G[kind == q]) for q in range(4)]
    # bosque e olivais distantes, agrupados por manchas
    q = r.uniform(-1, 1, (2, 60000)); rr = 99 + 1050 * np.abs(q[0]) ** 1.5; a = q[1] * math.pi; x, y = rr * np.cos(a), rr * np.sin(a); keep = np.maximum(np.abs(x), np.abs(y)) > SIZE / 2 + 1; x, y, rr = x[keep], y[keep], rr[keep]; fo = NZ(np.stack([x, y, 0 * x], -1) + 77, 85, 3); k = r.random(len(x)) < .025 + .55 * ss(.15, .9, fo); x, y, rr = x[k], y[k], rr[k]; n = len(x); kd = np.where(r.random(n) < .12, 3, r.integers(0, 3, n)); F = np.stack([x, y, height(x, y) - .2, r.random(n) * 6.283, r.uniform(.8, 1.7, n), 0 * x, 0 * x, r.uniform(.45, .95, n)], -1).astype(np.float32)
    for q, nm in enumerate(("olive_1", "olive_2", "olive_3", "cypress_1")): I["far_" + nm] = F[kd == q]
    # rochas soltas
    x, y = r.uniform(-SIZE / 2 + 2, SIZE / 2 - 2, (2, 900)); c = NZ(np.stack([x, y, 0 * x], -1) + 90, 27, 2); k = (np.maximum(np.abs(x), np.abs(y)) > 17) & (_pk.query(np.stack([x, y], -1))[0] > 2.6) & (r.random(900) < .16 + .7 * ss(.1, 1, c)); x, y = x[k], y[k]; s = .12 + .62 * r.random(len(x)) ** 2.6 * (1 + ss(.5, 1.3, c[k])); kd = r.integers(0, 4, len(x)); R = np.stack([x, y, height(x, y) + s * .12, r.random(len(x)) * 6.283, s, r.normal(0, .2, len(x)), r.normal(0, .2, len(x)), r.uniform(.8, 1.2, len(x))], -1).astype(np.float32); [I.__setitem__(f"rock_{q}", R[kd == q]) for q in range(4)]
    return I

def asset_lods(name):
    """-> [ [(material, malha)...] por LOD ] da versão web"""
    if name == "roof_tile": return [[("terracotta", tile_mesh(l))] for l in (0, 1, 2)]
    if name.startswith("far_"): w, c, _ = W.tree_mesh(*TREES[name[4:]], 3, NZ); return [[("bark", w), ("leaf_" + TREES[name[4:]][0], c)]]
    if name in TREES: out = [W.tree_mesh(*TREES[name], l, NZ) for l in (0, 1, 2)]; return [[("bark", w), ("leaf_" + TREES[name][0], c)] for w, c, _ in out]
    if name.startswith("grass"): s = int(name[-1]); return [[("grass_blade", W.grass_tuft(700 + s, b, sg))] for b, sg in ((16, 3), (8, 2), (5, 1))]
    if name.startswith("rock"): s = int(name[-1]); return [[("rock", W.rock_mesh(40 + s, k, NZ))] for k in (3, 2, 1)]
    raise KeyError(name)


# ------------------------------------------------------------------ colisão e pontos de interesse (coordenadas Blender)
def colliders():
    """caixas [cx, cy, meia-largura x, meia-largura y, rot, z0, z1] e cilindros [x, y, r, z0, z1]"""
    b = lambda x0, x1, y0, y1, z1, z0=-1.0: [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2, 0, z0, z1]
    B = [b(-15, -3.1, -14, -13.4, 2.8), b(3.1, 15, -14, -13.4, 2.8), b(14.4, 15, -14, 14, 2.8), b(-15, -14.4, -14, 14, 2.8), b(5.8, 15, 13.4, 14, 2.8), b(-15, 4.6, 13.4, 14, 2.8), b(4.6, 5.8, 13.4, 14, 2.8, 2.05), b(-3.1, -1.62, -15, -12.6, 5.4), b(1.62, 3.1, -15, -12.6, 5.4), b(-1.62, 1.62, -15, -12.6, 5.4, 3.7), b(-14.2, -8.4, 7.4, 13.2, 15), b(6, 12.2, -5.2, 5.2, 5.6)]
    for sx in (-1, 1): B.append([sx * 1.73, -11.85, .08, .75, 0, -1, 3.1])
    C = []
    dim = {"bench": (.9, .24, .48), "table": (1.02, .46, .8), "logs": (.85, .28, .65)}; rad = {"well": (1.05, 1.0), "pot_a": (.34, .7), "pot_b": (.21, .35), "pot_c": (.17, .36), "barrel": (.36, .92)}
    for n, (x, y), a, s in PROPS:
        z = float(height(np.array([x]), np.array([y]))[0])
        if n in dim: B.append([x, y, dim[n][0] * s, dim[n][1] * s, a, z - .2, z + dim[n][2] * s])
        else: C.append([x, y, rad[n][0] * s, z - .2, z + rad[n][1] * s])
    I = instances()
    for k in TREES:
        for t in I[k]: C.append([float(t[0]), float(t[1]), .42 * float(t[4]) if k.startswith("olive") else .5 * float(t[4]), float(t[2]) - .5, float(t[2]) + (2.0 if k.startswith("olive") else 8)])
    for k in range(4):
        for t in I[f"rock_{k}"]:
            if t[4] > .45: C.append([float(t[0]), float(t[1]), .8 * float(t[4]), float(t[2]) - 1, float(t[2]) + .5 * float(t[4])])
    return B, C

POIS = [
 {"id": "torre", "names": ["torre", "tower", "torreão", "campanário"], "center": [-11.3, 10.3, 7], "radius": 4.2, "top": 15},
 {"id": "portao", "names": ["portão", "portao", "portal", "gate", "entrada", "arco", "portão principal"], "center": [0, -13.8, 2.4], "radius": 3.6, "top": 6, "pass": [[2.0, -25, 2.3], [0.1, -18.5, 1.9], [0, -13.8, 1.8], [0.2, -8, 1.9]]},
 {"id": "casa", "names": ["casa", "house", "habitação", "celeiro", "telhado"], "center": [9.1, 0, 2.5], "radius": 6.2, "top": 6},
 {"id": "poco", "names": ["poço", "poco", "well"], "center": [-2.2, -1.2, 1.0], "radius": 1.1, "top": 2.4},
 {"id": "patio", "names": ["pátio", "patio", "courtyard", "praça"], "center": [0, 0, 1.5], "radius": 9, "top": 3},
 {"id": "mesa", "names": ["mesa", "table"], "center": [0.9, 6.8, 0.8], "radius": 1.4, "top": 1.2},
 {"id": "oliveira", "names": ["oliveira", "árvore", "arvore", "olive", "tree"], "center": [-8.3, -4.6, 2.2], "radius": 2.8, "top": 5},
 {"id": "caminho", "names": ["caminho", "estrada", "trilha", "path", "road", "ciprestes", "cipreste"], "center": [6, -34, 1], "radius": 8, "top": 9, "pass": [[-6, -86, 4], [6, -60, 3.5], [11.6, -47, 3], [8.4, -37, 2.6], [3, -29, 2.3]]},
 {"id": "conjunto", "names": ["conjunto", "propriedade", "cidade", "vila", "castelo", "fortaleza", "ruínas", "mundo", "cenário", "paisagem", "colina", "village", "city", "world"], "center": [0, 0, 3], "radius": 24, "top": 15}]
