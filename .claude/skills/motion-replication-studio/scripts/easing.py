"""Ajuste de curvas de animação. Importado por track.py e camera.py; também roda sozinho.

  easing.py --values 0,3,18,52,81,95,99,100 --fps 30

As fórmulas nomeadas são as do código-fonte do GSAP 3, então o nome devolvido pode ser usado direto.
"""
from __future__ import annotations

import argparse
import json
from functools import lru_cache

import numpy as np
from scipy.optimize import least_squares

TAU = 2 * np.pi


def _io(f_in):
    return lambda p: np.where(p < 0.5, f_in(np.clip(p * 2, 0, 1)) / 2, 1 - f_in(np.clip((1 - p) * 2, 0, 1)) / 2)


def _family(name, f_in):
    return {f"{name}.in": f_in, f"{name}.out": lambda p, f=f_in: 1 - f(1 - p), f"{name}.inOut": _io(f_in)}


NAMED = {"none": lambda p: p}
for _k in range(1, 5):
    NAMED |= _family(f"power{_k}", lambda p, k=_k: p ** (k + 1))
NAMED |= _family("sine", lambda p: 1 - np.cos(p * np.pi / 2))
NAMED |= _family("circ", lambda p: 1 - np.sqrt(np.clip(1 - p * p, 0, 1)))
NAMED |= _family("expo", lambda p: 2 ** (10 * (p - 1)) * p + p**6 * (1 - p))


def back_out(p, s):
    q = p - 1
    return q * q * ((s + 1) * q + s) + 1


def elastic_out(p, amp, period):
    p1 = max(amp, 1.0)
    p2 = period / (amp if amp < 1 else 1)
    p3 = p2 / TAU * np.arcsin(1 / p1)
    return np.where(p >= 1, 1.0, p1 * 2 ** (-10 * p) * np.sin((p - p3) * TAU / p2) + 1)


def bezier(p, x1, y1, x2, y2):
    """cubic-bezier do CSS: resolve x(u)=p por bissecção (x é monótono com x1,x2 em [0,1])."""
    p = np.asarray(p, float)
    lo, hi = np.zeros_like(p), np.ones_like(p)
    for _ in range(26):
        u = (lo + hi) / 2
        x = 3 * (1 - u) ** 2 * u * x1 + 3 * (1 - u) * u * u * x2 + u**3
        lo, hi = np.where(x < p, u, lo), np.where(x < p, hi, u)
    u = (lo + hi) / 2
    return 3 * (1 - u) ** 2 * u * y1 + 3 * (1 - u) * u * u * y2 + u**3


def shape(name):
    """Função de uma curva pelo nome GSAP, com ou sem parâmetros."""
    if name in NAMED:
        return NAMED[name]
    base, args = name.split("(")
    v = [float(x) for x in args.rstrip(")").split(",")]
    if base == "elastic.out":
        return lambda p: elastic_out(p, *v)
    out = lambda p: back_out(p, v[0])
    if base == "back.out":
        return out
    if base == "back.in":
        return lambda p: 1 - out(1 - p)
    return lambda p: np.where(p < 0.5, (1 - out(1 - p * 2)) / 2, 0.5 + out((p - 0.5) * 2) / 2)


@lru_cache(maxsize=256)
def css_of(name):
    """cubic-bezier mais próximo de uma curva nomeada e o erro da aproximação; elastic não cabe em um bezier."""
    if name.startswith("elastic"):
        return None, None
    p = np.linspace(0, 1, 41)
    y, best = shape(name)(p), None
    for x0 in ((0.25, 0.1, 0.25, 1.0), (0.7, 0.05, 0.3, 0.95), (0.5, 0.05, 0.9, 0.5), (0.15, 0.6, 0.4, 1.0)):
        r = least_squares(lambda q: bezier(p, *q) - y, x0, bounds=((0, -2, 0, -2), (1, 3, 1, 3)), max_nfev=200)
        if best is None or r.cost < best.cost:
            best = r
    return tuple(best.x), float(np.sqrt(np.mean(best.fun**2)))


