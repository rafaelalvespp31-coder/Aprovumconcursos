#!/usr/bin/env python3
"""Natural Motion: como cada coisa acelera, freia, balança e assenta. Usado por todos os motores.
Tudo é função pura de t (qualquer quadro sai isolado) e exato no começo e no fim: marca e letra terminam no lugar.
  python motion.py            tabela dos comportamentos, com pico de velocidade e tempo de assentamento"""
import functools, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol

DUR = [5.0]  # duração da peça em segundos: mola vibra em Hz reais, não em fração do vídeo

# skew > 1 demora a sair (massa); < 1 sai rápido e se arrasta (atrito, ar). hz/zeta: mola que segue o movimento.
# stagger: quanto uma parte espera a outra. stretch: quanto alonga na direção da velocidade. bounce: restituição.
FEEL = {
    "stone":  dict(skew=1.40, stagger=.35, stretch=0, density=2.6, bounce=.12, friction=.8),
    "metal":  dict(skew=1.25, stagger=.30, stretch=0, density=7.8, bounce=.35, friction=.4),
    "glass":  dict(skew=1.10, stagger=.30, stretch=0, density=2.5, bounce=.30, friction=.3),
    "wood":   dict(skew=1.10, hz=7.0, zeta=.45, drive=.70, stagger=.35, stretch=0, density=.7, bounce=.35, friction=.6),
    "plastic": dict(skew=1.0, hz=6.0, zeta=.40, drive=.65, stagger=.40, stretch=.05, density=1.1, bounce=.5, friction=.45),
    "rubber": dict(skew=1.0, hz=3.2, zeta=.18, drive=.30, stagger=.40, stretch=.35, density=1.1, bounce=.75, friction=.9),
    "gel":    dict(skew=1.0, hz=1.9, zeta=.17, drive=.45, stagger=.55, stretch=.45, density=1.0, bounce=.1, friction=.7),
    "flesh":  dict(skew=1.1, hz=2.6, zeta=.50, drive=.70, stagger=.50, stretch=.12, density=1.0, bounce=.1, friction=.7),
    "fabric": dict(skew=.85, hz=1.0, zeta=.50, drive=.60, stagger=.70, stretch=.03, density=.3, bounce=0, friction=.8),
    "paper":  dict(skew=.80, hz=1.6, zeta=.45, drive=.60, stagger=.60, stretch=0, density=.8, bounce=.1, friction=.5),
    "water":  dict(skew=.90, hz=1.4, zeta=.40, drive=.65, stagger=.65, stretch=.25, density=1.0, bounce=0, friction=.05),
    "mercury": dict(skew=1.15, hz=2.4, zeta=.30, drive=.65, stagger=.50, stretch=.20, density=13.5, bounce=.1, friction=.05),
    "honey":  dict(skew=.75, stagger=.70, stretch=.10, density=1.4, bounce=0, friction=.9),
    "sand":   dict(skew=.80, stagger=.65, stretch=0, density=1.6, bounce=0, friction=.9),
    "smoke":  dict(skew=.70, stagger=.75, stretch=.15, density=.01, bounce=0, friction=0),
}
KIND = {"sand": "sand", "water": "water", "wood": "wood", "metal": "metal", "snow": "sand"}  # relevo de superfície -> comportamento


def skewed(x, p):
    """Jerk mínimo com o pico deslocado: velocidade e aceleração nulas nas pontas."""
    x, s = ol.clamp01(x), p ** -1.4
    return ol.smooth(x * s / (1 + (s - 1) * x))  # deformação racional: potência quebraria a aceleração em x = 0


@functools.lru_cache(256)
def _spring(cycles, zeta, drive, skew, n=4000):
    """Massa presa por mola a um alvo que anda suave até `drive`; integra a equação, não imita o desenho dela."""
    x = np.linspace(0, 1, n + 1)
    g = skewed(x / drive, skew)
    w, h, y, v, out = 2 * math.pi * cycles, 1 / n, 0.0, 0.0, [0.0]
    for k in range(n):
        v += h * (w * w * (g[k + 1] - y) - 2 * zeta * w * v)
        y += h * v
        out.append(y)
    out = np.array(out)
    return x, out + (1 - out) * ol.smooth((x - 0.8) / 0.2)


@functools.lru_cache(64)
def _bezier(a, b, c, d):
    s = np.linspace(0, 1, 2001)
    f = lambda p, q: 3 * (1 - s) ** 2 * s * p + 3 * (1 - s) * s ** 2 * q + s ** 3
    return f(a, c), f(b, d)


