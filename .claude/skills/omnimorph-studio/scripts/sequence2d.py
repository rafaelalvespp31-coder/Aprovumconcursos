#!/usr/bin/env python3
"""Sequência 2D com vários atores, vários estágios e interação física entre eles (tipografia que age).
  python sequence2d.py cena.json --out quadros [--scale .5] [--frames 0,40,90] [--check]
--check mede se cada golpe realmente encosta no alvo no instante marcado. Formato: references/typography-engine.md"""
import argparse, json, math, os, sys
import numpy as np
from PIL import Image, ImageChops, ImageColor, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as mo
import omnilib as ol
from morph2d import build

AX = {"right": (1, 0), "left": (-1, 0), "down": (0, 1), "up": (0, -1)}


def catmull(p, closed=True, n=12):
    p = np.asarray(p, float)
    q = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    out = [0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t ** 2 + (3 * b - a - 3 * c + d) * t ** 3)
           for a, b, c, d in zip(q, q[1:], q[2:], q[3:])]
    return np.vstack(out + ([] if closed else [p[-1:]]))


def loops(spec, font):
    """(externos, furos) com altura 1, centrados. spec: 'glyph:A' | arquivo | {points|loops|ribbon}."""
    if isinstance(spec, str):
        cs = ol.contours(ol.load_shape(spec, font, 520))
        cs = [c for c in cs if abs(ol.area(c)) > 0.0002 * ol.area(cs[0]) ** 2 / abs(ol.area(cs[0]))]
    elif "ribbon" in spec:  # corpo definido pela espinha: [[x, y], ...] e largura [[u, meia_largura], ...]
        c = ol.resample(catmull(spec["ribbon"], False), 120)
        w = np.asarray(spec["width"], float)
        t = np.gradient(c, axis=0)
        t /= np.linalg.norm(t, axis=1, keepdims=True)
        n = np.stack([-t[:, 1], t[:, 0]], 1) * np.interp(np.linspace(0, 1, 120), w[:, 0], w[:, 1])[:, None]
        cs = [np.vstack([c + n, (c - n)[::-1]])]
    else:
        cs = [catmull(q) if spec.get("smooth", True) else np.asarray(q, float) for q in spec.get("loops") or [spec["points"]]]
    lo, hi = np.min([c.min(0) for c in cs], 0), np.max([c.max(0) for c in cs], 0)
    cs = [(c - (lo + hi) / 2) / (hi - lo)[1] for c in cs]
    if isinstance(spec, dict):  # o primeiro é externo; os seguintes contidos nele são furos
        s0 = np.sign(ol.area(cs[0]))
        ins = lambda c: point_in(cs[0], c.mean(0))
        cs = [cs[0]] + [c if (np.sign(ol.area(c)) == s0) != ins(c) else c[::-1] for c in cs[1:]]
    sg = np.sign(ol.area(cs[0]))
    return [c for c in cs if np.sign(ol.area(c)) == sg], [c for c in cs if np.sign(ol.area(c)) != sg]


def raster(spec, px=420):
    """Máscara de uma forma desenhada por pontos, para extrair a ordem do traço."""
    o, h = loops(spec, None)
    lo = np.min([c.min(0) for c in o], 0) - 0.05
    W, H = ((np.max([c.max(0) for c in o], 0) + 0.05 - lo) * px).astype(int)
    im = Image.new("L", (int(W), int(H)))
    d = ImageDraw.Draw(im)
    for g, v in ((o, 255), (h, 0)):
        for c in g:
            d.polygon([tuple(q) for q in (c - lo) * px], fill=v)
    return np.array(im) > 127


def point_in(poly, p):
    a, b = poly, np.roll(poly, -1, 0)
    x = (a[:, 1] > p[1]) != (b[:, 1] > p[1])
    dy = np.where(b[:, 1] == a[:, 1], 1, b[:, 1] - a[:, 1])
    return bool((x & (p[0] < (b[:, 0] - a[:, 0]) * (p[1] - a[:, 1]) / dy + a[:, 0])).sum() % 2)


