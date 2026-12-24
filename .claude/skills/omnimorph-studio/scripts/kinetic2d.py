#!/usr/bin/env python3
"""Tipografia e gráficos 2D que se transformam uns nos outros para explicar. A cena é uma lista de ESTADOS (composições
em repouso) ligados por PASSAGENS (que pedaço da origem vira que pedaço do destino, e como).
  python kinetic2d.py filme.json --out quadros [--scale .5] [--frames 0,40 | --shard i/n] [--sheet folha.jpg]
Formato: references/intelligent-typography-2d.md. Confira antes com kinetic_audit.py."""
import argparse, copy, functools, json, math, os, sys, difflib
import numpy as np
from PIL import Image, ImageChops, ImageColor, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import graphics2d as g2
import morph2d as m2
import motion as mo
import omnilib as ol
from graphics2d import Piece

HOWS = {"morph": "contorno em contorno; de N para M, o lado menor é recortado em N peças que se encaixam sem fresta",
        "thread": "a letra se desenrola nos seus traços e eles viram linha, seta ou arco", "fold": "papel que se dobra e assume o destino",
        "tween": "o mesmo elemento muda de medida, valor ou lugar"}
ENTERS = {"trim": "escrito pelo próprio traço", "rise": "sobe por trás de uma linha", "slice": "duas metades cortadas que se encontram", "unfold": "abre a partir de uma dobradiça",
          "grow": "nasce de um ponto", "iris": "abre em círculo", "wipe": "revelado por uma borda que passa", "type": "digitado", "count": "número que conta",
          "assemble": "cacos que se montam", "travel": "entra em cena vindo de fora"}
ORDERS = "left right up down center edges random reading near".split()
SCREEN = "@screen"
KNOWN = {k: set(v.split()) for k, v in {
    "filme": "meta concept look narration states notes", "meta": "fps duration resolution bg blur on_twos title", "look": "palette type fonts",
    "estado": "id why says bg elements layout cam cam_to accents repeat_why via", "câmera": "center zoom roll on fill",
    "arranjo": "row column ring box gap step start", "ênfase": "on cue kind amount dur lead color",
    "elemento": "id at color z depth rotate on pad offset change text height fit wrap align anchor leading tracking role font words axes count card radius stroke tag line width smooth head head_size icon size shape bars gap highlight accent progress track donut table header ring",
    "passagem": "window cue dur lag parts through mode twist open follow why fast_why",
    "parte": "from to how win cue dur lag feel ease overshoot bounce stagger order seed near flow cut arc alternate orbit spin pivot match unit side angle anchor axis crease bits spread blend shine shine_size reverse z"}.items()}

VALUES = {"side": "left right up down", "unit": "piece word line all", "cut": "voronoi columns rows fan", "crease": "arrow corner half gate strip", "mode": "hole shape core", "order": ORDERS, "axis": "x y", "match": "order near"}
VALUES = {k: v.split() if isinstance(v, str) else v for k, v in VALUES.items()}


def check(kind, d, where):
    """Campo desconhecido é erro: ignorado em silêncio, ele parece ter funcionado."""
    for k in d:
        if k in VALUES and d[k] not in VALUES[k]:
            raise ValueError(f"{where}: {k} '{d[k]}' não existe; use {' '.join(VALUES[k])}")
        if k not in KNOWN[kind] and not k.startswith("_"):
            near = difflib.get_close_matches(k, KNOWN[kind], 1)
            raise ValueError(f"{where}: campo '{k}' não existe em {kind}" + (f"; quis dizer '{near[0]}'?" if near else ""))


def check_film(cfg):
    check("filme", cfg, "filme")
    check("meta", cfg["meta"], "meta")
    check("look", cfg.get("look", {}), "look")
    for i, st in enumerate(cfg["states"]):
        w = f"estado {st.get('id', i)}"
        check("estado", st, w)
        for kind, L in (("elemento", st["elements"]), ("arranjo", st.get("layout", [])), ("ênfase", st.get("accents", [])), ("câmera", [st[k] for k in ("cam", "cam_to") if st.get(k)]), ("passagem", [st["via"]] if st.get("via") else []), ("parte", (st.get("via") or {}).get("parts", []) + [e["change"] for e in st["elements"] if "change" in e])):
            for d in L:
                check(kind, d, w)


# ---------- geometria ----------
def clip(p, n, c):
    """Parte do polígono em que p·n <= c."""
    d = p @ n - c
    q, e = np.roll(p, -1, 0), np.roll(d, -1)
    out = []
    for a, b, x, y in zip(p, q, d, e):
        if x <= 0:
            out.append(a)
        if (x < 0 < y) or (y < 0 < x):
            out.append(a + (b - a) * x / (x - y))
    return np.array(out) if len(out) > 2 else np.zeros((0, 2))


def cut(p, planes):
    o, h = p.o, p.h
    for n, c in planes:
        o = [q for q in (clip(x, n, c) for x in o) if len(q)]
        h = [q for q in (clip(x, n, c) for x in h) if len(q)]
    return p.like(o, h)


def inside(p, n=90):
    """Pontos dentro da peça, para repartir a área."""
    a, b = p.box()
    k = n / max((b - a).max(), 1e-6)
    im = Image.new("L", tuple(int(v) + 2 for v in (b - a) * k))
    d = ImageDraw.Draw(im)
    for q, v in g2.nest(p.o, p.h):
        d.polygon([tuple(x) for x in (q - a) * k], fill=v)
    y, x = np.nonzero(np.asarray(im))
    return np.stack([x + .5, y + .5], 1) / k + a


def tidy(p, px=420):
    """Recorte de forma com furo ou reentrância deixa pontes de largura zero: refaz o contorno pela máscara."""
    if not p.o:
        return p
    a, b = p.box()
    k = min(px / max((b - a).max(), 1e-6), 4)
    im = Image.new("L", tuple(int(v) + 9 for v in (b - a) * k))
    d = ImageDraw.Draw(im)
    for q, v in g2.nest(p.o, p.h):
        d.polygon([tuple(x) for x in (q - a) * k + 4], fill=v)
    cs = ol.contours(np.asarray(im) > 127)
    if not cs:
        return p.like([], [])
    big = abs(ol.area(cs[0]))
    cs = [((c - 4) / k + a, np.sign(ol.area(c))) for c in cs if abs(ol.area(c)) > .01 * big]
    return p.like([c for c, s in cs if s == cs[0][1]], [c for c, s in cs if s != cs[0][1]])


def cells(p, seeds, style):
    """Reparte a peça em len(seeds) pedaços de área parecida que cobrem tudo. Cada pedaço herda a posição da sua semente."""
    out = _cells(p, seeds, style)
    hull = np.prod(p.box()[1] - p.box()[0])
    if len(seeds) > 1 and (p.h or len(p.o) > 1 or abs(ol.area(p.o[0])) < .9 * hull):
        out = [tidy(c) for c in out]
    return out


def _cells(p, seeds, style):
    m = len(seeds)
    if m == 1:
        return [p]
    X = inside(p)
    lo, hi = p.box()
    s = np.asarray(seeds, float)
    s = (s - s.min(0)) / np.maximum(np.ptp(s, 0), 1e-6) * (hi - lo) * .8 + lo + (hi - lo) * .1
    if style in ("columns", "rows"):
        ax = 0 if style == "columns" else 1
        rank = np.argsort(np.argsort(s[:, ax], kind="stable"))
        e = np.quantile(X[:, ax], np.linspace(0, 1, m + 1))
        e[0], e[-1] = lo[ax] - 1, hi[ax] + 1
        n = np.eye(2)[ax]
        return [cut(p, [(n, e[r + 1]), (-n, -e[r])]) for r in rank]
    if style == "fan" and m >= 3:
        c = (lo + hi) / 2
        a = np.arctan2(*(s - c).T[::-1])
        rank = np.argsort(np.argsort(a, kind="stable"))
        e = np.linspace(-math.pi, math.pi, m + 1)
        N = lambda t: np.array([-math.sin(t), math.cos(t)])
        return [cut(p, [(-N(e[r]), -N(e[r]) @ c), (N(e[r + 1]), N(e[r + 1]) @ c)]) for r in rank]
    for _ in range(14):
        own = ((X[:, None] - s[None]) ** 2).sum(-1).argmin(1)
        s = np.array([X[own == i].mean(0) if (own == i).any() else X[(i * 7919) % len(X)] for i in range(m)])
    return [cut(p, [(s[j] - s[i], (s[j] @ s[j] - s[i] @ s[i]) / 2) for j in range(m) if j != i]) for i in range(m)]


