#!/usr/bin/env python3
"""Vocabulário gráfico 2D: texto de qualquer fonte e elementos (card, botão, etiqueta, gráfico, tabela, seta, ícone) como peças de contorno.
  python graphics2d.py icons --out folha.png | fonts [--tone impacto] [--text "Ação"]
Tudo vira a mesma matéria (contornos em pixels), por isso qualquer coisa pode virar qualquer outra em kinetic2d.py."""
import argparse, functools, glob, json, math, os, subprocess, sys
import numpy as np
from PIL import Image, ImageColor, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol


class Piece:
    """Um pedaço de matéria gráfica: contornos externos, furos, cor. `spine`: linha central e largura, quando é traço."""
    def __init__(s, o, h=(), col=(0, 0, 0), el="", word="", i=0, z=0.0, depth=1.0, spine=None, line=0):
        s.o, s.h, s.col, s.el, s.word, s.i, s.z, s.depth, s.spine, s.line = list(o), list(h), tuple(col), el, word, i, z, depth, spine, line
        s.clip, s.ord, s.tag, s.rank = None, 0, None, None

    def like(s, o, h, col=None):
        q = Piece(o, h, s.col if col is None else col, s.el, s.word, s.i, s.z, s.depth, None, s.line)
        q.clip, q.ord = s.clip, s.ord
        return q

    def box(s):
        p = np.vstack(s.o)
        return p.min(0), p.max(0)

    def mid(s):
        a, b = s.box()
        return (a + b) / 2


def nest(o, h, rank=None):
    """Ordem de pintura: do maior contorno para o menor, porque pode haver ilha dentro de furo. `rank`: ordem fixa durante uma transformação."""
    if rank is not None and len(rank) == len(o) + len(h):
        return [c for _, c in sorted(zip(rank, [(q, 255) for q in o] + [(q, 0) for q in h]), key=lambda x: x[0])]
    return sorted([(q, 255) for q in o] + [(q, 0) for q in h], key=lambda c: -abs(ol.area(c[0])))


def bounds(ps):
    b = [p.box() for p in ps if p.o]
    return np.min([x[0] for x in b], 0), np.max([x[1] for x in b], 0)


# ---------- fontes ----------
TONES = {  # tom da mensagem -> famílias na ordem de preferência; usa a primeira que existir e cobrir o texto
    "impacto": ["Barlow Condensed:ExtraBold", "Barlow Condensed:Bold", "Inter Display:Black", "Inter:Black", "DejaVu Sans:Bold"],
    "institucional": ["Inter Display:SemiBold", "Inter:SemiBold", "Carlito:Bold", "Liberation Sans:Bold", "DejaVu Sans:Bold"],
    "texto": ["Inter:Medium", "Carlito:Regular", "Liberation Sans:Regular", "DejaVu Sans:Book"],
    "editorial": ["Caladea:Bold", "Bitstream Charter:Bold", "Liberation Serif:Bold", "DejaVu Serif:Bold"],
    "editorial-texto": ["Caladea:Regular", "Liberation Serif:Regular", "DejaVu Serif:Book"],
    "tecnico": ["JetBrains Mono:Bold", "DejaVu Sans Mono:Bold", "Liberation Mono:Bold"],
    "humano": ["Kaushan Script:Regular", "Kalam:Bold", "Caladea:Bold Italic"],
    "caderno": ["Kalam:Bold", "Kalam:Regular", "Caladea:Italic"],
    "leve": ["Inter Display:Light", "Inter:Light", "Liberation Sans:Regular"],
}


@functools.lru_cache(8)
def library(extra=()):
    """{'família:estilo': arquivo} do sistema e das pastas extras (ttf, otf, woff2)."""
    out = {}
    files = [f for d in extra for f in sorted(glob.glob(os.path.join(d, "**", "*"), recursive=True)) if f.lower().endswith((".ttf", ".otf", ".woff2"))]
    try:
        files += sorted(x.split(":")[0] for x in subprocess.run(["fc-list", ":", "file"], capture_output=True, text=True).stdout.splitlines())
    except OSError:
        pass
    for f in files:
        try:
            a, b = ImageFont.truetype(f, 20).getname()
        except OSError:
            continue
        for k in ((a, b), (a.replace(" " + (b or ""), ""), b)):
            out.setdefault(f"{k[0]}:{k[1]}".lower(), f)
        for w in ("ExtraBold", "SemiBold", "Black", "Medium", "Light", "Bold"):  # família que traz o peso no nome
            if a and a.endswith(" " + w):
                out.setdefault(f"{a[:-len(w) - 1]}:{w}{'' if b == 'Regular' else ' ' + b}".lower(), f)
                break
    return out


