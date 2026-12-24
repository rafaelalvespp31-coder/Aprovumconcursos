"""Geometria comum do OMNIMORPH STUDIO (numpy + Pillow, sem outras dependências)."""
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont


# ---------- tempo ----------
def clamp01(x):
    return np.clip(x, 0.0, 1.0)


def smooth(x):
    x = clamp01(x)
    return x * x * x * (x * (x * 6 - 15) + 10)


def spring(x, overshoot=0.0):
    """smooth() com ultrapassagem amortecida; exata em 0 e 1."""
    x = clamp01(x)
    return smooth(x) + overshoot * np.sin(math.pi * 2 * x ** 1.5) * x * (1 - x) * -4


def staged(t, window, stagger, phase, overshoot=0.0):
    """Progresso local: cada ponto (phase 0..1) parte com atraso; todos terminam na janela."""
    a, b = window
    span = max((b - a) * (1 - stagger), 1e-6)
    return spring((t - a - (b - a) * stagger * np.asarray(phase)) / span, overshoot)


# ---------- entrada: glifo ou imagem -> máscara ----------
def glyph_mask(text, font, px=420):
    f = ImageFont.truetype(font, px)
    x0, y0, x1, y1 = f.getbbox(text)
    if x1 <= x0 or y1 <= y0:
        raise ValueError(f"'{text}' não tem desenho nesta fonte")
    im = Image.new("L", (x1 - x0 + 20, y1 - y0 + 20), 0)
    ImageDraw.Draw(im).text((10 - x0, 10 - y0), text, fill=255, font=f)
    return np.asarray(im) > 127


def typeset(e, font):
    """{"word": "LAGO", "letter": 0, "at": centro da palavra, "height": altura do H}: posição e tamanho exatos da fonte, com kerning."""
    f, w, i = ImageFont.truetype(e.get("font", font), 1000), e["word"], e["letter"]
    cap = f.getbbox("H", anchor="ls")
    k = e["height"] / (cap[3] - cap[1])
    x0 = f.getlength(w[:i + 1]) - f.getlength(w[i])  # avanço até a letra, já com o kerning do par

    def ink(txt):  # getbbox inclui o espaço lateral da fonte; aqui só a tinta conta
        im = Image.new("L", (int(f.getlength(txt)) + 1000, 2400))
        ImageDraw.Draw(im).text((500, 1500), txt, font=f, fill=255, anchor="ls")
        q = im.point(lambda v: 255 * (v > 127)).getbbox()
        return q[0] - 500, q[1] - 1500, q[2] - 500, q[3] - 1500

    b, all_ = ink(w[i]), ink(w)
    return {**e, "shape": "glyph:" + w[i], "height": (b[3] - b[1]) * k,
            "at": [e["at"][0] + (x0 + (b[0] + b[2]) / 2 - (all_[0] + all_[2]) / 2) * k, e["at"][1] + ((b[1] + b[3]) / 2 - (cap[1] + cap[3]) / 2) * k]}


def image_mask(path, px=420):
    im = Image.open(path)
    has_alpha = "A" in im.getbands() and np.asarray(im.getchannel("A")).min() < 128
    g = im.getchannel("A") if has_alpha else im.convert("L")
    s = px / max(g.size)
    a = np.asarray(g.resize((max(1, round(g.width * s)), max(1, round(g.height * s))), Image.LANCZOS), float)
    m = a > (128 if has_alpha else otsu(a))
    if not has_alpha:  # fundo = o que domina a borda
        border = np.concatenate([m[0], m[-1], m[:, 0], m[:, -1]])
        if border.mean() > 0.5:
            m = ~m
    ys, xs = np.nonzero(m)
    if len(ys) < 50:
        raise ValueError(f"{path}: silhueta vazia ou pequena demais")
    return np.pad(m[ys.min():ys.max() + 1, xs.min():xs.max() + 1], 10)