def corners(raw, P):
    """A reamostragem come as quinas: leva o ponto mais próximo até cada uma delas."""
    if len(raw) < 3:
        return P
    q = ol.resample(raw, 720, True)
    a, b = q - np.roll(q, 5, 0), np.roll(q, -5, 0) - q
    turn = np.abs(np.arctan2(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0], (a * b).sum(1)))
    P, used = P.copy(), set()
    for i in np.flatnonzero((turn > .6) & (turn >= np.maximum(np.roll(turn, 1), np.roll(turn, -1)))):
        v = raw[np.argmin(((raw - q[i]) ** 2).sum(1))] if ((raw - q[i]) ** 2).sum(1).min() < 9 else q[i]
        k = int(np.argmin(((P - v) ** 2).sum(1)))
        if k not in used:
            P[k] = v
            used.add(k)
    return P


@functools.lru_cache(4096)
def _bond(key):
    return _bond.job()


def bond(A, B):
    """Pares de contornos ponto a ponto, centrados. Buraco sem par abre ou fecha na borda vizinha."""
    a, b = A.mid(), B.mid()
    ca, cb = ([q - a for q in A.o], [q - a for q in A.h]), ([q - b for q in B.o], [q - b for q in B.h])
    key = tuple(np.round(np.vstack(x + y), 1).tobytes() for x, y in (ca, cb))
    big = max(np.ptp(np.vstack(ca[0]), 0).max(), np.ptp(np.vstack(cb[0]), 0).max())

    def job():
        keep, m2.N = m2.N, 220 if big > 260 else 140 if big > 90 else 90
        try:
            r = m2.build(ca, cb)
        finally:
            m2.N = keep
        near = lambda cs, p: min(cs, key=lambda c: np.linalg.norm(c.mean(0) - p.mean(0)) + abs(np.ptp(c, 0) - np.ptp(p, 0)).sum())
        out = []
        for p, q, hole, _ in r:
            if np.ptp(p, 0).max() > 1e-6:
                p = corners(near(ca[1] if hole else ca[0], p), p)
            if np.ptp(q, 0).max() > 1e-6:
                q = corners(near(cb[1] if hole else cb[0], q), q)
            out.append((p, q, hole))
        return out
    _bond.job = job
    return a, b, _bond(key)


def steady(prs):
    """Ordem de pintura que serve na origem e no destino. Se a área decidisse a cada quadro, dois anéis que se cruzam trocariam de lugar num piscar."""
    if len(prs) < 3:
        return None
    A = np.array([[abs(ol.area(p)), abs(ol.area(q))] for p, q, _ in prs])
    for a, b in ((1, 0), (0, 1)):
        r = np.lexsort((-A[:, b], -A[:, a]))
        v = A[r, b][A[r, b] > 1e-3 * A[:, b].max()]
        if (np.diff(v) <= 0).all():
            pos = np.empty(len(r), int)
            pos[r] = range(len(r))
            return [int(pos[i]) for hole in (False, True) for i, p in enumerate(prs) if bool(p[2]) == hole]
    return None


def leftover(p, polys, px=360):
    """O que os traços não cobrem do desenho da letra (pontas, junções): pontos colados à borda do traço vizinho, que somem dentro dele."""
    a, b = p.box()
    k = px / max((b - a).max(), 1e-6)
    size = tuple(int(v) + 12 for v in (b - a) * k)

    def mask(cs):
        im = Image.new("L", size)
        d = ImageDraw.Draw(im)
        for q, v in cs:
            d.polygon([tuple(x) for x in (q - a) * k + 6], fill=v)
        return np.asarray(im) > 127
    full, got = mask(g2.nest(p.o, p.h)), mask([(q, 255) for q in polys])
    m = full & ~got
    grow = lambda x: x | np.roll(x, 1, 0) | np.roll(x, -1, 0) | np.roll(x, 1, 1) | np.roll(x, -1, 1)
    if m.any():
        m = grow(grow(m)) & full  # invade um fio do traço, para não abrir fresta
    rim, trim = np.vstack([ol.resample(q, 400, True) for q in p.o + p.h]), []
    for q in polys:  # ponto do traço que sobra para fora da letra começa na borda dela
        x, y = np.clip(np.round((q - a) * k + 6).astype(int), 0, np.array(size) - 1).T
        off = ~grow(grow(full))[y, x]
        d = np.zeros_like(q)
        if off.any():
            d[off] = rim[((q[off][:, None] - rim[None]) ** 2).sum(-1).argmin(1)] - q[off]
        trim.append(d)
    polys, out = [q + d for q, d in zip(polys, trim)], []
    for c in ol.contours(m) if m.any() else []:
        if abs(ol.area(c)) < 6:
            continue
        q = ol.resample((c - 5.5) / k + a, 48, True)
        far = [((q[:, None] - e[None]) ** 2).sum(-1) for e in polys]
        j = int(np.argmin([f.min(1).mean() for f in far]))
        n = far[j].argmin(1)
        out.append((j, n, q - polys[j][n]))
    return out, trim


# ---------- traços ----------
@functools.lru_cache(512)
def _strands(key):
    p, px = _strands.job
    a, b = p.box()
    k = px / max((b - a).max(), 1e-6)
    im = Image.new("L", tuple(int(v) + 12 for v in (b - a) * k))
    d = ImageDraw.Draw(im)
    for q, v in g2.nest(p.o, p.h):
        d.polygon([tuple(x) for x in (q - a) * k + 6], fill=v)
    return [((s["left"] - 5.5) / k, (s["right"] - 5.5) / k) for s in ol.strands(np.asarray(im) > 127)]


def strokes(p, px=300):
    """Os traços da peça como pares de bordas (esquerda, direita)."""
    if p.spine:
        sp, w = p.spine
        r = g2.ribbon(ol.resample(sp, 96), w)
        return [(r[:96], r[96:][::-1])]
    a = p.box()[0]
    _strands.job = (p, px)
    return [(L + a, R + a) for L, R in _strands(tuple(np.round(q - a, 1).tobytes() for q in p.o + p.h))]


class Thread:
    """Interpola pela curvatura, não pelos pontos: o traço se desenrola, não encolhe."""
    def __init__(s, A, B):
        s.a, s.b = s.code(*A), None
        opts = []
        for L, R in (B, (B[1][::-1], B[0][::-1])):
            q = s.code(L, R)
            d = q[1] - s.a[1]
            turn = -2 * math.pi * round(float(np.average(d, weights=s.a[0] + q[0])) / 2 / math.pi)
            opts.append((np.average(abs(d + turn), weights=s.a[0] + q[0]), turn, q))
        _, turn, s.b = min(opts, key=lambda q: q[0])
        s.b = (s.b[0], s.b[1] + turn, s.b[2] + turn, *s.b[3:])

    @staticmethod
    def code(L, R):
        C = (L + R) / 2
        d = np.diff(C, axis=0)
        n = np.linalg.norm(d, axis=1) + 1e-9
        ker = np.hanning(13)
        sm = lambda v: np.convolve(np.pad(v, 6, mode="edge"), ker / ker.sum(), "valid")
        fl = np.unwrap(np.arctan2(sm(d[:, 1]), sm(d[:, 0])))
        ph = np.arctan2(d[:, 1], d[:, 0])
        ph = fl + (ph - fl + math.pi) % (2 * math.pi) - math.pi
        th = np.r_[fl[0], (fl[1:] + fl[:-1]) / 2, fl[-1]]
        z = np.exp(-1j * th)
        loc = lambda e: ((e - C) @ (1, 1j)) * z
        return n, ph, th, loc(L), loc(R), C.mean(0)

    def at(s, k):
        n, ph, th, l, r, _ = (x * (1 - k) + y * k for x, y in zip(s.a, s.b))
        c = np.r_[0, np.cumsum(n * np.exp(1j * ph))]
        z = np.exp(1j * th)
        c -= c.mean()
        xy = lambda q: np.stack([q.real, q.imag], 1)
        return np.vstack([xy(c + l * z), xy(c + r * z)[::-1]])


# ---------- passagem ----------
def ranks(order, C, seed=0, near=None):
    """Quem se move primeiro, 0..1."""
    n = len(C)
    if n < 2:
        return np.zeros(n)
    if order == "random":
        v = np.random.default_rng(seed).random(n)
    elif order == "reading":
        v = np.arange(n, dtype=float)
    elif order in ("center", "edges", "near"):
        v = np.linalg.norm(C - (near if order == "near" else (C.min(0) + C.max(0)) / 2), axis=1) * (-1 if order == "edges" else 1)
    else:
        v = {"left": C[:, 0], "right": -C[:, 0], "up": C[:, 1], "down": -C[:, 1]}[order]
    return (v - v.min()) / max(np.ptp(v), 1e-9)