@functools.lru_cache(4096)
def has(font, ch):
    f = ImageFont.truetype(font, 60)
    return ch.isspace() or bytes(f.getmask(ch)) != bytes(f.getmask("\U0010fffe")) and f.getmask(ch).getbbox() is not None


def pick(spec, text="", extra=()):
    """spec: caminho, 'Família:Estilo' ou um tom de TONES. Só devolve fonte que tem todas as letras do texto."""
    if os.path.exists(spec):
        miss = [c for c in set(text) if not has(spec, c)]
        if miss:
            raise ValueError(f"{os.path.basename(spec)} não tem {''.join(sorted(miss))}")
        return spec
    lib = library(tuple(extra))
    for name in TONES.get(spec, [spec]):
        fam, _, sty = name.lower().partition(":")
        hits = [lib[k] for k in (name.lower(), f"{fam}:{sty} italic", f"{fam}:regular") if k in lib]
        for f in hits:
            if all(has(f, c) for c in set(text)):
                return f
    raise ValueError(f"nenhuma fonte para '{spec}' com as letras de '{text[:30]}'; tons: {' '.join(TONES)}")


# ---------- texto ----------
EM = 800


@functools.lru_cache(256)
def face(font, axes=None):
    f = ImageFont.truetype(font, EM)
    if axes:  # fonte variável: valores dos eixos na ordem de font.get_variation_axes()
        f.set_variation_by_axes(list(axes))
    return f


@functools.lru_cache(4096)
def glyph(font, axes, ch):
    """Contornos em frações de em, origem na linha de base."""
    f = face(font, axes)
    b = f.getbbox(ch, anchor="ls")
    if b[2] <= b[0] or b[3] <= b[1]:
        return (), ()
    im = Image.new("L", (b[2] - b[0] + 24, b[3] - b[1] + 24))
    ImageDraw.Draw(im).text((12 - b[0], 12 - b[1]), ch, font=f, fill=255, anchor="ls")
    cs = [(c + (b[0] - 11.5, b[1] - 11.5)) / EM for c in ol.contours(np.asarray(im) > 127)]
    cs = [c for c in cs if abs(ol.area(c)) > 2e-6]
    s = np.sign(ol.area(cs[0]))
    return tuple(c for c in cs if np.sign(ol.area(c)) == s), tuple(c for c in cs if np.sign(ol.area(c)) != s)


@functools.lru_cache(256)
def cap(font, axes=None):
    b = face(font, axes).getbbox("H", anchor="ls")
    return -b[1] / EM


def width(font, axes, s, track):
    return face(font, axes).getlength(s) / EM + track * max(len(s) - 1, 0)


def breaks(ws, space, n):
    """Quebra em n linhas com a linha mais longa o mais curta possível."""
    m = len(ws)
    W = lambda i, j: sum(ws[i:j]) + space * (j - i - 1)
    D = [[math.inf] * (m + 1) for _ in range(n + 1)]
    B = [[0] * (m + 1) for _ in range(n + 1)]
    D[0][0] = 0
    for k in range(1, n + 1):
        for j in range(k, m + 1):
            for i in range(k - 1, j):
                v = max(D[k - 1][i], W(i, j))
                if v < D[k][j] - 1e-9:
                    D[k][j], B[k][j] = v, i
    out, j = [], m
    for k in range(n, 0, -1):
        out.append((B[k][j], j))
        j = B[k][j]
    return D[n][m], out[::-1]