def otsu(a):
    h, _ = np.histogram(a, 256, (0, 256))
    p = h / h.sum()
    w = np.cumsum(p)
    mu = np.cumsum(p * np.arange(256))
    with np.errstate(divide="ignore", invalid="ignore"):
        v = np.nan_to_num((mu[-1] * w - mu) ** 2 / (w * (1 - w)))
    best = np.nonzero(v >= v.max() * 0.9999)[0]  # platô em imagens de 2 tons
    return float(best.mean())


def load_shape(spec, font=None, px=420):
    """'glyph:S' usa a fonte; qualquer outra coisa é caminho de imagem."""
    if spec.startswith("glyph:"):
        if not font:
            raise ValueError("glyph: exige --font /caminho/fonte.ttf")
        return glyph_mask(spec[6:], font, px)
    return image_mask(spec, px)


# ---------- contornos (marching squares) ----------
def contours(mask, blur=1):
    f = mask.astype(float)
    for _ in range(blur):
        p = np.pad(f, 1)
        f = (p[1:-1, 1:-1] * 4 + 2 * (p[:-2, 1:-1] + p[2:, 1:-1] + p[1:-1, :-2] + p[1:-1, 2:])
             + p[:-2, :-2] + p[:-2, 2:] + p[2:, :-2] + p[2:, 2:]) / 16
    f = np.pad(f, 1) - 0.5
    f[f == 0] = 1e-9
    s = f > 0
    code = s[:-1, :-1] * 1 + s[:-1, 1:] * 2 + s[1:, 1:] * 4 + s[1:, :-1] * 8
    # segmentos com o interior sempre à mesma mão; arestas 0=topo 1=dir 2=base 3=esq
    table = {1: [(3, 0)], 2: [(0, 1)], 3: [(3, 1)], 4: [(1, 2)], 5: [(3, 0), (1, 2)], 6: [(0, 2)], 7: [(3, 2)],
             8: [(2, 3)], 9: [(2, 0)], 10: [(0, 1), (2, 3)], 11: [(2, 1)], 12: [(1, 3)], 13: [(1, 0)], 14: [(0, 3)]}

    def key(y, x, e):
        return {0: (y, x, 0), 2: (y + 1, x, 0), 3: (y, x, 1), 1: (y, x + 1, 1)}[e]

    nxt = {}
    for y, x in zip(*np.nonzero((code > 0) & (code < 15))):
        for a, b in table[int(code[y, x])]:
            nxt[key(y, x, a)] = key(y, x, b)

    def pt(k):
        y, x, v = k
        if v:
            return x - 1, y - 1 + f[y, x] / (f[y, x] - f[y + 1, x])
        return x - 1 + f[y, x] / (f[y, x] - f[y, x + 1]), y - 1

    out = []
    while nxt:
        start, cur = nxt.popitem()
        loop = [start]
        while cur != start and cur in nxt:
            loop.append(cur)
            cur = nxt.pop(cur)
        if len(loop) > 12:
            out.append(np.array([pt(k) for k in loop]))
    return sorted(out, key=lambda c: -abs(area(c)))


def area(c):
    x, y = c[:, 0], c[:, 1]
    return 0.5 * float(np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y))