def share(S, T):
    """Correspondência em ordem de leitura: cada peça do lado menor recebe um grupo contíguo do maior."""
    if len(S) >= len(T):
        return [(i, min(int(i * len(T) / len(S)), len(T) - 1)) for i in range(len(S))]
    return [(j, i) for i, j in share(T, S)]


def mix(a, b, k):
    return tuple(np.asarray(a, float) * (1 - k) + np.asarray(b, float) * k)


class Part:
    """Um grupo de peças que se transforma junto."""
    def __init__(s, d, S, T, win, ctx):
        s.d, s.S, s.T, (s.a, s.b), s.ctx = d, S, T, win, ctx
        s.how = d.get("how") or ("morph" if S and T else "grow")
        if s.how not in HOWS and s.how not in ENTERS:
            raise ValueError(f"how '{s.how}' não existe; passagens: {' '.join(HOWS)}; entradas e saídas: {' '.join(ENTERS)}")
        if (s.how in HOWS) != bool(S and T):
            raise ValueError(f"'{s.how}' {'precisa de from e to' if s.how in HOWS else 'é entrada ou saída: use só to ou só from'}: {d}")
        s.mv = {k: v for k, v in d.items() if k in ("feel", "ease", "overshoot", "bounce")}
        s.stag = d.get("stagger", mo.FEEL.get(d.get("feel"), {}).get("stagger", .35))
        getattr(s, "_" + (s.how if s.how in HOWS else "show"))()

    def k(s, t, ph):
        """Progresso de cada parte com seu atraso."""
        L = s.b - s.a
        sp = L * (1 - s.stag)
        return mo.curve((t - s.a - L * s.stag * np.asarray(ph)) / sp, s.mv, sp)

    def order(s, C):
        return ranks(s.d.get("order", "left"), np.asarray(C, float), s.d.get("seed", 0), s.d.get("near"))

    # contorno em contorno ------------------------------------------------
    def _morph(s):
        S, T = s.S, s.T
        if s.d.get("match") == "near" and len(S) == len(T):  # par mais próximo em vez de ordem de leitura
            left, pairs = list(range(len(T))), []
            for i, p in enumerate(S):
                j = min(left, key=lambda j: np.linalg.norm(T[j].mid() - p.mid()))
                left.remove(j)
                pairs.append((i, j))
        else:
            pairs = share(S, T)
        st, big, few = s.d.get("cut", "voronoi"), (S if len(S) >= len(T) else T), (T if len(S) >= len(T) else S)
        s.items, by, s.grp = [], {}, []
        for i, j in pairs:
            a, b = (i, j) if len(S) >= len(T) else (j, i)
            by.setdefault(b, []).append(a)
        for b, al in by.items():
            for a, c in zip(al, cells(few[b], [big[a].mid() for a in al], st)):
                if not c.o:  # pedaço sem área: vira um ponto da peça
                    q = few[b].o[0][:1]
                    c = few[b].like([np.repeat(q, 4, 0) + [[0, 0], [.1, 0], [.1, .1], [0, .1]]], [])
                s.items.append((big[a], c) if big is S else (c, big[a]))
                s.grp.append(b)
        s.few, s.join = few, big is S
        s.ph = s.order([a.mid() for a, _ in s.items])
        s.bonds = [bond(a, b) for a, b in s.items]
        s.rank = [steady(prs) for _, _, prs in s.bonds]
        C = np.array([(x + y) / 2 for x, y, _ in s.bonds])
        s.piv = np.array(s.d.get("pivot", C.mean(0)), float)

    def road(s, i, a, b, k):
        """Caminho do centro: reto, em arco ou em órbita."""
        c = a + (b - a) * k
        if "orbit" in s.d:  # voltas ao redor do pivô
            (r0, t0), (r1, t1) = ((np.hypot(*(p - s.piv)), math.atan2(*(p - s.piv)[::-1])) for p in (a, b))
            w, q = s.d["orbit"], float(np.clip(k, 0, 1))
            t1 = t0 + (t1 - t0 + math.pi) % (2 * math.pi) - math.pi + (2 * math.pi * w if w == int(w) else 0)
            r, t = r0 + (r1 - r0) * k, t0 + (t1 - t0) * k + (0 if w == int(w) else 2 * math.pi * w * 2 * q * (1 - q))  # fração de volta: vai e devolve
            return s.piv + r * np.array([math.cos(t), math.sin(t)])
        h = s.d.get("arc", 0)
        if h:
            v = b - a
            n = np.array([-v[1], v[0]]) / max(np.linalg.norm(v), 1e-6)
            sg = (-1) ** i if s.d.get("alternate") else 1
            c = c + n * h * sg * 4 * k * (1 - k) * min(1, np.linalg.norm(v) / 200)
        return c

    def spin(s, p, k, i=0):
        a = s.d.get("spin", 0)
        if not a:
            return p
        a = math.radians(a * k if a % 360 == 0 else a * math.sin(math.pi * k) * ((-1) ** i if s.d.get("alternate") else 1))
        return p @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])

    def at_morph(s, t):
        q = s.d.get("flow", .3 if len(s.items) > 1 else 1)  # quanto cada peça se transforma em onda, em vez de inteira
        ax = {"left": (1, 0), "right": (-1, 0), "up": (0, 1), "down": (0, -1)}.get(s.d.get("order", "left"), (1, 0))
        out, whole = [], {}
        for b, ph in zip(s.grp, s.ph):  # enquanto nenhum pedaço saiu (ou quando todos chegaram), vale a peça inteira, sem emendas
            ks = s.k(t, ph * (1 - q) + q * np.linspace(0, 1, 5))
            whole.setdefault(b, []).append(bool((abs(ks - 1) <= .0005).all()) if s.join else bool((abs(ks) <= .0005).all()))
        whole = {b for b, v in whole.items() if all(v)} if t < s.b else set(s.grp)
        if t >= s.b:
            return list(s.T)
        out += [s.few[b] for b in whole]
        for i, ((A, B), (a, b, prs), ph) in enumerate(zip(s.items, s.bonds, s.ph)):
            if s.grp[i] in whole:
                continue
            kc = float(s.k(t, ph * (1 - q) + q * .5))
            ks = s.k(t, ph * (1 - q) + q * np.linspace(0, 1, 5))
            if (abs(ks) <= .0005).all() or (abs(ks - 1) <= .0005).all():  # passar do alvo (elástico) não é ter chegado
                z = (A if ks[0] < .5 else B)
                z = z.like(z.o, z.h)
                z.tag = i
                out.append(z)
                continue
            c, o, h = s.road(i, a, b, kc), [], []
            ref = np.vstack([p for p, _, _ in prs]) @ ax
            lo, sz = ref.min(), max(np.ptp(ref), 1e-6)
            for p, r, hole in prs:
                k = s.k(t, ph * (1 - q) + q * np.clip((p @ ax - lo) / sz, 0, 1))[:, None]
                (h if hole else o).append(s.spin(p * (1 - k) + r * k, kc, i) + c)
            kk = float(np.clip(kc, 0, 1))
            z = A.like(o, h, mix(A.col, B.col, float(ol.smooth(kk))))
            z.ord, z.rank = (A if kk < .5 else B).ord, s.rank[i]
            z.z, z.depth, z.tag = max(A.z, B.z), A.depth + (B.depth - A.depth) * kk, i
            out.append(z)
        return out

    # traço em traço ------------------------------------------------------
    def _thread(s):
        flip = not any(p.spine for p in s.T) and any(p.spine for p in s.S)  # linha -> letra é a mesma coisa ao contrário
        S, T = (s.T, s.S) if flip else (s.S, s.T)
        heads = [p for p in T if not p.spine]
        T = [p for p in T if p.spine] or T
        heads = [p for p in heads if p not in T]
        src = [(p, e) for p in S for e in strokes(p)]
        dst = [(p, e) for p in T for e in strokes(p)]
        if len(src) < len(dst):  # poucos traços: cada um se reparte ao comprido
            n = -(-len(dst) // len(src))
            cutup = lambda L, R, m: [(ol.resample(L[i * 95 // m:(i + 1) * 95 // m + 1], 96), ol.resample(R[i * 95 // m:(i + 1) * 95 // m + 1], 96)) for i in range(m)]
            src = [(p, e) for p, (L, R) in src for e in cutup(L, R, n)]
        s.items, by = [], {}
        for i, j in share(src, dst):
            by.setdefault(j, []).append(i)
        for j, il in by.items():
            p, (L, R) = dst[j]
            C = (L + R) / 2
            along = C[-1] - C[0]
            if np.linalg.norm(along) > 1:  # os pedaços da linha seguem a ordem das letras ao longo dela
                il = sorted(il, key=lambda i: float(((src[i][1][0] + src[i][1][1]).mean(0) / 2) @ along))
            for n, i in enumerate(il):
                a, b = n / len(il) * 95, (n + 1) / len(il) * 95
                u = np.linspace(max(0, a - (n > 0)), min(95, b + (n < len(il) - 1)), 96)  # sobra um fio, para não abrir fresta
                take = lambda e: np.stack([np.interp(u, np.arange(96), e[:, x]) for x in (0, 1)], 1)
                s.items.append((src[i][0], p, Thread(src[i][1], (take(L), take(R)))))
        s.flip, s.ph = flip, s.order([x.a[5] if not flip else x.b[5] for _, _, x in s.items])
        s.whole, s.rests, s.trims = (S, T), {}, {}
        s.heads = heads
        for p in S:
            if not p.spine:
                mine = [i for i, (A, _, _) in enumerate(s.items) if A is p]
                more, trim = leftover(p, [s.items[i][2].at(0) + s.items[i][2].a[5] for i in mine])
                s.trims.update(zip(mine, trim))
                for j, n, d in more:
                    s.rests.setdefault(mine[j], []).append((n, d))
        s.piv = np.mean([(x.a[5] + x.b[5]) / 2 for _, _, x in s.items], 0)

    def at_thread(s, t):
        ks = np.atleast_1d(s.k(t, s.ph))
        if s.flip:
            ks = 1 - ks
        if (ks <= 0).all() or t >= s.b:
            return list(s.T if t >= s.b else s.whole[0])
        out, busy = [], {}
        for (A, _, _), k in zip(s.items, ks):
            busy[id(A)] = max(busy.get(id(A), 0), k)
        for i, ((A, B, x), k) in enumerate(zip(s.items, ks)):
            if busy[id(A)] < .002:  # até começar a se mover, vale o desenho original da fonte
                if busy[id(A)] >= 0:
                    out.append(A)
                    busy[id(A)] = -1
                continue
            c = s.road(i, x.a[5], x.b[5], k)
            left = max(0, 1 - max(k, 0) / .35)
            body = s.spin(x.at(k), k, i) + c + s.trims.get(i, 0) * left
            z = A.like([body] + [body[n] + d * left for n, d in s.rests.get(i, []) if left > 0], [], mix(A.col, B.col, float(np.clip(k, 0, 1))))
            z.z, z.ord = max(A.z, B.z), (A if k < .5 else B).ord
            out.append(z)
        for p in s.heads:  # a ponta da seta brota quando a linha chega
            k = float(ol.smooth((ks.min() - .7) / .3))
            if k > .01:
                root = p.o[0][2] if p.line == "head" else p.mid()
                out.append(p.like([(q - root) * k + root for q in p.o], []))
        return out

    # papel ---------------------------------------------------------------
    FOLDS = {"arrow": lambda w, h: [((1, -1), (w - h) / math.sqrt(8) + h / math.sqrt(8)), ((1, 1), (w - h) / math.sqrt(8) + h / math.sqrt(8))],
             "corner": lambda w, h: [((1, -1), (w + h) / math.sqrt(8) - min(w, h) * .35)],
             "half": lambda w, h: [((1, 0), 0)], "gate": lambda w, h: [((1, 0), w / 4), ((-1, 0), w / 4)],
             "strip": lambda w, h: [((0, 1), h / 6), ((0, -1), h / 6)]}

    def _fold(s):
        if len(s.S) != 1 or len(s.T) != 1:
            raise ValueError("fold dobra uma peça em uma peça")
        area = lambda p: np.prod(p.box()[1] - p.box()[0]) / max(sum(abs(ol.area(q)) for q in p.o), 1)
        s.flip = area(s.T[0]) < area(s.S[0]) if "reverse" not in s.d else s.d["reverse"]  # o papel é o lado mais retangular
        A, B = (s.T[0], s.S[0]) if s.flip else (s.S[0], s.T[0])
        lo, hi = A.box()
        c = (lo + hi) / 2
        s.lines = []
        for n, d in s.FOLDS[s.d.get("crease", "arrow")](*(hi - lo)):
            n = np.array(n, float) / np.hypot(*n)
            s.lines.append((n, float(n @ c) + d))
        body = cut(A, s.lines)
        s.paper, s.end, s.ph = A, B, np.zeros(1)
        s.sub = Part({**{k: v for k, v in s.d.items() if k not in ("how", "crease")}, "how": "morph", "stagger": .3}, [body], [B], (0, 1), s.ctx)

    def at_fold(s, t):
        u = (t - s.a) / (s.b - s.a)
        if s.flip:
            u = 1 - u
        if u <= 0:
            return [s.paper]
        n, f = len(s.lines), .58
        if u < f:
            out = [s.paper]
            for j, (nv, d) in enumerate(s.lines):
                x = float(ol.smooth((u / f - j / n * .55) / (1 - (n - 1) / n * .55)))
                ph = math.pi * x
                nxt, flaps = [], []
                for p in out:
                    stay, go = cut(p, [(nv, d)]), cut(p, [(-nv, -d)])
                    if stay.o:
                        nxt.append(stay)
                    if go.o:  # a aba gira em torno do vinco: encolhe, some de perfil e volta do outro lado
                        mv = lambda q: q + np.outer((q @ nv - d) * (math.cos(ph) - 1), nv)
                        shade = math.sin(ph) * (.28 if ph < math.pi / 2 else -.22) - .10 * x * (1 - float(ol.smooth((u / f - .9) / .1)))
                        g = go.like([mv(q) for q in go.o], [mv(q) for q in go.h], mix(go.col, (0, 0, 0) if shade < 0 else (255, 255, 255), abs(shade)))
                        g.z = go.z + .01 * (j + 1)
                        flaps.append(g)
                out = nxt + flaps
            return out
        return s.sub.at_morph((u - f) / (1 - f))

    # o mesmo elemento, outra medida --------------------------------------
    def _tween(s):
        s.ph = s.order([p.mid() for p in s.S])
        s.same = len(s.S) == len(s.T) and s.S[0].word == s.T[0].word
        s.piv, s.rigid = np.mean([p.mid() for p in s.S + s.T], 0), None
        if s.same and len(s.S) > 1:  # o grupo só girou, cresceu ou andou: move-se como um corpo, sem embaralhar as letras
            A, B = (np.vstack([q[:1] for p in ps for q in p.o]) @ (1, 1j) for ps in (s.S, s.T))
            if len(A) == len(B):
                a, b = A.mean(), B.mean()
                w = ((B - b) * np.conj(A - a)).sum() / (abs(A - a) ** 2).sum()
                if abs(w * (A - a) + b - B).max() < 2:
                    s.rigid = a, b, w
        s.num = s.ctx["num"](s.S[0].el, s.T[0].el)
        if not s.num and not s.same:
            raise ValueError(f"tween em '{s.S[0].el}': texto diferente pede morph")

    def at_tween(s, t):
        if s.num:
            return s.num(float(s.k(t, .5))) if t < s.b else list(s.T)
        out = []
        if t >= s.b:
            return list(s.T)
        if s.rigid and "arc" not in s.d and "orbit" not in s.d:
            k, (a, b, w) = float(s.k(t, .5)), s.rigid
            z, c = np.exp(np.log(w + 0j) * k), a + (b - a) * k
            f = lambda q: (lambda v: np.stack([v.real, v.imag], 1))(z * (q @ (1, 1j) - a) + c)
            return [A.like([f(q) for q in A.o], [f(q) for q in A.h], mix(A.col, B.col, float(np.clip(k, 0, 1)))) for A, B in zip(s.S, s.T)]
        for i, (A, B, ph) in enumerate(zip(s.S, s.T, s.ph)):
            k = float(s.k(t, ph))
            (a0, a1), (b0, b1) = A.box(), B.box()
            c, r = s.road(i, (a0 + a1) / 2, (b0 + b1) / 2, k), max((b1 - b0).max(), 1e-6) / max((a1 - a0).max(), 1e-6)
            f = 1 + (r - 1) * k if k < 1 else 1
            base, m = (A, (a0 + a1) / 2) if k < 1 else (B, (b0 + b1) / 2)
            z = base.like([s.spin((q - m) * f, k, i) + c for q in base.o], [s.spin((q - m) * f, k, i) + c for q in base.h], mix(A.col, B.col, float(np.clip(k, 0, 1))))
            z.z = B.z
            out.append(z)
        return out

    # entradas e saídas ---------------------------------------------------
    def _show(s):
        s.ps, s.out = (s.T, False) if s.T else (s.S, True)
        unit = s.d.get("unit", "piece")
        s.keys = [(p.el, p.i if unit == "piece" else p.word if unit == "word" else p.line if unit == "line" else 0) for p in s.ps]
        ks = list(dict.fromkeys(s.keys))
        s.groups = [[p for p, k in zip(s.ps, s.keys) if k == u] for u in ks]
        s.bx = [g2.bounds(g) for g in s.groups]
        s.ph = s.order([(a + b) / 2 for a, b in s.bx])
        if s.how == "trim":
            s.st = {id(p): strokes(p) for p in s.ps}
        if s.how == "assemble":
            rng = np.random.default_rng(s.d.get("seed", 1))
            s.bits = []
            for g in s.groups:
                for p in g:
                    n = s.d.get("bits", 7)
                    X = inside(p)
                    for c in cells(p, X[rng.integers(0, len(X), n)], "voronoi"):
                        if c.o:
                            a = rng.uniform(0, 2 * math.pi)
                            s.bits.append((c, np.array([math.cos(a), math.sin(a)]) * rng.uniform(.4, 1) * s.d.get("spread", 500), rng.uniform(-2.5, 2.5)))
            s.ph = s.order([c.mid() for c, _, _ in s.bits])

    def at_show(s, t):
        W, H = s.ctx["size"]
        K = np.atleast_1d(s.k(t, s.ph))
        K = 1 - K if s.out else K
        d, out = s.d, []
        if s.how == "count":
            f = s.ctx["fps"]  # um número por quadro: subquadro com outro algarismo vira fantasma no desfoque
            k = float(np.clip(s.k(math.floor(t * f + 1e-6) / f, 0), 0, 1)) if t < s.b else 1.0
            return [] if t < s.a else s.ctx["count"](s.ps, 1 - k if s.out else k)
        if s.how == "assemble":
            if (K >= 1).all():
                return s.ps
            for (c, v, w), k in zip(s.bits, K):
                if k > .001:
                    m, r = c.mid(), w * (1 - k)
                    R = np.array([[math.cos(r), math.sin(r)], [-math.sin(r), math.cos(r)]]) * min(1, k * 1.6)
                    out.append(c.like([(q - m) @ R + m + v * (1 - k) for q in c.o], [(q - m) @ R + m + v * (1 - k) for q in c.h]))
            return out
        for g, (lo, hi), k in zip(s.groups, s.bx, K):
            k, m, sz = float(k), (lo + hi) / 2, hi - lo
            if k >= 1 - 1e-9 and s.b <= t or k == 1:
                out += g
                continue
            if k <= 1e-4 and s.how != "travel":
                continue
            side = {"left": (-1, 0), "right": (1, 0), "up": (0, -1), "down": (0, 1)}[d.get("side", {"rise": "down", "unfold": "left"}.get(s.how, "left"))]
            sv = np.array(side, float)
            move = lambda p, f: p.like([f(q) for q in p.o], [f(q) for q in p.h])
            for p in g:
                if s.how == "rise":
                    e = float(max(hi @ sv, lo @ sv)) + 4
                    p = cut(move(p, lambda q: q + sv * (abs(sz @ sv) + 12) * (1 - k)), [(sv, e)])
                elif s.how == "slice":
                    a = math.radians(d.get("angle", 20))
                    u, n = np.array([math.cos(a), -math.sin(a)]), np.array([math.sin(a), math.cos(a)])
                    pad = [(np.array(v, float), float(max(lo @ v, hi @ v)) + 3) for v in ((1, 0), (-1, 0), (0, 1), (0, -1))]
                    for sg in (1, -1):
                        h = cut(p, [(n * sg, float(n @ m) * sg)])
                        if h.o:
                            h = cut(move(h, lambda q: q + u * sg * (abs(sz @ np.abs(u)) * 1.05 + 20) * (1 - k)), pad)
                            if h.o:
                                out.append(h)
                    continue
                elif s.how == "unfold":
                    ax, hinge = np.abs(sv), m + sv * sz / 2
                    if d.get("side") is None and d.get("axis"):
                        ax, hinge = np.eye(2)[{"x": 0, "y": 1}[d["axis"]]], m
                    p = move(p, lambda q: q + (q - hinge) * ax * (k - 1))
                elif s.how == "grow":
                    c = np.array(d.get("anchor", m), float) if not isinstance(d.get("anchor"), str) else m + np.array({"bottom": (0, .5), "top": (0, -.5), "left": (-.5, 0), "right": (.5, 0)}[d["anchor"]]) * sz
                    p = move(p, lambda q: (q - c) * k + c)
                elif s.how == "iris":
                    c = np.array(d.get("anchor", m), float)
                    p = move(p, lambda q: q)
                    p.clip = [g2.arc(max(np.hypot(*(hi - c)), np.hypot(*(lo - c))) * 1.05 * k, 0, 360, c)]
                elif s.how == "wipe":
                    a = math.radians(d.get("angle", 0))
                    v = np.array([math.cos(a), math.sin(a)])
                    q = np.array([lo, hi, (lo[0], hi[1]), (hi[0], lo[1])]) @ v
                    p = cut(p, [(v, q.min() + np.ptp(q) * k)])
                elif s.how == "type":
                    if k < .5:
                        continue
                elif s.how == "travel":
                    x0, x1 = g2.bounds(s.ps)  # o grupo inteiro espera fora do quadro
                    far = np.array([x1[0] if sv[0] < 0 else W - x0[0], x1[1] if sv[1] < 0 else H - x0[1]]) + .1 * W
                    p = move(p, lambda q: q + sv * far * (1 - k))
                elif s.how == "trim":
                    st, r = s.st[id(p)], []
                    u = np.clip(k, 0, 1) * len(st)
                    for i, (L, R) in enumerate(st):
                        n = int(round(np.clip(u - i, 0, 1) * 95))
                        if n:
                            c = (L + R) / 2
                            w = 1 if p.spine else 1.4
                            r.append(np.vstack([(c + (L - c) * w)[:n + 1], (c + (R - c) * w)[:n + 1][::-1]]))
                    if not r:
                        continue
                    if p.spine:
                        p = p.like(r, [])
                    else:
                        p = p.like(p.o, p.h)
                        p.clip = r
                if p.o:
                    out.append(p)
        return out

    def at(s, t):
        r = getattr(s, "at_" + (s.how if s.how in HOWS else "show"))(t)
        if "blend" in s.d or "z" in s.d and s.a < t < s.b:
            r = [p.like(p.o, p.h) for p in r]
            for p in r:
                p.z = s.d.get("z", p.z)
                if "blend" in s.d:
                    p.wet = s
        return r


# ---------- filme ----------
class Film:
    def __init__(s, cfg, base="."):
        check_film(cfg)
        s.cfg = cfg = copy.deepcopy(cfg)
        me = s.me = cfg["meta"]
        s.W, s.H = s.size = me["resolution"]
        mo.DUR[0] = 1.0  # aqui o tempo já é em segundos
        look = cfg.get("look", {})
        s.pal = {"ink": "#1d2433", "paper": "#f6f1e7", "accent": "#e2533a", **look.get("palette", {})}
        s.type = {"title": "institucional", "text": "texto", **look.get("type", {})}
        s.dirs = tuple(os.path.normpath(os.path.join(base, d)) for d in look.get("fonts", []))
        s.words = cfg.get("narration", {}).get("words", [])
        s.states, s.defs = [], []
        for n, st in enumerate(cfg["states"]):
            s.defs.append(s.lay(st))
            s.states.append({k: s.make(e) for k, e in s.defs[-1].items()})
            for j, p in enumerate(p for ps in s.states[-1].values() for p in ps):
                p.ord = j  # quem está por cima em repouso continua por cima na passagem
        s.via = [s.passage(i) for i in range(len(s.states))]
        s.cam_keys()

    def C(s, c):
        return tuple(ImageColor.getrgb(s.pal.get(c, c))[:3]) if isinstance(c, str) else tuple(c)

    def bg(s, i):
        return s.C(cfg_bg if (cfg_bg := s.cfg["states"][i].get("bg")) else s.me.get("bg", "paper"))

    def cue(s, w):
        """'três' ou 'três:2' -> instante em que a palavra é dita."""
        if isinstance(w, (int, float)):
            return float(w)
        w, _, n = w.partition(":")
        hit = [x for x in s.words if x[0].strip(".,;:!?…\"“”()").lower() == w.lower()]
        if len(hit) < int(n or 1):
            raise ValueError(f"cue '{w}' não está na narração")
        return hit[int(n or 1) - 1][1]

    # composição ----------------------------------------------------------
    def lay(s, st):
        """Resolve arranjos (row, column, ring) e textos presos a um elemento."""
        E = {}
        for e in st["elements"]:
            if e["id"] in E:
                raise ValueError(f"estado {st.get('id')}: id '{e['id']}' repetido")
            E[e["id"]] = dict(e)
        for L in st.get("layout", []):
            kind = next(k for k in ("row", "column", "ring") if k in L)
            ids = L[kind]
            x, y, w, h = L["box"]  # centro e tamanho
            for i, k in enumerate(ids):
                if kind == "ring":
                    a = math.radians(360 * i / len(ids) + L.get("start", 0) - 90)
                    c = [x + w / 2 * math.cos(a), y + h / 2 * math.sin(a)]
                else:
                    g, tot = L.get("gap", 40), w if kind == "row" else h
                    u = (tot - g * (len(ids) - 1)) / len(ids)
                    off = -tot / 2 + u / 2 + i * (u + g)
                    step = L.get("step", 0) * (i - (len(ids) - 1) / 2)  # escada
                    c = [x + off, y + step] if kind == "row" else [x + step, y + off]
                    if "card" in E[k] and E[k]["card"] == "fill":
                        E[k]["card"] = [u, h] if kind == "row" else [w, u]
                E[k].setdefault("at", c)
        for e in E.values():
            if "on" in e:
                h = E[e["on"]]
                box = h.get("card") or h.get("tag") or h.get("size") or 100
                box = [box, box] if isinstance(box, (int, float)) else box
                pad = e.get("pad", .16)
                off = e.get("offset", [0, 0])
                e.setdefault("at", [h["at"][0] + off[0], h["at"][1] + off[1]])
                if "text" in e and "height" not in e:
                    e.setdefault("fit", [box[0] * (1 - 2 * pad), box[1] * (1 - 2 * pad)])
                e.setdefault("z", h.get("z", 0) + 1)
                if e.get("color", "auto") == "auto":
                    c = s.C(h.get("color", "ink"))
                    e["color"] = max(("ink", "paper"), key=lambda v: g2.contrast(s.C(v), c))
            e.setdefault("at", [s.W / 2, s.H / 2])
        return E

    def make(s, e):
        font = None
        if "text" in e:
            e.setdefault("role", "title")
            e["_font"] = font = g2.pick(e.get("font") or s.type.get(e["role"], e["role"]), str(e["text"]) + ("0123456789" if "count" in e else ""), s.dirs)
        elif isinstance(e.get("shape"), str) and e["shape"].startswith("glyph:"):
            e["_font"] = font = g2.pick(e.get("font") or s.type["title"], e["shape"][6:], s.dirs)
        return g2.draw(e, s.C, font)

    def find(s, i, sel):
        """'id', 'id/palavra', 'id/palavra:2', 'id#3', 'id#2-5', vários separados por vírgula."""
        out = []
        for q in str(sel).split(",") if isinstance(sel, str) else sel:
            q = q.strip()
            if q == SCREEN:
                c, z, r = s.view(i)
                p = Piece([g2.rrect(s.W / z * 1.02, s.H / z * 1.02, 0, c)], [], s.bg(i), SCREEN, SCREEN, 0, -1)
                out.append(p)
                continue
            el, _, w = q.partition("/")
            el, _, n = el.partition("#")
            ids = [k for k in s.states[i] if k == el or el.endswith("*") and k.startswith(el[:-1])]
            if not ids:
                raise ValueError(f"'{q}' não existe no estado {i}; há {' '.join(s.states[i])}")
            ps = [p for k in ids for p in s.states[i][k]]
            if w:
                w, _, m = w.partition(":")
                runs, prev = [], None
                for p in ps:
                    if p.word == w.lower():
                        if prev is None or p.i != prev + 1:
                            runs.append([])
                        runs[-1].append(p)
                        prev = p.i
                if not runs:
                    raise ValueError(f"palavra '{w}' não está em '{el}' (estado {i})")
                ps = runs[int(m) - 1] if m else sum(runs, [])
            if n:
                a, _, b = n.partition("-")
                ps = ps[int(a):int(b or a) + 1]
            out += ps
        return out

    # passagens -----------------------------------------------------------
    def passage(s, i):
        v = s.cfg["states"][i].get("via")
        if not v:
            if i:
                raise ValueError(f"estado {i}: falta `via`, que diz como ele nasce do anterior")
            return None
        if "window" in v:
            a, b = v["window"]
        else:
            b = s.cue(v["cue"]) + v.get("lag", 0)
            a = b - v.get("dur", 1)
        r = {"a": a, "b": b, "d": v, "parts": [], "through": None}
        if i and s.via_end(i - 1) > a + 1e-6:
            raise ValueError(f"estado {i}: a passagem começa em {a:.2f}s, antes de o estado anterior ficar pronto ({s.via_end(i - 1):.2f}s)")
        s._ends = {**getattr(s, "_ends", {}), i: b}
        if "through" in v:
            r["through"] = s.find(i - 1, v["through"])[0]
            return r
        old = [p for ps in s.states[i - 1].values() for p in ps] if i else []
        new = [p for ps in s.states[i].values() for p in ps]
        used = set()

        def ctx(da, db):
            return {"size": s.size, "fps": s.me["fps"], "count": lambda ps, k: s.ticker(i, ps, k), "num": lambda x, y: s.blendnum(i, x, y)}

        def window(d):
            if "cue" in d:
                e = s.cue(d["cue"]) + d.get("lag", 0)
                w = (e - d.get("dur", min(1, b - a)), e)
            else:
                x, y = d.get("win", [0, 1])
                w = (a + (b - a) * x, a + (b - a) * y)
            if w[0] < a - .02 or w[1] > b + .02:
                raise ValueError(f"estado {i}: a parte {d.get('from')} -> {d.get('to')} vai de {w[0]:.2f} a {w[1]:.2f}s, fora da passagem {a:.2f}-{b:.2f}s")
            return max(w[0], a), min(w[1], b)
        for d in v.get("parts", []):
            S = [p for p in s.find(i - 1, d["from"]) if id(p) not in used] if "from" in d else []
            T = [p for p in s.find(i, d["to"]) if id(p) not in used] if "to" in d else []
            if d.get("from") and not S or d.get("to") and not T:
                raise ValueError(f"estado {i}: {d.get('from')} -> {d.get('to')} não sobrou peça livre")
            used |= {id(p) for p in S + T}
            r["parts"].append(Part(d, S, T, window(d), ctx(i - 1, i)))
        for k in s.states[i]:  # mesmo id nos dois lados: continua em cena, mudando só o que mudou
            S = [p for p in (s.states[i - 1].get(k, []) if i else []) if id(p) not in used]
            T = [p for p in s.states[i][k] if id(p) not in used]
            if S and T:
                e0, e1 = s.defs[i - 1][k], s.defs[i][k]
                same = len(S) == len(T) and all(len(x.o) == len(y.o) and all(np.shape(m) == np.shape(n) and np.allclose(m, n, atol=.01) for m, n in zip(x.o, y.o)) and x.col == y.col for x, y in zip(S, T))
                how = "tween" if s.blendnum(i, k, k) or "text" in e0 and e0.get("text") == e1.get("text") and len(S) == len(T) else "morph"
                used |= {id(p) for p in S + T}
                if same:
                    r.setdefault("still", []).extend(T)
                else:
                    r["parts"].append(Part({"how": how, "feel": "plastic", "stagger": 0, "auto": True, **s.defs[i][k].get("change", {})}, S, T, window(s.defs[i][k].get("change", {})), ctx(i - 1, i)))
        r["lost"] = [p for p in old if id(p) not in used]
        r["born"] = [p for p in new if id(p) not in used]
        return r

    def via_end(s, i):
        return s._ends.get(i, 0) if hasattr(s, "_ends") else 0

    def blendnum(s, i, ka, kb):
        """Elemento com as mesmas medidas numéricas: interpola as medidas e redesenha (arco continua arco, barra continua barra)."""
        if i == 0:
            return None
        A, B = s.defs[i - 1].get(ka), s.defs[i].get(kb)
        if not A or not B or "text" in A or "text" in B:
            return None
        ka_, kb_ = (next((k for k in g2.KINDS if k in e), None) for e in (A, B))
        if ka_ != kb_ or ka_ in ("icon", "shape"):
            return None
        num = lambda v: isinstance(v, (int, float)) and not isinstance(v, bool)
        flat = lambda v: np.shape(v) if isinstance(v, (list, tuple)) else ()
        keys = [k for k in {**A, **B} if k not in ("id", "color", "accent", "track", "header", "change", "on", "pad", "offset") and A.get(k) != B.get(k)]
        for k in keys:
            if not ((num(A.get(k, 0)) and num(B.get(k, 0))) or (flat(A.get(k)) == flat(B.get(k)) != ())):
                return None

        def at(k):
            e = dict(B)
            for q in keys:
                e[q] = (np.asarray(A.get(q, 0), float) * (1 - k) + np.asarray(B.get(q, 0), float) * k)
                e[q] = float(e[q]) if e[q].ndim == 0 else e[q].tolist()
            ps = g2.draw(e, s.C)
            kk = float(np.clip(k, 0, 1))
            for p, x, y in zip(ps, s.states[i - 1][ka], s.states[i][kb]):
                p.col = mix(x.col, y.col, kk)
            return ps
        return at

    def ticker(s, i, ps, k):
        e = dict(s.defs[i][ps[0].el])
        c = e["count"]
        v = c.get("from", 0) + (c["to"] - c.get("from", 0)) * k
        txt = f"{v:.{c.get('digits', 0)}f}".replace(".", ",")
        now = c.get("prefix", "") + txt + c.get("suffix", "")
        lo, hi = g2.bounds(ps)
        return g2.draw({**{q: x for q, x in e.items() if q != "fit"}, "text": now, "height": s.capheight(e), "anchor": "right", "at": [hi[0], e["at"][1]]}, s.C, e["_font"]) if k < 1 else ps  # a unidade fica parada

    @functools.lru_cache(256)
    def _cap(s, key):
        e = json.loads(key)
        return g2.text(e, e["_font"], (0, 0, 0))[1]

    def capheight(s, e):
        return s._cap(json.dumps({k: v for k, v in e.items() if k not in ("color", "words", "change")}, sort_keys=True))

    # câmera --------------------------------------------------------------
    def cam(s, i, key="cam"):
        c = s.cfg["states"][i].get(key) or {}
        z, at, r = c.get("zoom", 1), c.get("center", [s.W / 2, s.H / 2]), c.get("roll", 0)
        if "on" in c:
            lo, hi = g2.bounds(s.find(i, c["on"]))
            at = list((lo + hi) / 2)
            if "fill" in c:
                z = c["fill"] * min(s.W / (hi - lo)[0], s.H / (hi - lo)[1])
        return [*at, math.log(z), math.radians(r)]

    def cam_keys(s):
        K = []
        for i in range(len(s.states)):
            a = s.via[i]["b"] if s.via[i] else 0
            b = s.via[i + 1]["a"] if i + 1 < len(s.states) else s.me["duration"]
            if i == 0 and s.via[0]:
                K.append((0, s.cam(0)))
            K.append((a, s.cam(i)))
            if "cam_to" in s.cfg["states"][i]:
                K.append((b, s.cam(i, "cam_to")))
            elif b - a > .05:
                K.append((b, s.cam(i)))
        s.K = [k for n, k in enumerate(K) if not n or k[0] > K[n - 1][0] + 1e-6]
        s.KT, s.KV = np.array([k[0] for k in s.K]), np.array([k[1] for k in s.K])

    def view(s, i):
        c = s.cam(i)
        return np.array(c[:2]), math.exp(c[2]), c[3]

    def camera(s, t):
        v = mo.path(s.KT, s.KV, t)
        c, z, r = v[:2].copy(), math.exp(v[2]), v[3]
        for x in s.via:  # acompanhar uma peça durante a passagem
            if x and x["d"].get("follow") is not None and x["a"] < t < x["b"]:
                u = (t - x["a"]) / (x["b"] - x["a"])
                e = float(ol.smooth(min(u, 1 - u) / .35))
                q, C = x["parts"][x["d"]["follow"]], []
                for w in np.linspace(-.12, .12, 7):  # centro da caixa, com folga no tempo: a média das peças pula quando o número delas muda
                    ps = [p for p in q.at(min(max(t + w, x["a"]), x["b"])) if p.o]
                    if ps:
                        C.append(sum(g2.bounds(ps)) / 2)
                if C:
                    c += (np.mean(C, 0) - c) * e
        return c, z, r

    # quadro --------------------------------------------------------------
    def where(s, t):
        """(estado, passagem em curso ou None)"""
        for i in range(len(s.via) - 1, -1, -1):
            v = s.via[i]
            if v is None or t >= v["b"]:
                return i, None
            if t >= v["a"]:
                return i, v
        return -1, None

    def accents(s, i, t, ps):
        """Ênfases em repouso: a palavra dita cresce, pula, inclina ou treme e volta exata."""
        for a in s.cfg["states"][i].get("accents", []):
            t0, D = s.cue(a["cue"]), a.get("dur", .6)
            u = (t - t0 + a.get("lead", .12)) / D
            if not 0 < u < 1:
                continue
            hit = {id(p) for p in s.find(i, a["on"])}
            grp = [p for p in ps if id(p) in hit]
            lo, hi = g2.bounds(grp)
            c, e, kind, am = (lo + hi) / 2, math.sin(math.pi * float(ol.smooth(u))) ** 2, a.get("kind", "grow"), a.get("amount")
            new = {}
            for n, p in enumerate(sorted(grp, key=lambda p: p.mid()[0])):
                if kind == "grow":
                    f = lambda q: (q - c) * (1 + (am or .22) * e) + c
                elif kind == "tilt":
                    th = math.radians(am or 8) * e
                    R = np.array([[math.cos(th), math.sin(th)], [-math.sin(th), math.cos(th)]])
                    f = lambda q: (q - c) @ R + c
                elif kind == "hop":
                    x = np.clip((u - .5 * n / max(len(grp), 1)) / .5, 0, 1)
                    f = lambda q: q - (0, (am or 40) * 4 * x * (1 - x))
                elif kind == "shake":
                    f = lambda q: q + ((am or 10) * math.sin(u * D * 2 * math.pi * 7) * (1 - u) ** 2 * min(1, u * 12), 0)
                elif kind == "wave":
                    f = lambda q: q + np.stack([0 * q[:, 0], (am or 14) * e * np.sin((q[:, 0] - lo[0]) / max(hi[0] - lo[0], 1) * 2 * math.pi - u * 9)], 1)
                else:
                    raise ValueError(f"accent '{kind}' não existe; use grow tilt hop shake wave")
                new[id(p)] = p.like([f(q) for q in p.o], [f(q) for q in p.h], mix(p.col, s.C(a["color"]), min(1, 1.6 * e)) if "color" in a else None)
            ps = [new.get(id(p), p) for p in ps]
        return ps

    def rest(s, i, t):
        return s.accents(i, t, [p for ps in s.states[i].values() for p in ps])

    def scene(s, t):
        """(peças, cor de fundo, travessia) no instante t."""
        i, v = s.where(t)
        if i < 0:
            return [], s.bg(0), None
        if v is None:
            return s.rest(i, t), s.bg(i), None
        if v["through"]:
            return s.rest(i - 1, t), s.bg(i - 1), v
        ps, bg = list(v.get("still", [])), s.bg(i)
        for q in v["parts"]:
            ps += q.at(t)
        frm, to = (any(p.el == SCREEN for q in v["parts"] for p in x) for x in (sum([q.S for q in v["parts"]], []), sum([q.T for q in v["parts"]], [])))
        if to:  # uma peça cresce até ser o novo fundo
            bg = s.bg(i - 1) if t < v["b"] else bg
        elif not frm and i:
            bg = mix(s.bg(i - 1), bg, float(ol.smooth((t - v["a"]) / (v["b"] - v["a"]))))
        u = (t - v["a"]) / (v["b"] - v["a"])  # sem correspondência declarada: some ou surge por escala, e a auditoria acusa
        for p in v["lost"] + v["born"]:
            k = float(ol.smooth(1 - u / .4 if p in v["lost"] else (u - .6) / .4))
            if k > .01:
                ps.append(p.like([(q - p.mid()) * k + p.mid() for q in p.o], [(q - p.mid()) * k + p.mid() for q in p.h]))
        return ps, bg, None

    def xf(s, cam, S, depth):
        c, z, r = cam
        z, c0 = z ** depth, np.array([s.W / 2, s.H / 2])
        c = c0 + (c - c0) * depth
        R = np.array([[math.cos(r), math.sin(r)], [-math.sin(r), math.cos(r)]])
        return lambda p: (p - c) @ R * z * S + c0 * S

    def lay_down(s, ps, bg, cam, S):
        size = (round(s.W * S), round(s.H * S))
        im = Image.new("RGB", size, tuple(int(round(v)) for v in bg))
        d = ImageDraw.Draw(im)
        wet, last = {}, {}
        order = sorted(ps, key=lambda p: (p.z, p.ord))
        for p in order:
            if getattr(p, "wet", None):
                last[id(p.wet)] = p
        for p in order:
            X = s.xf(cam, S, p.depth)
            o, h = [X(q) for q in p.o if len(q) > 2], [X(q) for q in p.h if len(q) > 2]
            if not o:
                continue
            lo, hi = np.min([q.min(0) for q in o], 0), np.max([q.max(0) for q in o], 0)
            if (hi < 0).any() or (lo > size).any() or (hi - lo).max() < .4:
                continue
            col, w = tuple(int(round(min(255, max(0, v)))) for v in p.col), getattr(p, "wet", None)
            if not h and not p.clip and not w:
                for q in o:
                    d.polygon([tuple(v) for v in q], fill=col)
                continue
            a = np.zeros(2, int) if w else np.maximum(np.floor(lo).astype(int) - 2, 0)
            b = np.array(size) if w else np.minimum(np.ceil(hi).astype(int) + 3, size)
            if (b <= a).any():
                continue
            m = Image.new("L", tuple(int(v) for v in b - a))
            md = ImageDraw.Draw(m)
            for q, v in g2.nest(o, h, p.rank):
                md.polygon([tuple(x) for x in q - a], fill=v)
            if p.clip:
                k = Image.new("L", m.size)
                kd = ImageDraw.Draw(k)
                for q in p.clip:
                    kd.polygon([tuple(x) for x in X(q) - a], fill=255)
                m = ImageChops.multiply(m, k)
            if w:  # as peças do grupo se fundem como líquido
                wet.setdefault(id(w), []).append((m, col))
                if last[id(w)] is p:
                    from sequence2d import pour
                    pour(im, {"window": [w.a, w.b], "fade": (w.b - w.a) * .22, **{x: w.d[x] for x in ("blend", "shine", "shine_size") if x in w.d}}, {}, wet[id(w)], X, s.now, cam[1] * S)
            else:
                im.paste(col, (int(a[0]), int(a[1])), m)
        return im

    def frame(s, t, scale=1.0):
        s.now, S = t, scale * 2
        ps, bg, v = s.scene(t)
        cam = s.camera(t)
        if not v:
            return s.lay_down(ps, bg, cam, S)
        # travessia: a câmera entra pela letra (ou forma) e o próximo mundo já está do outro lado
        i, u = s.via.index(v), (t - v["a"]) / (v["b"] - v["a"])
        p, hole = v["through"], v["d"].get("mode", "hole") == "hole" and v["through"].h
        core = v["d"].get("mode") == "core"  # a menor ilha da forma: o centro do alvo, o pingo do i
        port = max(p.h, key=lambda q: abs(ol.area(q))) if hole else (min if core else max)(p.o, key=lambda q: abs(ol.area(q)))
        X = inside(Piece([port], [] if hole or core else p.h), 60)  # ponto mais folgado do vão: é por onde se passa
        edge = np.vstack([ol.resample(q, 200, True) for q in ([port] if hole or core else p.o + p.h)])
        far = np.sqrt(((X[:, None] - edge[None]) ** 2).sum(-1)).min(1)
        c1, r1 = X[far.argmax()], far.max()
        c0, z0, r0 = s.camera(v["a"])
        zz = math.hypot(s.W, s.H) / 2 / r1 * 1.12
        k = float(ol.smooth(u))
        z = math.exp(math.log(z0) + math.log(zz / z0) * k)
        w = (1 / z0 - 1 / z) / (1 / z0 - 1 / zz)  # o alvo caminha em linha reta na tela enquanto a escala cresce
        A = (c0 + (c1 - c0) * w, z, r0 + math.radians(v["d"].get("twist", 0)) * k)
        im = s.lay_down(ps, bg, A, S)
        cb, zb, rb = s.view(i)
        f = .35 + .65 * float(1 - (1 - min(u * 1.0, 1)) ** 3)
        nx = s.lay_down(s.rest(i, t), s.bg(i), (cb, zb * f, rb), S)
        m = Image.new("L", im.size)
        md = ImageDraw.Draw(m)
        T = s.xf(A, S, p.depth)
        for q, val in ([(port, 255)] if hole or core else g2.nest(p.o, p.h)):
            md.polygon([tuple(x) for x in T(q)], fill=val)
        if u < (op := v["d"].get("open", .3)):  # a passagem se abre de dentro para fora, em vez de trocar o desenho de uma vez
            q = T(np.array([c1]))[0]
            ir = Image.new("L", im.size)
            ImageDraw.Draw(ir).polygon([tuple(x) for x in (np.vstack([T(e) for e in ([port] if hole or core else p.o)]) - q) * float(ol.smooth(u / op)) + q], fill=255)
            m = ImageChops.multiply(m, ir)
        im.paste(nx, mask=m)
        return im

    def render(s, f, scale=1.0):
        fps, n = s.me["fps"], s.me.get("blur", 1)
        if s.me.get("on_twos"):
            f = f // 2 * 2
        acc, (i, v) = 0, s.where(f / fps)
        c0, c1 = s.camera(f / fps), s.camera((f + .5) / fps)
        still = i >= 0 and v is None and s.where((f + .5) / fps)[1] is None and np.allclose(np.r_[c0[0], c0[1:]], np.r_[c1[0], c1[1:]], atol=1e-6)
        if still and not s.cfg["states"][i].get("accents"):  # nada se move: um desenho basta, e ele serve até algo mudar
            key = (i, round(float(c0[1]), 6), scale)
            if getattr(s, "_held", (None,))[0] == key:
                return s._held[1].copy()
            n = 1
        for j in range(n):
            acc = acc + np.asarray(s.frame((f + .5 * j / n) / fps, scale), np.float32)
        im = Image.fromarray((acc / n + .5).astype(np.uint8))
        im = im.resize((round(s.W * scale), round(s.H * scale)), Image.LANCZOS)
        if still and n == 1:
            s._held = ((i, round(float(c0[1]), 6), scale), im.copy())
        return im


def load(path):
    cfg = json.load(open(path))
    return Film(cfg, os.path.dirname(os.path.abspath(path)))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film")
    ap.add_argument("--out", default="frames2d")
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--frames", default="all")
    ap.add_argument("--shard", default="0/1")
    ap.add_argument("--sheet", help="em vez de quadros, uma folha com o começo, o meio e o fim de cada passagem")
    a = ap.parse_args()
    F = load(a.film)
    n = round(F.me["fps"] * F.me["duration"])
    if a.sheet:
        T = [0] if F.via[0] is None else []
        for i, v in enumerate(F.via):
            T += [v["a"] + (v["b"] - v["a"]) * u for u in (.15, .35, .5, .65, .85)] if v else []
            T += [(v["b"] if v else 0) + .05]
        ims = [F.render(int(min(t * F.me["fps"], n - 1)), .25) for t in T]
        w, h = ims[0].size
        im = Image.new("RGB", ((w + 6) * 6, (h + 6) * -(-len(ims) // 6)), "#888888")
        for k, q in enumerate(ims):
            im.paste(q, (k % 6 * (w + 6), k // 6 * (h + 6)))
        im.save(a.sheet)
        return
    os.makedirs(a.out, exist_ok=True)
    i, m = map(int, a.shard.split("/"))
    for f in (range(n) if a.frames == "all" else map(int, a.frames.split(",")))[i::m] if a.frames == "all" else list(map(int, a.frames.split(",")))[i::m]:
        F.render(f, a.scale).save(f"{a.out}/{f:05d}.png")


if __name__ == "__main__":
    main()