def text(e, font, col):
    """`height`: altura da maiúscula. `fit: [w, h]`: maior corpo que cabe, com linhas equilibradas."""
    axes, track, lead = tuple(e["axes"]) if e.get("axes") else None, e.get("tracking", 0), e.get("leading", 1.22)
    C = cap(font, axes)
    rows = [r.split() for r in str(e["text"]).split("\n")]
    sp = width(font, axes, " ", 0) + track
    ws = [[width(font, axes, w, track) for w in r] for r in rows]
    if "fit" in e:
        fw, fh = e["fit"]
        opts = []
        for n in range(1, max(map(len, rows)) + 1):
            br = [breaks(q, sp, min(n, len(q))) for q in ws]
            tot = sum(len(b[1]) for b in br)
            opts.append((min(fw / max(b[0] for b in br), fh / (C + (tot - 1) * lead)), [b[1] for b in br]))
        em, br = max(opts, key=lambda q: q[0])
        em = min(em, e.get("height", 1e9) / C)
        if "height" in e:  # teto dado: menos linhas que ainda permitam esse corpo
            br = next(b for s, b in opts if s >= em - 1e-9)
    else:
        em = e["height"] / C
        br = []
        for q in ws:
            n = next((n for n in range(1, len(q) + 1) if breaks(q, sp, n)[0] * em <= e["wrap"]), len(q)) if "wrap" in e else 1
            br.append(breaks(q, sp, n)[1])
    lines = [(r[i:j], q[i:j]) for r, q, b in zip(rows, ws, br) for i, j in b]
    full = [sum(q) + sp * (len(q) - 1) for _, q in lines]
    wide, al = max(full), e.get("align", "center")
    x0 = e["at"][0] - {"left": 0, "center": .5, "right": 1}[e.get("anchor", "center")] * wide * em
    top = e["at"][1] - (C + (len(lines) - 1) * lead) * em / 2
    out, n = [], 0
    f = face(font, axes)
    colors = e.get("words", {})  # cor por palavra
    for k, ((wd, q), L) in enumerate(zip(lines, full)):
        x, y = x0 + {"left": 0, "center": .5, "right": 1}[al] * (wide - L) * em, top + (C + k * lead) * em
        for w, wl in zip(wd, q):
            bare = w.strip(".,;:!?…()\"“”'").lower()
            for i, ch in enumerate(w):
                o, h = glyph(font, axes, ch)
                if o:
                    at = np.array([x + ((f.getlength(w[:i + 1]) - f.getlength(ch)) / EM + track * i) * em, y])
                    p = Piece([c * em + at for c in o], [c * em + at for c in h], colors.get(bare, col), e["id"], bare, n, line=k)
                    out.append(p)
                    n += 1
            x += (wl + sp) * em
    return out, em * C


# ---------- formas ----------
def rrect(w, h, r=0, c=(0, 0)):
    r = min(r, w / 2, h / 2)
    q = []
    for sx, sy, a in ((1, -1, -90), (1, 1, 0), (-1, 1, 90), (-1, -1, 180)):
        th = np.radians(np.linspace(a, a + 90, 13 if r > 0 else 1))
        q.append(np.stack([sx * (w / 2 - r) + r * np.cos(th), sy * (h / 2 - r) + r * np.sin(th)], 1) if r > 0 else np.array([[sx * w / 2, sy * h / 2]], float))
    return np.vstack(q) + c


def ribbon(p, w, taper=None):
    """Fita de largura w ao longo de p; taper: multiplicador da largura ao longo do traço."""
    p = np.asarray(p, float)
    d = np.gradient(p, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-9
    n = np.stack([-d[:, 1], d[:, 0]], 1) * w / 2
    if len(p) > 2:  # quina: mantém a largura
        a = np.diff(p, axis=0)
        a /= np.linalg.norm(a, axis=1, keepdims=True) + 1e-9
        cs = np.clip((a[1:] * a[:-1]).sum(1), -1, 1)
        n[1:-1] *= (1 / np.maximum(np.sqrt((1 + cs) / 2), .5))[:, None]
    if taper is not None:
        n = n * np.asarray(taper)[:, None]
    return np.vstack([p + n, (p - n)[::-1]])


def curve_through(p, n=80):
    p = np.asarray(p, float)
    if len(p) < 3:
        return ol.resample(p, n)
    q = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, 24, endpoint=False)[:, None]
    seg = [.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3) for a, b, c, d in zip(q, q[1:], q[2:], q[3:])]
    return ol.resample(np.vstack(seg + [p[-1:]]), n)


def arc(r, a0, a1, c=(0, 0), n=120):
    """Graus, 0 no topo, sentido horário."""
    th = np.radians(np.linspace(a0, a1, n) - 90)
    return np.stack([np.cos(th), np.sin(th)], 1) * r + c