class Actor:
    def __init__(s, d, cfg):
        s.d, s.id, s.mv = d, d["id"], d.get("moves", [])
        s.st = [ol.typeset(e, cfg.get("font")) if "word" in e else e for e in d["stages"]]
        if len(s.mv) != len(s.st) - 1:
            raise ValueError(f"ator {s.id}: {len(s.st)} estágios pedem {len(s.st) - 1} moves")
        f = lambda e: tuple([c * e["height"] for c in g] for g in loops(e["shape"], e.get("font", cfg.get("font"))))
        shp = [f(e) for e in s.st]
        s.pairs = [build(a, b) for a, b in zip(shp, shp[1:])] or [build(shp[0], shp[0])]
        s.acts = list(d.get("acts", []))
        for h in cfg.get("hits", []):  # o golpe deforma e empurra o alvo, que reage por mola
            if h["on"] == s.id:
                s.acts.append({"type": "recoil", "t": h["t"], "push": h.get("push", [30, 0]), "spin": h.get("spin", 8), "squash": h.get("squash", 0.15)})
        s.trim = None
        for a in s.acts:
            if a["type"] == "draw":
                spec = s.st[0]
                m = raster(spec["shape"]) if isinstance(spec["shape"], dict) else ol.load_shape(spec["shape"], spec.get("font", cfg.get("font")), 420)
                ys, xs = np.nonzero(m)
                k, c = spec["height"] / np.ptp(ys), np.array([(xs.max() + xs.min()) / 2, (ys.max() + ys.min()) / 2])
                s.trim = (a, [((q["left"] - c) * k, (q["right"] - c) * k) for q in ol.strands(m)])

    def place(s, mv, A, B, t):
        """Progresso, posição e velocidade (px/s) do ator dentro do movimento."""
        w0, w1 = mv["window"]
        q = {k: v for k, v in mv.items() if k != "overshoot"}
        go = lambda x, m: float(mo.curve((x - w0) / (w1 - w0), m, (w1 - w0) * s.dur))
        side = {**q, "ease": "quint"} if q.get("ease") == "drop" else q  # na queda só a altura quica
        a, b, arc = np.array(A["at"], float), np.array(B["at"], float), np.array(mv.get("arc", [0, 0]), float)
        pos = lambda x: a + (b - a) * [go(x, side), go(x, q)] + arc * 4 * go(x, side) * (1 - go(x, side))
        e = 0.25 / 24 / s.dur
        return go(t, side), pos(t), (pos(t + e) - pos(t - e)) * 48

    def pose(s, t):
        i = 0
        while i < len(s.mv) - 1 and t >= s.mv[i + 1]["window"][0]:
            i += 1
        A, B = s.st[i], s.st[min(i + 1, len(s.st) - 1)]
        mv = s.mv[i] if s.mv else {"window": [2, 3]}
        ax = np.array(AX[mv.get("direction", "right")], float)
        u = float(ol.clamp01((t - mv["window"][0]) / (mv["window"][1] - mv["window"][0])))
        g, at, vel = s.place(mv, A, B, t)
        out = []
        for p, q, hole, _ in s.pairs[i]:
            ph = p @ ax
            lo, hi = min((r[0] @ ax).min() for r in s.pairs[i]), max((r[0] @ ax).max() for r in s.pairs[i])
            k = mo.staged(t, {q: v for q, v in mv.items() if q != "ease"}, (ph - lo) / max(hi - lo, 1e-6), 0.35, 0.04)[:, None]
            out.append([p * (1 - k) + q * k, hole])
        sp = float(np.linalg.norm(vel))
        if sp > 1 and mo.FEEL.get(mv.get("feel"), {}).get("stretch"):  # borracha alonga na direção em que corre
            h = max(np.ptp(p[:, 1]) for p, _ in out)
            k_, ax_ = mo.stretch(sp, mv["feel"], h)[0], vel / sp
            for e in out:
                d_ = e[0] @ ax_
                e[0] = e[0] / k_ + np.outer(d_ * (k_ - 1 / k_), ax_)
        foot = max(p[:, 1].max() for p, _ in out)
        for a in s.acts:
            for e in out:
                e[0] = act(a, e[0], t, foot)
        for a in s.acts:
            if a["type"] == "recoil" and t > a["t"]:
                u = (t - a["t"]) * s.dur
                at = at + np.array(a["push"]) * math.exp(-4 * u) * math.sin(min(9 * u, 40)) * 1.6
            if a["type"] == "hop":
                u = (t - a["window"][0]) / (a["window"][1] - a["window"][0])
                if 0 < u < 1:
                    at = at + np.array([0, -4 * a["height"] * u * (1 - u)])
        col = np.array(ImageColor.getrgb(A["color"])) * (1 - g) + np.array(ImageColor.getrgb(B["color"])) * g
        return [(p + at, h) for p, h in out], tuple(col.astype(int)), at