def resample(p, n, closed=False):
    p = np.asarray(p, float)
    if closed:
        p = np.vstack([p, p[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]
    q = np.linspace(0, d[-1], n, endpoint=not closed)
    return np.stack([np.interp(q, d, p[:, i]) for i in range(p.shape[1])], 1)


# ---------- esqueleto -> traços ("strands") ----------
def _nb(a):
    p = np.pad(a, 1).astype(np.uint8)
    return [p[:-2, 1:-1], p[:-2, 2:], p[1:-1, 2:], p[2:, 2:], p[2:, 1:-1], p[2:, :-2], p[1:-1, :-2], p[:-2, :-2]]


def thin(mask):
    """Zhang-Suen."""
    a = mask.copy()
    while True:
        changed = False
        for step in (0, 1):
            n = _nb(a)
            b = sum(n)
            trans = sum((n[i] == 0) & (n[(i + 1) % 8] == 1) for i in range(8))
            c = ((n[0] & n[2] & n[4]) | (n[2] & n[4] & n[6])) if step == 0 else ((n[0] & n[2] & n[6]) | (n[0] & n[4] & n[6]))
            kill = a & (b >= 2) & (b <= 6) & (trans == 1) & (c == 0)
            if kill.any():
                a &= ~kill
                changed = True
        if not changed:
            return a


def _trace(sk):
    """Arestas do grafo do esqueleto: lista de (pixels, ponta0_livre, ponta1_livre)."""
    px = set(map(tuple, np.argwhere(sk)))

    def nbs(p):
        r = [(p[0] + a, p[1] + b) for a, b in ((0, 1), (1, 0), (0, -1), (-1, 0))]
        r = [q for q in r if q in px]
        for a, b in ((1, 1), (1, -1), (-1, 1), (-1, -1)):  # diagonal só sem atalho ortogonal
            q = (p[0] + a, p[1] + b)
            if q in px and (p[0] + a, p[1]) not in px and (p[0], p[1] + b) not in px:
                r.append(q)
        return r

    deg = {p: len(nbs(p)) for p in px}
    nodes = {p for p in px if deg[p] != 2}
    used, edges = set(), []
    for n in nodes:
        for q in nbs(n):
            if (n, q) in used:
                continue
            path, prev, cur = [n, q], n, q
            while cur not in nodes:
                step = [r for r in nbs(cur) if r != prev]
                if not step:
                    break
                prev, cur = cur, step[0]
                path.append(cur)
            used.add((n, q))
            used.add((path[-1], path[-2]))
            edges.append((path, deg[path[0]] == 1, deg[path[-1]] == 1))
    seen = {p for e in edges for p in e[0]} | nodes
    rest = px - seen
    while rest:  # laços puros (O, D...)
        s = rest.pop()
        path, prev, cur = [s], None, s
        while True:
            step = [r for r in nbs(cur) if r != prev and r not in path[1:]]
            step = [r for r in step if r != s] or step
            if not step or step[0] == s:
                break
            prev, cur = cur, step[0]
            path.append(cur)
        rest -= set(path)
        edges.append((path + [s], False, False))
    return edges


def _half_width(mask, p):
    h, w = mask.shape
    r = 1
    ang = np.linspace(0, 2 * math.pi, 24, endpoint=False)
    while r < max(h, w):
        y = np.round(p[0] + r * np.sin(ang)).astype(int)
        x = np.round(p[1] + r * np.cos(ang)).astype(int)
        ok = (y >= 0) & (y < h) & (x >= 0) & (x < w)
        if not ok.all() or not mask[y, x].all():
            return r
        r += 1
    return r


def _terminal(contour, L, R):
    """Trecho do contorno entre os bordos L e R que passa pelo terminal, e os dois cantos do corte."""
    n = len(contour)
    i, j = (int(np.argmin(np.linalg.norm(contour - q, axis=1))) for q in (L, R))
    a = contour[np.arange(i, i + (j - i) % n + 1) % n]
    b = contour[np.arange(i, i - (i - j) % n - 1, -1) % n]
    ln = lambda p: np.linalg.norm(np.diff(p, axis=0), axis=1).sum()
    w = min((a, b), key=ln)
    if len(w) < 8:
        return None
    w = resample(w, 80)
    g = 5
    d0, d1 = w[g:-g] - w[:-2 * g], w[2 * g:] - w[g:-g]
    turn = np.abs(np.arctan2(d0[:, 0] * d1[:, 1] - d0[:, 1] * d1[:, 0], (d0 * d1).sum(1)))
    p1 = int(np.argmax(turn))
    rest = turn.copy()
    rest[max(0, p1 - 9):p1 + 10] = 0
    p2 = int(np.argmax(rest))
    if min(turn[p1], rest[p2]) < 0.45:  # ponta redonda ou aguda: os lados se encontram
        m = p1 + g if turn[p1] > 0.45 else 40
        p1, p2 = m - 2 - g, m + 2 - g
    p1, p2 = sorted((p1 + g, p2 + g))
    return w[:p1 + 1], w[p2:][::-1]


def _split(edges, mask, border):
    """Corta traços nas quinas vivas (F, E, L, B...): a skeleton curva o canto, a letra não."""
    sharp = []
    for b in border:
        q = resample(b, max(40, int(np.linalg.norm(b - np.roll(b, 1, 0), axis=1).sum())), True)
        u, v = q - np.roll(q, 7, 0), np.roll(q, -7, 0) - q
        a = np.abs(np.arctan2(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0], (u * v).sum(1)))
        sharp.append(q[a > 0.9])
    sharp = np.vstack(sharp) if sharp else np.zeros((0, 2))
    out = []
    for path, e0, e1 in edges:
        c = np.array(path, float)[:, ::-1]
        n = len(c)
        rad = np.array([_half_width(mask, p) for p in path], float)
        w = int(np.median(rad))
        cuts = []
        if path[0] != path[-1] and n > 4 * w and w > 1 and len(sharp):
            i = np.arange(w, n - w)
            u, v = c[i] - c[i - w], c[i + w] - c[i]
            a = np.abs(np.arctan2(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0], (u * v).sum(1)))
            a[(i < 1.6 * w) | (i > n - 1.6 * w)] = 0
            while len(a) and a.max() > 0.95:
                k = int(np.argmax(a))
                near = sharp[np.linalg.norm(sharp - c[i[k]], axis=1) < 2.1 * w]  # canto real tem vértice por dentro E por fora
                if len(near) and np.linalg.norm(near[:, None] - near[None], axis=2).max() > 1.7 * w:
                    cuts.append(int(i[k]))
                a[max(0, k - 2 * w):k + 2 * w] = 0
        s = [0] + sorted(cuts) + [n - 1]
        for j, (p, q) in enumerate(zip(s, s[1:])):
            first, last = j == 0, j == len(s) - 2
            out.append((path[p:q + 1], e0 and first, e1 and last, not first, not last))
    return out