# l linha, a arco, p polígono, c disco, r retângulo; maiúscula apaga. Quadro 0..100.
ICONS = {
    "check": [("l", [(14, 54), (39, 78), (87, 24)], 15)],
    "x": [("l", [(20, 20), (80, 80)], 15), ("l", [(80, 20), (20, 80)], 15)],
    "clock": [("a", 50, 50, 41, 0, 360, 10), ("l", [(50, 27), (50, 52), (67, 62)], 9)],
    "lock": [("a", 50, 38, 21, -90, 90, 11), ("l", [(29, 38), (29, 52)], 11), ("l", [(71, 38), (71, 52)], 11), ("r", 16, 46, 84, 94, 9), ("C", 50, 66, 8), ("L", [(50, 68), (50, 80)], 7)],
    "unlock": [("a", 50, 32, 21, -90, 90, 11), ("l", [(29, 32), (29, 52)], 11), ("r", 16, 46, 84, 94, 9), ("C", 50, 66, 8), ("L", [(50, 68), (50, 80)], 7)],
    "target": [("a", 50, 50, 41, 0, 360, 10), ("a", 50, 50, 21, 0, 360, 9), ("c", 50, 50, 7)],
    "star": [("p", [(50 + r * math.sin(math.pi * i / 5), 53 - r * math.cos(math.pi * i / 5)) for i in range(10) for r in [48 if i % 2 == 0 else 21]])],
    "bulb": [("c", 50, 38, 32), ("p", [(33, 60), (67, 60), (63, 76), (37, 76)]), ("r", 36, 80, 64, 86, 3), ("r", 41, 89, 59, 95, 3)],
    "book": [("p", [(6, 20), (28, 15), (47, 23), (47, 87), (28, 79), (6, 84)]), ("p", [(94, 20), (72, 15), (53, 23), (53, 87), (72, 79), (94, 84)])],
    "person": [("c", 50, 27, 20), ("e", 14, 54, 86, 134), ("X", 0, 94, 100, 140)],
    "people": [("c", 32, 32, 15), ("e", 6, 53, 58, 115), ("c", 70, 32, 15), ("e", 44, 53, 96, 115), ("L", [(57, 50), (57, 100)], 5), ("X", 0, 90, 100, 140)],
    "doc": [("p", [(20, 5), (61, 5), (82, 26), (82, 95), (20, 95)]), ("L", [(33, 44), (69, 44)], 6), ("L", [(33, 59), (69, 59)], 6), ("L", [(33, 74), (56, 74)], 6)],
    "search": [("a", 41, 41, 29, 0, 360, 11), ("l", [(63, 63), (88, 88)], 14)],
    "calendar": [("r", 9, 16, 91, 92, 9), ("R", 18, 40, 82, 83, 3), ("l", [(31, 8), (31, 24)], 9), ("l", [(69, 8), (69, 24)], 9), ("r", 28, 50, 42, 64, 2), ("r", 54, 50, 68, 64, 2)],
    "warning": [("p", [(50, 8), (95, 88), (5, 88)]), ("L", [(50, 36), (50, 60)], 9), ("C", 50, 74, 5.5)],
    "flag": [("l", [(22, 8), (22, 94)], 8), ("p", [(22, 10), (86, 10), (70, 32), (86, 54), (22, 54)])],
    "medal": [("p", [(26, 4), (44, 4), (56, 42), (40, 46)]), ("p", [(74, 4), (56, 4), (44, 42), (60, 46)]), ("c", 50, 66, 28), ("A", 50, 66, 17, 0, 360, 5)],
    "pencil": [("p", [(8, 92), (15, 67), (70, 12), (88, 30), (33, 85)]), ("L", [(61, 21), (79, 39)], 5)],
    "play": [("p", [(24, 10), (88, 50), (24, 90)])],
    "gear": [("p", [(50 + r * math.sin(math.radians(45 * i + o)), 50 - r * math.cos(math.radians(45 * i + o))) for i in range(8) for o, r in ((-13, 34), (-9, 47), (9, 47), (13, 34))]), ("C", 50, 50, 14)],
    "arrow": [("l", [(10, 50), (78, 50)], 14), ("l", [(54, 22), (84, 50), (54, 78)], 14)],
    "quote": [("p", [(8, 80), (8, 48), (30, 16), (43, 16), (32, 46), (44, 46), (44, 80)]), ("p", [(56, 80), (56, 48), (78, 16), (91, 16), (80, 46), (92, 46), (92, 80)])],
}