def act(a, p, t, foot):
    """Atuações sobre os próprios contornos. Pivôs em unidades do ator, relativos ao centro."""
    ty = a["type"]
    if ty == "bend":  # curva progressiva a partir do pivô: cauda, pescoço, haste
        u = (t - a["window"][0]) / (a["window"][1] - a["window"][0])
        if not 0 < u < 1:
            return p
        ks = np.asarray(a["keys"], float)  # [[u, graus], ...]
        f = np.interp(u, ks[:, 0], ks[:, 1])
        i = int(np.clip(np.searchsorted(ks[:, 0], u) - 1, 0, len(ks) - 2))
        x = float(ol.smooth((u - ks[i, 0]) / (ks[i + 1, 0] - ks[i, 0])))
        f = math.radians(ks[i, 1] * (1 - x) + ks[i + 1, 1] * x)
        ax, piv = np.array(AX[a.get("toward", "right")], float), np.array(a["pivot"], float)
        nr = np.array([-ax[1], ax[0]])
        L = a["length"]
        s_, w = (p - piv) @ ax, (p - piv) @ nr
        m = s_ > 0
        v = np.clip(s_ / L, 0, None)
        th = f * np.minimum(v, 1.3)
        r = L / f if abs(f) > 1e-4 else 1e9
        cx, cy = (np.sin(th) * r, (1 - np.cos(th)) * r) if abs(f) > 1e-4 else (s_, 0 * s_)
        ex = np.maximum(v - 1.3, 0) * L
        cx, cy = cx + ex * np.cos(th), cy + ex * np.sin(th)
        q = piv + (cx - np.sin(th) * w)[:, None] * ax + (cy + np.cos(th) * w)[:, None] * nr
        return np.where(m[:, None], q, p)
    if ty == "squash":
        f = 1 + a["amount"] * math.exp(-((t - a["t"]) / a["width"]) ** 2)
        return np.stack([p[:, 0] / f, foot + (p[:, 1] - foot) * f], 1)
    if ty == "spin":
        u = float(ol.smooth((t - a["window"][0]) / (a["window"][1] - a["window"][0])))
        th = math.radians(a["angle"]) * u
        return p @ np.array([[math.cos(th), math.sin(th)], [-math.sin(th), math.cos(th)]])
    if ty == "wave":  # ondulação contínua ao longo de um eixo
        e = float(ol.smooth((t - a["window"][0]) / 0.04) * (1 - ol.smooth((t - a["window"][1] + 0.04) / 0.04)))
        return p + np.stack([0 * p[:, 0], a["amp"] * e * np.sin(p[:, 0] / a["length"] * 2 * math.pi - t * 2 * math.pi * a.get("cycles", 6))], 1)
    if ty == "recoil" and t > a["t"]:
        u = (t - a["t"]) * act.dur
        d = math.exp(-4.5 * u) * math.sin(11 * u) * 1.5
        th, f = math.radians(a["spin"]) * d * 1.5, 1 - a["squash"] * d
        x, y = p[:, 0] * f, foot + (p[:, 1] - foot) / f
        return np.stack([x * math.cos(th) - (y - foot) * math.sin(th), foot + x * math.sin(th) + (y - foot) * math.cos(th)], 1)
    return p


def camera(cfg, t, W, H):
    ks = cfg.get("camera") or [{"t": 0, "center": [W / 2, H / 2], "zoom": 1}]
    v = mo.path(np.array([k["t"] for k in ks], float), np.array([k["center"] + [math.log(k["zoom"])] for k in ks], float), t)
    return v[:2], math.exp(v[2])