def strands(mask, samples=96):
    """Decompõe a silhueta em traços. Cada traço traz a linha central (`path`, px x,y), a meia-largura (`half`) e os
    bordos reais (`left`, `right`): perto dos terminais o corte da letra é respeitado, mesmo inclinado."""
    sk = thin(mask)
    for _ in range(4):  # poda esporões dos cantos
        cut = False
        edges = _trace(sk)
        for path, e0, e1 in edges:
            if e0 != e1:
                joint = path[-1] if e0 else path[0]
                if len(path) < 1.7 * _half_width(mask, joint) and len(edges) > 1:
                    for p in (path[:-1] if e0 else path[1:]):
                        sk[p] = False
                    cut = True
        if not cut:
            break
        sk = thin(sk)
    out = []
    H, W = mask.shape
    border = contours(mask)
    n_mid = samples * 3 // 4

    def inside(p):
        x, y = int(round(p[0])), int(round(p[1]))
        return 0 <= x < W and 0 <= y < H and mask[y, x]

    for path, e0, e1, c0, c1 in _split(_trace(sk), mask, border):
        closed = path[0] == path[-1]
        if len(path) < 6:
            continue
        c = np.array(path, float)[:, ::-1]
        rad = np.array([_half_width(mask, q) for q in path], float)
        wide = float(np.median(rad))
        # o raio inscrito cai quando o esqueleto entra num canto e sobe dentro de uma junção: fica só o miolo estável
        i0, i1 = 0, len(c) - 1
        lim = len(c) // 3
        if e0:
            while i0 < lim and rad[i0] < 0.9 * wide:
                i0 += 1
            i0 = min(lim, i0 + int(0.4 * wide))
        if e1:
            while len(c) - 1 - i1 < lim and rad[i1] < 0.9 * wide:
                i1 -= 1
            i1 = max(len(c) - 1 - lim, i1 - int(0.4 * wide))
        c = c[i0:i1 + 1]
        for end in ([0] if c0 else []) + ([-1] if c1 else []):  # quina: segue reto até sair da forma
            back = min(int(1.7 * wide), len(c) // 3)
            c = c[back:] if end == 0 else c[:-back]
            far = min(int(1.2 * wide), len(c) - 1)
            d = c[0] - c[far] if end == 0 else c[-1] - c[-1 - far]
            d = d / (np.linalg.norm(d) + 1e-9)
            q = c[end].copy()
            while inside(q + d):
                q = q + d
            line = np.linspace(c[end], q, max(2, int(np.linalg.norm(q - c[end]))))[1:]
            c = np.vstack([line[::-1], c]) if end == 0 else np.vstack([c, line])
        c = resample(c, n_mid)
        step = max(np.linalg.norm(np.diff(c, axis=0), axis=1).mean(), 1e-6)
        j = 0 if closed else int(np.clip(1.4 * wide / step, 2, n_mid // 3))
        jc = int(np.clip(3.4 * wide / step, 2, n_mid * 9 // 20))
        z0, z1 = (jc if c0 else 0 if e0 else j), (jc if c1 else 0 if e1 else j)  # zona de junção: largura e centro vêm do miolo
        calm = int(np.clip(2 * (0.3 * wide / step) ** 2, 3, 400))  # tangente medida na escala da largura, não do pixel
        c = _smooth(c, calm, closed)
        for _ in range(2):
            t = np.gradient(c, axis=0)
            t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
            nrm = np.stack([-t[:, 1], t[:, 0]], 1)
            lo, hi = np.zeros(n_mid), np.zeros(n_mid)
            for i in range(n_mid):
                for sgn, arr in ((1, hi), (-1, lo)):
                    r = 0.0
                    while r < wide * 1.8 and inside(c[i] + sgn * nrm[i] * (r + 0.5)):
                        r += 0.5
                    arr[i] = r + 0.25
            mid, half = (hi - lo) / 2, (hi + lo) / 2
            for v in (mid, half):
                if z0:
                    v[:z0] = v[z0]
                if z1:
                    v[-z1:] = v[-z1 - 1]
            half = _smooth(half[:, None], 4, closed)[:, 0]
            c = resample(_smooth(c + nrm * _smooth(mid[:, None], max(4, calm // 4), closed), max(2, calm // 8), closed), n_mid)
        t = np.gradient(c, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
        nrm = np.stack([-t[:, 1], t[:, 0]], 1) * half[:, None]
        L, R = c + nrm, c - nrm
        for free, at in ((e0, 0), (e1, -1)):
            if not free:
                continue
            loop = min(border, key=lambda q: np.linalg.norm(q - L[at], axis=1).min() + np.linalg.norm(q - R[at], axis=1).min())
            sides = _terminal(loop, L[at], R[at])
            if sides is None:
                continue
            l, r = (resample(q, 24)[1:] for q in sides)
            L, R = (np.vstack([l[::-1], L]), np.vstack([r[::-1], R])) if at == 0 else (np.vstack([L, l]), np.vstack([R, r]))
        both = resample(np.hstack([L, R]), samples)  # reamostra os dois bordos juntos
        L, R = both[:, :2], both[:, 2:]
        if closed:  # fecha o anel sem fresta
            w = np.linspace(-1, 1, samples)[:, None] ** 3 / 2
            L, R = L - w * (L[-1] - L[0]), R - w * (R[-1] - R[0])
        out.append({"path": (L + R) / 2, "half": np.linalg.norm(L - R, axis=1) / 2, "left": L, "right": R, "closed": closed})
    return out


def _smooth(p, it, closed=False):
    p = p.copy()
    for _ in range(it):
        if closed:
            p = (np.roll(p, 1, 0) + 2 * p + np.roll(p, -1, 0)) / 4
        else:
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
    return p


# ---------- comparação ----------
def fit(mask, size=200):
    ys, xs = np.nonzero(mask)
    m = mask[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    s = size / max(m.shape)
    im = Image.fromarray((m * 255).astype(np.uint8)).resize((max(1, round(m.shape[1] * s)), max(1, round(m.shape[0] * s))))
    o = Image.new("L", (size, size))
    o.paste(im, ((size - im.width) // 2, (size - im.height) // 2))
    return np.asarray(o) > 127


def iou(a, b):
    a, b = fit(a), fit(b)
    return float((a & b).sum() / max(1, (a | b).sum()))