@functools.lru_cache(64)
def icon(name):
    if name not in ICONS:
        raise ValueError(f"ícone '{name}' não existe; há {' '.join(ICONS)}. Ou use shape com imagem ou loops")
    k, m = 8, 20
    im = Image.new("L", (100 * k + 2 * m, 140 * k + 2 * m))
    d = ImageDraw.Draw(im)
    X = lambda p: [(x * k + m, y * k + m) for x, y in p]
    for op, *a in ICONS[name]:
        v, o = (0 if op.isupper() and op != "X" else 255), op.lower()
        if op == "X":
            d.rectangle(X([(a[0], a[1]), (a[2], a[3])])[0] + X([(a[2], a[3])])[0], fill=0)
        elif o == "l":
            for p, q in zip(a[0], a[0][1:]):
                d.polygon([tuple(c) for c in ribbon(X([p, q]), a[1] * k)], fill=v)
            for x, y in X(a[0]):
                r = a[1] * k / 2
                d.ellipse((x - r, y - r, x + r, y + r), fill=v)
        elif o == "a":
            mid = (a[3] + a[4]) / 2  # em duas metades: volta inteira se sobrepõe e o preenchimento a apagaria
            for u, w in ((a[3], mid + 1), (mid - 1, a[4] + (a[4] - a[3] >= 360))):
                d.polygon([tuple(c) for c in ribbon(X(arc(a[2], u, w, (a[0], a[1]))), a[5] * k)], fill=v)
        elif o == "p":
            d.polygon(X(a[0]), fill=v)
        elif o == "c":
            d.ellipse(X([(a[0] - a[2], a[1] - a[2])])[0] + X([(a[0] + a[2], a[1] + a[2])])[0], fill=v)
        elif o == "e":
            d.ellipse(X([(a[0], a[1])])[0] + X([(a[2], a[3])])[0], fill=v)
        else:
            d.rounded_rectangle(X([(a[0], a[1])])[0] + X([(a[2], a[3])])[0], a[4] * k, fill=v)
    cs = [(c - m) / k for c in ol.contours(np.asarray(im) > 127) if abs(ol.area(c)) > 60]
    s = np.sign(ol.area(cs[0]))
    lo, hi = np.min([c.min(0) for c in cs], 0), np.max([c.max(0) for c in cs], 0)
    cs = [(c - (lo + hi) / 2) / (hi - lo).max() for c in cs]
    return tuple(c for c in cs if np.sign(ol.area(c)) == s), tuple(c for c in cs if np.sign(ol.area(c)) != s)


KINDS = "text card tag line icon shape bars progress donut table ring".split()


def lum(c):
    v = np.array(c[:3], float) / 255
    v = np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)
    return float(v @ (.2126, .7152, .0722))


def contrast(a, b):
    x, y = sorted((lum(a), lum(b)))
    return (y + .05) / (x + .05)