def paint(cfg, actors, t, scale, f):
    W, H = cfg["meta"]["resolution"]
    S = scale * 2
    size = (round(W * S), round(H * S))
    im = Image.new("RGB", size, cfg["meta"].get("bg", "#ffffff"))
    c, z = camera(cfg, t, W, H)
    X = lambda p: (p - c) * z * S + np.array(size) / 2
    for a in sorted(actors, key=lambda a: a.d.get("z", 0)):
        ps, col, at = a.pose(t)
        st = {"mode": "fill", **cfg.get("style", {}), **a.d.get("style", {})}
        ps = [(X(p), h) for p, h in ps if np.ptp(p, 0).max() > 0.5]
        m = Image.new("L", size)
        d = ImageDraw.Draw(m)
        for p, h in ps:
            if not h:
                d.polygon([tuple(q) for q in p], fill=255)
        for p, h in ps:
            if h:
                d.polygon([tuple(q) for q in p], fill=0)
        pen = 1.0
        if a.trim:
            pen = float(ol.smooth((t - a.trim[0]["window"][0]) / (a.trim[0]["window"][1] - a.trim[0]["window"][0])))
        if a.trim and pen < 1 and st["mode"] == "fill":  # trim path: a letra é escrita pelo próprio traço
            u = pen * len(a.trim[1])
            r = Image.new("L", size)
            rd = ImageDraw.Draw(r)
            for i, (L, R) in enumerate(a.trim[1]):
                n = int(round(np.clip(u - i, 0, 1) * (len(L) - 1)))
                mid = (L + R) / 2
                L, R = X(mid + (L - mid) * 1.35 + at), X(mid + (R - mid) * 1.35 + at)
                for j in range(n):
                    rd.polygon([tuple(L[j]), tuple(L[j + 1]), tuple(R[j + 1]), tuple(R[j])], fill=255)
            m = ImageChops.multiply(m, r)
        if st["mode"] != "fill":
            line = Image.new("L", size)
            ld = ImageDraw.Draw(line)
            w = max(1, round(st.get("stroke", 6) * z * S))
            for pas in range(2 if st["mode"] == "sketch" else 1):
                rng = np.random.default_rng(f // 2 * 7 + pas)  # linha "fervendo" em 2, como no papel
                for p, h in ps:
                    q = ol.resample(p, 90, True)
                    if st["mode"] == "sketch":
                        n = rng.normal(size=q.shape)
                        q = q + sum(np.roll(n, j, 0) for j in range(5)) / 5 * st.get("jitter", 3) * z * S
                    q = [tuple(e) for e in np.vstack([q, q[:2]])]
                    q = q[:max(0, round(pen * len(q)))]  # em contorno, a caneta percorre a linha
                    if len(q) > 1:
                        ld.line(q, fill=255, width=w, joint="curve")
            if st.get("tint") and pen > 0.98:
                im.paste(tuple(ImageColor.getrgb(st["tint"])), mask=m)
            m = line
        im.paste(col, mask=m)
    return im.resize((round(W * scale), round(H * scale)), Image.LANCZOS)


def gap(a, b):
    """Distância entre dois atores (0 quando se tocam ou se sobrepõem)."""
    P, Q = (np.vstack([ol.resample(p, 200, True) for p, h in e if not h]) for e in (a, b))
    if any(point_in(p, x) for p, h in b if not h for x in P[::4]) or any(point_in(p, x) for p, h in a if not h for x in Q[::4]):
        return 0.0
    return float(np.sqrt(((P[:, None] - Q[None]) ** 2).sum(-1)).min())


KNOWN = {"cena": "meta font materials style actors hits camera concept correspondences method identity phases notes", "ator": "id stages moves acts style z feel", "estágio": "shape word letter font at height color", "move": "window direction stagger overshoot arc ease feel bounce why"}
ACTS = "draw hop wave recoil squash spin bend"


def unknown(cfg):
    """Chave ignorada em silêncio vira resultado errado em silêncio."""
    out = lambda kind, d: [f"{kind}: '{k}' não é usado pelo motor" for k in d if k not in KNOWN[kind].split()]
    w = out("cena", cfg)
    for a in cfg["actors"]:
        w += out("ator", a) + sum([out("estágio", e) for e in a["stages"]], []) + sum([out("move", e) for e in a.get("moves", [])], [])
        w += [f"ato '{q['type']}' não existe; use {ACTS}" for q in a.get("acts", []) if q["type"] not in ACTS.split()]
    return w


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("scene")
    ap.add_argument("--out", default="frames2d")
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--frames", default="all")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    cfg = json.load(open(a.scene))
    me = cfg["meta"]
    act.dur = Actor.dur = me["duration"]
    mo.inherit(cfg)
    total = round(me["fps"] * me["duration"])
    actors = [Actor(d, cfg) for d in cfg["actors"]]
    by, bad = {x.id: x for x in actors}, 0
    rep = []
    for h in cfg.get("hits", []):
        g = [round(gap(by[h["by"]].pose(h["t"] - e / total)[0], by[h["on"]].pose(h["t"] - e / total)[0])) for e in (6, 0)]
        ok = g[1] <= h.get("tolerance", 12) and g[0] > g[1]
        bad += not ok
        rep.append({"golpe": f"{h['by']} -> {h['on']}", "t": h["t"], "distancia_px": {"6 quadros antes": g[0], "no impacto": g[1]}, "ok": ok})
    print(json.dumps({"quadros": total, "atores": len(actors), "golpes": rep, "avisos": unknown(cfg)}, ensure_ascii=False, indent=1))
    if a.check:
        sys.exit(bool(bad))
    os.makedirs(a.out, exist_ok=True)
    hold = 2 if me.get("on_twos") else 1
    n = me.get("blur", 1)
    for f in range(total) if a.frames == "all" else map(int, a.frames.split(",")):
        g = f // hold * hold
        acc = 0
        for i in range(n):
            acc = acc + np.asarray(paint(cfg, actors, (g + 0.5 * i / n) / (total - 1), a.scale, f), np.float32)
        Image.fromarray((acc / n).astype(np.uint8)).save(f"{a.out}/{f:05d}.png")


if __name__ == "__main__":
    main()