@functools.lru_cache(64)
def _drop(e):
    """Queda livre e quiques: cada altura vale e² da anterior. Devolve os instantes de contato, com fim em 0,97."""
    T = [1.0]
    while e > 0 and e ** len(T) > 0.07:
        T.append(T[-1] + 2 * e ** len(T))
    return np.array(T) * 0.97 / T[-1]


def drop(x, e):
    x = ol.clamp01(np.asarray(x, float))
    T = _drop(e)
    y = np.minimum((x / T[0]) ** 2, 1)
    for k in range(1, len(T)):
        u = (x - T[k - 1]) / (T[k] - T[k - 1])
        y = np.where((u > 0) & (u < 1), 1 - e ** (2 * k) * 4 * u * (1 - u), y)
    return y


EASE = {
    "linear": lambda x: x,
    "smoothstep": lambda x: x * x * (3 - 2 * x),
    "quint": ol.smooth,
    "in": lambda x: x ** 3,
    "out": lambda x: 1 - (1 - x) ** 3,
    "in-out": lambda x: np.where(x < .5, 4 * x ** 3, 1 - (2 - 2 * x) ** 3 / 2),
    "strike": lambda x: x ** 2.4,  # golpe: chega em velocidade máxima, para bater
}


def curve(x, spec, secs=1.0):
    """spec: move/ator com `ease`, `feel`, `overshoot`. secs: quanto dura este trecho em segundos."""
    x = ol.clamp01(np.asarray(x, float))
    e, f = spec.get("ease"), FEEL.get(spec.get("feel"), {})
    if spec.get("feel") and not f:
        raise ValueError(f"feel '{spec['feel']}' não existe; use {' '.join(FEEL)}")
    if e == "drop":
        return drop(x, spec.get("bounce", f.get("bounce", 0.3)))
    if isinstance(e, (list, tuple)):
        return np.interp(x, *_bezier(*map(float, e)))
    if isinstance(e, dict) or (not e and "overshoot" not in spec and f.get("hz")):
        q = {**{"hz": 2.5, "zeta": .4, "drive": .6, "skew": 1.0}, **f, **(e if isinstance(e, dict) else {})}
        return np.interp(x, *_spring(round(q["hz"] * secs, 2), q["zeta"], q["drive"], q["skew"]))
    if e:
        if e not in EASE:
            raise ValueError(f"ease '{e}' não existe; use {' '.join(EASE)} drop, [x1,y1,x2,y2] ou {{hz, zeta}}")
        return EASE[e](x)
    if f:
        return skewed(x, f["skew"]) + ol.spring(x, spec.get("overshoot", 0)) - ol.smooth(x)
    return ol.spring(x, spec.get("overshoot", 0.0))


def staged(t, mv, phase, stagger=0.35, overshoot=0.0, window=None):
    """Progresso local: cada ponto (phase 0..1) parte com atraso; todos terminam na janela."""
    a, b = window or mv["window"]
    st = mv.get("stagger", FEEL.get(mv.get("feel"), {}).get("stagger", stagger))
    span = max((b - a) * (1 - st), 1e-6)
    if overshoot and not {"overshoot", "ease", "feel"} & set(mv):
        mv = {**mv, "overshoot": overshoot}
    return curve((t - a - (b - a) * st * np.asarray(phase)) / span, mv, span * DUR[0])


def stretch(v, feel, size):
    """Alongamento pela velocidade (unidades/s) com volume constante: (na direção, nas transversais em 3D)."""
    s = 1 + FEEL.get(feel, {}).get("stretch", 0) * math.tanh(abs(v) / max(6 * size, 1e-9))
    return s, 1 / math.sqrt(s)


def contacts(mv):
    """Instantes (0..1 da peça) em que bater é intencional: a auditoria não os acusa."""
    if mv.get("type") == "hop":
        return list(mv["window"])
    if mv.get("ease") == "strike":
        return [mv["window"][1]]
    if mv.get("ease") != "drop":
        return []
    a, b = mv["window"]
    st = mv.get("stagger", FEEL.get(mv.get("feel"), {}).get("stagger", 0.35))
    T = _drop(mv.get("bounce", FEEL.get(mv.get("feel"), {}).get("bounce", 0.3)))
    return [a + (b - a) * (st * p + (1 - st) * q) for p in np.linspace(0, 1, 9) for q in T]