def draw(e, C, font=None):
    """Elemento -> peças. C: função de cor. Medidas em pixels da cena."""
    kind = next((k for k in KINDS if k in e), None)
    if not kind:
        raise ValueError(f"elemento {e.get('id')}: falta o tipo ({' '.join(KINDS)})")
    at, col, second = np.array(e["at"], float), C(e.get("color", "ink")), C(e["track"]) if "track" in e else None
    P = lambda o, h=(), c=col, i=0, **k: Piece([q + at for q in o], [q + at for q in h], c, e["id"], e["id"], i, **k)
    if kind == "text":
        q = {**e, "words": {w.lower(): C(c) for w, c in e.get("words", {}).items()}}
        out = text(q, font, col)[0]
    elif kind in ("card", "tag"):
        w, h = e[kind]
        if kind == "card":
            o = rrect(w, h, e.get("radius", 0))
        else:  # etiqueta com bico
            b = min(h * .45, w * .3)
            o = np.array([(-w / 2, -h / 2), (w / 2 - b, -h / 2), (w / 2, 0), (w / 2 - b, h / 2), (-w / 2, h / 2)], float)
        s = e.get("stroke", 0)
        out = [P([o], [rrect(w - 2 * s, h - 2 * s, max(0, e.get("radius", 0) - s))[::-1]] if s else ())]
    elif kind == "ring":
        r, w = e["ring"], e.get("width", 12)
        out = [P([arc(r + w / 2, 0, 360)[:-1]], [arc(r - w / 2, 0, 360)[:-1][::-1]], spine=(arc(r, 0, 360) + at, w))]
    elif kind == "line":
        w, pts = e.get("width", 8), np.asarray(e["line"], float)
        sp = curve_through(pts) if e.get("smooth") else pts
        out, body, hd = [], sp, e.get("head")
        L = 3.4 * w * e.get("head_size", 1)
        for end in ([-1] if hd else []) + ([0] if hd == "both" else []):  # ponta separada do corpo, para poder nascer depois
            d = body[end] - body[-2 if end else 1]
            d = d / np.linalg.norm(d)
            n = np.array([-d[1], d[0]])
            tip = body[end].copy()
            out.append(P([np.array([tip, tip - d * L * 1.25 + n * L * .52, tip - d * L * .95, tip - d * L * 1.25 - n * L * .52])], i=len(out) + 1, line="head"))  # longa e com entalhe: triângulo equilátero não diz para onde aponta
            body = body.copy()
            body[end] = tip - d * L * .9
        body = ol.resample(body, 80) if e.get("smooth") else body
        out = [P([ribbon(body, w)], spine=(body + at, w))] + out
    elif kind == "icon":
        o, h = icon(e["icon"])
        out = [P([c * e["size"] for c in o], [c * e["size"] for c in h])]
    elif kind == "shape":
        from sequence2d import loops
        o, h = loops(e["shape"], font)
        out = [P([c * e["height"] for c in o], [c * e["height"] for c in h])]
    elif kind == "bars":  # valores 0..1; base em at.y + h/2
        W, H = e["size"]
        n, gap = len(e["bars"]), e.get("gap", .35)
        bw = W / (n + (n - 1) * gap)
        hl = e.get("highlight")
        out = [P([rrect(bw, max(v * H, 1), min(e.get("radius", 0), bw / 2), (-W / 2 + bw / 2 + i * bw * (1 + gap), H / 2 - max(v * H, 1) / 2))],
                 c=C(e.get("accent", "accent")) if i == hl else col, i=i) for i, v in enumerate(e["bars"])]
    elif kind == "progress":
        W, H = e["size"]
        w = max(H, W * e["progress"])
        out = ([P([rrect(W, H, H / 2)], c=second)] if second else []) + [P([rrect(w, H, H / 2, (-W / 2 + w / 2, 0))], i=1)]
    elif kind == "donut":
        r, w = e["size"], e.get("width", e["size"] * .3)
        full = P([arc(r + w / 2, 0, 360)[:-1]], [arc(r - w / 2, 0, 360)[:-1][::-1]], c=second) if second else None
        v = float(np.clip(e["donut"], .002, .9999)) * 360
        sp = arc(r, 0, v)
        out = ([full] if full else []) + [P([ribbon(sp, w)], i=1, spine=(sp + at, w))]
    else:  # table: linhas da grade
        W, H = e["size"]
        r, c = e["table"]
        w, hd = e.get("width", 4), e.get("header")
        out = [P([rrect(W, H / r, 0, (0, -H / 2 + H / r / 2))], c=C(hd))] if hd else []
        for i in range(r + 1):
            sp = np.array([(-W / 2, -H / 2 + H * i / r), (W / 2, -H / 2 + H * i / r)])
            out.append(P([ribbon(sp, w)], i=len(out), spine=(sp + at, w)))
        for j in range(c + 1):
            sp = np.array([(-W / 2 + W * j / c, -H / 2), (-W / 2 + W * j / c, H / 2)])
            out.append(P([ribbon(sp, w)], i=len(out), spine=(sp + at, w)))
    a = math.radians(e.get("rotate", 0))
    if a:
        R = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
        for p in out:
            p.o, p.h = [(q - at) @ R + at for q in p.o], [(q - at) @ R + at for q in p.h]
            if p.spine:
                p.spine = ((p.spine[0] - at) @ R + at, p.spine[1])
    for p in out:
        p.z, p.depth = e.get("z", 0), e.get("depth", 1.0)
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("what", choices=["icons", "fonts"])
    ap.add_argument("--out", default="icons.png")
    ap.add_argument("--tone")
    ap.add_argument("--text", default="Ação")
    ap.add_argument("--dir", action="append", default=[])
    a = ap.parse_args()
    if a.what == "fonts":
        for t in [a.tone] if a.tone else TONES:
            try:
                print(f"{t:16}{pick(t, a.text, a.dir)}")
            except ValueError as x:
                print(f"{t:16}{x}")
    else:
        im = Image.new("RGB", (1200, 200 * -(-len(ICONS) // 6)), "#f4efe4")
        d = ImageDraw.Draw(im)
        for k, n in enumerate(ICONS):
            o, h = icon(n)
            c = (100 + 200 * (k % 6), 90 + 200 * (k // 6))
            for q, v in nest(o, h):
                d.polygon([tuple(p) for p in q * 120 + c], fill="#1d2433" if v else "#f4efe4")
            d.text((c[0] - 30, c[1] + 72), n, fill="#c2452d")
        im.save(a.out)
