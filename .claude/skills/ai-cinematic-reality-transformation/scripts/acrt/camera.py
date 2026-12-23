"""Modulo F: camera 2.5D. Pessoa e cenario sao planos em profundidades diferentes (paralaxe real entre eles)."""
import math

from .common import AcrtError, smoothstep

LOCAL = {"static", "push-in", "pull-out", "travelling", "dolly-zoom", "reframe"}
GENERATIVE = {"orbit", "fpv", "drone", "macro", "perspective-change", "bullet-time"}
BG_BASE = 1.10     # sobra do cenario para a camera andar sem mostrar borda


def validate(moves, duration):
    if not moves:
        return
    t = 0.0
    for m in moves:
        if m["move"] not in LOCAL | GENERATIVE:
            raise AcrtError(f"movimento desconhecido: {m['move']}. Locais: {sorted(LOCAL)}; generativos: {sorted(GENERATIVE)}")
        if not m.get("intent"):
            raise AcrtError(f"movimento '{m['move']}' em {m['start']}s sem 'intent': todo movimento precisa de razao narrativa")
        if abs(m["start"] - t) > 0.05:
            raise AcrtError(f"camera com lacuna ou sobreposicao em {t}s")
        for k in ("from", "to"):
            z = m.get(k, {}).get("zoom", 1)
            if not 0 <= m.get(k, {}).get("drop", 0) <= .3:
                raise AcrtError("drop precisa ficar entre 0 e 0.3")
            if not 1 <= z <= 2.5:
                raise AcrtError("zoom local precisa ficar entre 1 e 2.5")
        t = m["end"]
    if abs(t - duration) > 0.1:
        raise AcrtError(f"camera cobre {t}s, mas o trecho tem {duration}s")


def _ease(m, t):
    p = (t - m["start"]) / max(m["end"] - m["start"], 1e-6)
    return min(max(p, 0), 1) if m.get("ease") == "linear" else smoothstep(p)


def pose(moves, t, handheld=0.0):
    """zoom/centro da pessoa e zoom/deslocamento do cenario no instante t."""
    m = next((m for m in moves if m["start"] <= t < m["end"]), moves[-1]) if moves else \
        {"move": "static", "start": 0, "end": 1}
    a, b = m.get("from", {}), m.get("to", m.get("from", {}))
    p = _ease(m, t)
    g = lambda k, d: a.get(k, d) + (b.get(k, a.get(k, d)) - a.get(k, d)) * p
    zoom, x, y = g("zoom", 1.0), g("x", 0.5), g("y", 0.4)
    par = m.get("parallax", 0.35)
    bg = g("bg_zoom", 1 + (zoom - 1) * par)
    hx = handheld * (math.sin(t * 1.7) + 0.5 * math.sin(t * 3.1 + 1)) * 0.002
    hy = handheld * (math.sin(t * 1.3 + 2) + 0.5 * math.sin(t * 2.7)) * 0.0015
    return {"zoom": zoom + abs(handheld) * 0.006, "x": x, "y": y, "bg_zoom": bg, "bg_x": (x - 0.5) * par, "hx": hx, "hy": hy, "drop": g("drop", 0.0)}


def fg_matrix(c, sw, sh, w, h):
    """origem -> saida. Zoom em torno de (x, y); a base da imagem nunca sobe acima da base do quadro."""
    k = max(w / sw, h / sh)
    s = k * c["zoom"]
    ox, oy = (w - sw * k) / 2, (h - sh * k) / 2
    tx = w / 2 - (c["x"] * w) * c["zoom"] + ox * c["zoom"] + c["hx"] * w
    ty = c["y"] * h * (1 - c["zoom"]) + oy * c["zoom"] + c["hy"] * h + c.get("drop", 0) * h     # drop: desce a pessoa no quadro (folga acima da cabeca)
    ty = max(ty, h - sh * s)
    return [[s, 0, tx], [0, s, ty]]


def bg_matrix(c, pw, ph, w, h):
    s = max(w / pw, h / ph) * BG_BASE * c["bg_zoom"]
    mx, my = (pw * s - w) / 2, (ph * s - h) / 2
    dx = min(max(-c["bg_x"] * w * c["bg_zoom"] + c["hx"] * w * .4, -mx), mx)
    dy = min(max(c["hy"] * h * .4, -my), my)
    return [[s, 0, -mx + dx], [0, s, -my + dy]]