def fit(values, fps, start_frame=0):
    """Ajusta v(t) = a + (b-a)·ease((t-t0)/d), com t0 e d livres (o movimento real começa entre quadros)."""
    v = np.asarray(values, float)
    ok = np.isfinite(v)
    n = len(v)
    if ok.sum() < 4:
        return None
    t = np.arange(n, dtype=float)
    a0, b0 = v[ok][0], v[ok][-1]
    span = b0 - a0
    full = np.nanmax(v) - np.nanmin(v)
    if full < 1e-9:
        return None
    if abs(span) < 0.15 * full:
        return {"kind": "vai-e-volta", "from": a0, "to": b0, "peak": float(v[ok][np.argmax(np.abs(v[ok] - a0))]),
                "note": "retorna ao valor inicial: divida no extremo e ajuste cada metade"}
    y = (v - a0) / span
    tt, yy = t[ok], y[ok]

    def ends(e):
        """Valores inicial e final ótimos para uma forma e(p): são lineares, então saem em forma fechada."""
        A = np.stack([1 - e, e], 1)
        q, *_ = np.linalg.lstsq(A, yy, rcond=None)
        return np.clip(q, (-0.08, 0.85), (0.08, 1.15))

    STARTS = ((0.0, n - 1.0), (0.0, (n - 1) * 0.75), (0.5, n - 2.0), (0.0, (n - 1) * 1.15))

    def solve(func, extra0=(), lb=(), ub=()):
        best = None

        def model(q):
            e = func(np.clip((tt - q[0]) / q[1], 0, 1), *q[2:])
            a, b = ends(e)
            return a + (b - a) * e, a, b

        # A primeira e a última amostra são quase sempre repouso: d começa perto de n-1.
        for t0, d in STARTS:
            if best and best[0] < 0.004:
                break
            lo = [-1.5, 0.8, *lb]
            hi = [max(1.5, n * 0.45), n * 1.6 + 1, *ub]
            x0 = np.clip([t0, max(d, 1.0), *extra0], np.add(lo, 1e-6), np.subtract(hi, 1e-6))
            r = least_squares(lambda q: model(q)[0] - yy, x0, bounds=(lo, hi), max_nfev=60)
            rm = float(np.sqrt(np.mean(r.fun**2)))
            if best is None or rm < best[0]:
                _, a, b = model(r.x)
                best = (rm, np.r_[r.x[:2], a, b, r.x[2:]])
        return best

    def coarse(func):
        e = [func(np.clip((tt - t0) / max(d, 1), 0, 1)) for t0 in np.linspace(0, n * 0.3, 4) for d in np.linspace(0.4, 1.2, 6) * (n - 1)]
        return min(float(np.mean((x[0] + (x[1] - x[0]) * k - yy) ** 2)) for k in e for x in [ends(k)])

    cands = []
    # Triagem barata de todas as famílias; só as oito melhores recebem o ajuste fino.
    for name, f in sorted(NAMED.items(), key=lambda kv: coarse(kv[1]))[:8]:
        r = solve(lambda p, f=f: f(p))
        if r:
            cands.append((r[0], name, r[1], {}))
    over = float(max(np.nanmax(y) - 1, 0))
    under = float(max(-np.nanmin(y), 0))
    if over > 0.015:
        r = solve(back_out, (1.7,), (0.05,), (8,))
        if r:
            cands.append((r[0], f"back.out({r[1][4]:.2f})", r[1], {"overshoot": r[1][4]}))
        # Elastic só se a curva passa do alvo e depois volta para aquém dele; um único excesso é back.
        rebound = float(1 - yy[int(np.argmax(yy)) :].min())
        if rebound > 0.012:
            for per in (0.2, 0.3, 0.45, 0.7):
                r = solve(elastic_out, (1.0, per), (0.3, 0.1), (3, 1.5))
                if r:
                    cands.append((r[0], f"elastic.out({r[1][4]:.2f},{r[1][5]:.2f})", r[1], {"amplitude": r[1][4], "period": r[1][5]}))
    if under > 0.015:
        r = solve(lambda p, s: 1 - back_out(1 - p, s), (1.7,), (0.05,), (8,))
        if r:
            cands.append((r[0], f"back.in({r[1][4]:.2f})", r[1], {"overshoot": r[1][4]}))
    if over > 0.015 and under > 0.015:
        def bio(p, s):
            return np.where(p < 0.5, (1 - back_out(1 - p * 2, s)) / 2, 0.5 + back_out((p - 0.5) * 2, s) / 2)
        r = solve(bio, (1.7,), (0.05,), (8,))
        if r:
            cands.append((r[0], f"back.inOut({r[1][4]:.2f})", r[1], {"overshoot": r[1][4]}))
    bz = None
    for x0 in ((0.25, 0.1, 0.25, 1.0), (0.7, 0.0, 0.3, 1.0), (0.5, 0.0, 0.9, 0.5)):
        r = solve(bezier, x0, (0, -1.5, 0, -1.5), (1, 2.5, 1, 2.5))
        if r and (bz is None or r[0] < bz[0]):
            bz = r
    if not cands or not bz:
        return None
    cands.sort(key=lambda c: c[0])
    named = cands[0]
    # Prefere a curva nomeada quando ela explica os dados quase tão bem: é mais provável ser a do autor.
    use_named = named[0] <= bz[0] * 1.3 + 0.0025
    rmse, name, q = (named[0], named[1], named[2]) if use_named else (bz[0], "cubic-bezier", bz[1])
    b, css_err = bz[1][4:], 0.0
    if use_named:
        # O CSS tem de valer com ESTE início e ESTA duração: aproxima a curva escolhida, não os dados de novo.
        b, css_err = css_of(name)
    css = None if b is None else f"cubic-bezier({b[0]:.3f},{b[1]:.3f},{b[2]:.3f},{b[3]:.3f})"
    vel = np.abs(np.gradient(np.where(ok, v, np.interp(t, tt, v[ok]))))
    seen, ambiguous = {name.split("(")[0]}, []
    for c in cands:
        fam = c[1].split("(")[0]
        if fam not in seen and c[0] <= rmse * 1.25 + 0.0015:
            ambiguous.append(c[1])
        seen.add(fam)
    return {
        "kind": "curva", "ease": name, "gsap": name if use_named else f'CustomEase.create("ref","M0,0 C{b[0]:.3f},{b[1]:.3f} {b[2]:.3f},{b[3]:.3f} 1,1")',
        "css": css, "css_error": css_err, "rmse": rmse,
        "start_frame": start_frame + q[0], "start_time": (start_frame + q[0]) / fps, "duration": q[1] / fps, "duration_frames": q[1],
        "from": a0 + span * q[2], "to": a0 + span * q[3], "peak_velocity_per_s": float(vel.max() * fps),
        "peak_velocity_at": float(np.argmax(vel) / max(n - 1, 1)), "overshoot": over, "anticipation": under, "samples": int(ok.sum()),
        "alternatives": ambiguous[:3],
        "confidence": "baixa" if ok.sum() < 6 or rmse > 0.05 else "média" if ambiguous or rmse > 0.02 else "alta",
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--values", required=True, help="valores por quadro, separados por vírgula")
    ap.add_argument("--fps", type=float, required=True)
    ap.add_argument("--start-frame", type=int, default=0)
    a = ap.parse_args()
    r = fit([float(x) for x in a.values.split(",")], a.fps, a.start_frame)
    if not r:
        raise SystemExit("Poucos dados ou valor constante")
    print(json.dumps(r, ensure_ascii=False, indent=1, default=float))


if __name__ == "__main__":
    main()