def moves(piece):
    """Tudo o que tem janela dentro de uma peça do plano."""
    q = [piece] + piece.get("moves", []) + piece.get("texts", [])
    q += [piece[k] for k in ("assemble",) if k in piece]
    return [m for m in q if "window" in m]


def pieces(plan):
    out = [(k, d) for k in ("volumes", "grains", "surfaces", "blocks", "letters", "actors") for d in plan.get(k, [])]
    r = plan.get("rig", {})
    return out + [(k, d) for k in ("strands", "membranes", "spheres") for d in r.get(k, [])]


def inherit(plan):
    """Quem não diz como se move herda do material: move.feel > peça.feel > material.feel > tipo de superfície."""
    DUR[0] = plan["meta"]["duration"]
    M = {**plan.get("materials", {}), **plan.get("rig", {}).get("materials", {})}
    of = lambda n: M.get(n, {}).get("feel") if isinstance(n, str) else None
    for kind, d in pieces(plan):
        for i, m in enumerate(d.get("moves", []) if "stages" in d else []):  # cada passagem se move como a matéria aonde chega
            e = d["stages"][i + 1]
            f = of(e.get("material") or e.get("inside", {}).get("material"))
            if f:
                m.setdefault("feel", f)
        for m in moves(d):
            own = of(m.get("material")) if m is not d else None
            f = m.get("feel") or own or d.get("feel") or of(d.get("material")) or (KIND.get(d.get("kind")) if kind == "surfaces" else None)
            if f:
                m["feel"] = f


# ---------- trajetória com aceleração contínua ----------
def path(T, val, t, speeds=None):
    """Hermite quíntica: passa em cada quadro-chave, sem parada no meio, sem salto de velocidade ou de aceleração.
    speeds: {índice: velocidade} impõe a velocidade naquele quadro-chave (as pontas param, se nada for dito)."""
    if len(T) == 1:
        return val[0].copy()
    h, d = np.diff(T)[:, None], np.diff(val, axis=0) / np.diff(T)[:, None]
    m, c = np.zeros_like(val), np.zeros_like(val)
    with np.errstate(divide="ignore", invalid="ignore"):
        w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
        m[1:-1] = np.where(d[:-1] * d[1:] > 0, (w1 + w2) / (w1 / d[:-1] + w2 / d[1:]), 0)  # nunca ultrapassa o quadro-chave
    for i, v in (speeds or {}).items():
        m[i] = v
    left = (2 * m[:-1] + 4 * m[1:] - 6 * d) / h  # aceleração de cada lado do quadro-chave
    right = (6 * d - 4 * m[:-1] - 2 * m[1:]) / h
    c[1:-1] = np.where((d[:-1] == 0) | (d[1:] == 0), 0, (left[:-1] + right[1:]) / 2)
    i = int(np.clip(np.searchsorted(T, t, side="right") - 1, 0, len(T) - 2))
    H, x = h[i, 0], float(np.clip((t - T[i]) / h[i, 0], 0, 1))
    p0, p1, v0, v1, a0, a1 = val[i], val[i + 1], m[i] * H, m[i + 1] * H, c[i] * H * H, c[i + 1] * H * H
    D = p1 - p0
    return (p0 + v0 * x + a0 / 2 * x ** 2 + (10 * D - 6 * v0 - 4 * v1 - 1.5 * a0 + .5 * a1) * x ** 3
            + (-15 * D + 8 * v0 + 7 * v1 + 1.5 * a0 - a1) * x ** 4 + (6 * D - 3 * (v0 + v1) - .5 * (a0 - a1)) * x ** 5)


def drift(t, seed, hz):
    """Ruído suave (-1..1) para câmera na mão: soma de senos incomensuráveis, sem repetição visível."""
    w = 2 * math.pi * hz * t * DUR[0]
    return sum(math.sin(w * f + seed * p) / k for f, p, k in ((1, 1.7, 1), (1.618, 3.1, 1.7), (2.414, 5.3, 2.9))) / 1.93


if __name__ == "__main__":
    x = np.linspace(0, 1, 2001)
    print(f"{'feel':9}{'pico em':>9}{'passa':>8}{'assenta em':>12}   (trecho de 1,5 s)")
    for k in FEEL:
        y = curve(x, {"feel": k}, 1.5)
        off = np.flatnonzero(abs(y - 1) > .01)
        print(f"{k:9}{x[np.gradient(y).argmax()] * 1.5:8.2f}s{(y.max() - 1) * 100:7.1f}%{x[off[-1]] * 1.5:11.2f}s")
