#!/usr/bin/env python3
"""Canais: todo valor que muda no tempo (posição, giro, zoom, relógio) é um canal, função pura do tempo do plano, em segundos.
Um canal se descreve por UMA destas formas (JSON):
  3 | [1, 2]                                             constante
  {"keys": [{"at": 0, "v": 0}, {"at": 1.2, "v": 9, "ease": "out"}]}   quadros-chave; também [[0, 0], [1.2, 9, "out"]]
  {"spring": <canal>, "hz": 2, "zeta": .3}               massa presa por mola ao outro canal: atrasa, passa, assenta
  {"throw": {"at": [a, b], "from": [x, y], "to": [x, y], "height": h, "bounce": .5}}   voo com gravidade única, e quiques
  {"kick": {"at": t, "amount": 8, "hz": 5, "decay": 4}}  impulso que decai: tremor, badalo, coice
  {"noise": {"amount": .2, "hz": .4, "seed": 1}}         deriva suave, sem repetição visível
  {"of": "nome", "gain": 1, "delay": .1, "deriv": 0}     outro canal, atrasado, amplificado ou derivado; "limit" satura
  {"sum": [<canal>, ...]}
Chave de quadro-chave: ease (chegada deste trecho: nome, [x1,y1,x2,y2] ou {hz, zeta}), feel (material), speed (velocidade ao passar), hold (fica no valor anterior até aqui)."""
import math, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))


def studio():
    """A engine anima o que o OMNIMORPH STUDIO desenha: os dois ficam lado a lado, ou OMNIMORPH_STUDIO aponta para ele."""
    for d in (os.environ.get("OMNIMORPH_STUDIO"), os.path.join(HERE, "..", "..", "omnimorph-studio")):
        if d and os.path.exists(os.path.join(d, "scripts", "motion.py")):
            return os.path.abspath(d)
    sys.exit("OMNIMORPH STUDIO não encontrado: instale a pasta omnimorph-studio ao lado desta, ou aponte OMNIMORPH_STUDIO para ela")


sys.path.insert(0, os.path.join(studio(), "scripts"))
import motion as mo  # noqa: E402

BAKE = 960  # passos por segundo ao integrar molas
KINDS = "keys spring throw kick noise of sum"
OPTS = {"keys": "", "spring": "hz zeta", "throw": "", "kick": "", "noise": "", "of": "gain delay deriv limit axis smooth", "sum": ""}
SUB = {"throw": "at from to height bounce friction up feel", "kick": "at amount hz decay", "noise": "amount hz seed"}
KEY = "at v ease feel speed hold why"


def vec(v):
    return np.atleast_1d(np.asarray(v, float))


def known(d, allowed, where):
    for k in d:
        if k not in allowed.split():
            raise ValueError(f"{where}: '{k}' não existe; use {allowed}")


def norm_keys(ks, when=float):
    out = []
    for k in ks:
        if not isinstance(k, dict):
            k = {"at": k[0], "v": k[1], **({"ease": k[2]} if len(k) > 2 else {})}
        known(k, KEY, "quadro-chave")
        out.append({**k, "at": when(k["at"]), "v": vec(k["v"])})
    if any(b["at"] <= a["at"] for a, b in zip(out, out[1:])):
        raise ValueError(f"quadros-chave fora de ordem ou no mesmo instante: {[round(k['at'], 3) for k in out]}")
    return out


def keyed(ks, free_ends=False):
    """Sem `ease`, a curva atravessa os quadros-chave sem parar. Com `ease`, aquele trecho sai e chega parado (ou como a curva mandar).
    free_ends: as pontas mantêm a velocidade média do trecho (relógio), em vez de partir do repouso."""
    T = np.array([k["at"] for k in ks])
    V = np.stack([k["v"] for k in ks])
    if len(ks) == 1:
        return lambda t: V[0].copy()
    own = [bool({"ease", "feel", "hold"} & set(k)) for k in ks]  # own[i]: o trecho i-1 -> i tem curva própria
    runs, a = [], 0
    for i in range(1, len(ks) + 1):  # trechos livres seguidos formam uma só curva contínua
        if i == len(ks) or own[i]:
            if i - 1 > a:
                sp = {j - a: ks[j]["speed"] * np.ones(V.shape[1]) for j in range(a, i) if "speed" in ks[j]}
                if free_ends:
                    if a == 0:
                        sp.setdefault(0, (V[1] - V[0]) / (T[1] - T[0]))
                    if i == len(ks):
                        sp.setdefault(i - 1 - a, (V[i - 1] - V[i - 2]) / (T[i - 1] - T[i - 2]))
                runs.append((a, i - 1, sp))
            a = i
    seg = {j: r for r in runs for j in range(r[0], r[1])}

    def at(t):
        if t <= T[0]:
            return V[0].copy()
        if t >= T[-1]:
            return V[-1].copy()
        i = int(np.searchsorted(T, t, side="right") - 1)
        if i in seg:
            a, b, sp = seg[i]
            return mo.path(T[a:b + 1], V[a:b + 1], t, sp)
        k = ks[i + 1]
        if k.get("hold"):
            return V[i].copy()
        d = T[i + 1] - T[i]
        return V[i] + (V[i + 1] - V[i]) * float(mo.curve((t - T[i]) / d, k, d))
    return at


def sampled(ts, Y):
    def at(t):
        x = min(max((t - ts[0]) / (ts[1] - ts[0]), 0), len(ts) - 1.000001)
        i = int(x)
        return Y[i] + (Y[i + 1] - Y[i]) * (x - i)
    return at


def spring(target, dur, hz, zeta):
    ts = np.arange(0, dur + .5, 1 / BAKE)
    G, w, h = np.stack([target(t) for t in ts]), 2 * math.pi * hz, 1 / BAKE
    y, v, out = G[0].copy(), np.zeros(G.shape[1]), [G[0].copy()]
    for g in G[1:]:
        v = v + h * (w * w * (g - y) - 2 * zeta * w * v)
        y = y + h * v
        out.append(y)
    return sampled(ts, np.array(out))


def throw(d, when):
    """Uma só gravidade para o voo inteiro: a altura e a duração a determinam. Devolve (função, contatos, instante do ápice)."""
    known(d, SUB["throw"], "throw")
    (a, b), p, q = map(when, d["at"]), vec(d["from"]), vec(d["to"])
    up, sg = {"y": (1, -1), "-y": (1, 1), "z": (2, 1)}[d.get("up", "z" if len(p) == 3 else "y")]  # em 2D a tela cresce para baixo
    f = mo.FEEL.get(d.get("feel"), {})
    y0, y1 = sg * p[up], sg * q[up]
    top = max(y0, y1) + d.get("height", 0)
    r, s = math.sqrt(max(top - y0, 0)), math.sqrt(max(top - y1, 0))
    if r + s < 1e-9:
        raise ValueError("throw: sem altura nem queda não há voo; informe height")
    g = 2 * (r + s) ** 2 / (b - a) ** 2
    v0, vh, e = math.sqrt(2 * g) * r, (q - p) / (b - a), d.get("bounce", f.get("bounce", 0))
    vh[up] = 0
    hit, land = [b], math.sqrt(2 * g) * s
    while e > 0 and land * e ** len(hit) > .06 * land and len(hit) < 12:
        hit.append(hit[-1] + 2 * land * e ** len(hit) / g)
    slide = (hit[-1] - b) * (1 - d.get("friction", f.get("friction", .5))) if len(hit) > 1 else 0  # segue deslizando e para

    def at(t):
        u = min(max(t, a), b) - a
        out = p + vh * u
        if t < b:
            y = y0 + v0 * u - g * u * u / 2
        else:
            y = y1
            if slide:
                x = min((t - b) / (hit[-1] - b), 1)
                out = out + vh * slide * (1 - (1 - x) ** 3) / 3
            for i in range(1, len(hit)):
                if hit[i - 1] <= t < hit[i]:
                    w = t - hit[i - 1]
                    y = y1 + land * e ** i * w - g * w * w / 2
        out[up] = sg * y
        return out
    return at, hit, a + v0 / g, a


class Bank:
    """Os canais de um plano, por nome, resolvidos sob demanda. `contacts` guarda os instantes em que o tranco é intencional."""

    def __init__(s, specs, dur, when=float):
        s.specs, s.dur, s.when, s.made, s.contacts, s.events, s._open = specs, dur, when, {}, [], {}, []

    def get(s, name):
        if name not in s.made:
            if name not in s.specs:
                raise ValueError(f"canal '{name}' não existe; há {' '.join(s.specs) or 'nenhum'}")
            if name in s._open:
                raise ValueError(f"canais em círculo: {' -> '.join(s._open + [name])}")
            s._open.append(name)
            s.made[name] = s.make(s.specs[name], name)
            s._open.pop()
        return s.made[name]

    def make(s, d, name=""):
        if isinstance(d, str):
            return s.get(d)
        if isinstance(d, (int, float)) or isinstance(d, list) and d and isinstance(d[0], (int, float)):
            c = vec(d)
            return lambda t: c.copy()
        if isinstance(d, list):
            d = {"keys": d}
        kind = [k for k in KINDS.split() if k in d]
        if len(kind) != 1:
            raise ValueError(f"canal {name or d}: use exatamente uma destas formas: {KINDS}")
        kind = kind[0]
        known(d, f"{kind} why {OPTS[kind]}", f"canal {name or kind}")
        if kind == "keys":
            return keyed(norm_keys(d["keys"], s.when))
        if kind == "spring":
            return spring(s.make(d["spring"]), s.dur, d.get("hz", 2), d.get("zeta", .35))
        if kind == "sum":
            fs = [s.make(q) for q in d["sum"]]
            return lambda t: sum(f(t) for f in fs)
        if kind == "throw":
            f, hits, apex, go = throw(d["throw"], s.when)
            s.contacts += [go] + hits
            if name:
                s.events.update({f"{name}.go": go, f"{name}.apex": apex, f"{name}.rest": hits[-1], f"{name}.hit": hits[0],
                                 **{f"{name}.hit{i + 1}": h for i, h in enumerate(hits)}})
            return f
        if kind == "kick":
            q = d["kick"]
            known(q, SUB["kick"], "kick")
            ts = [s.when(x) for x in (q["at"] if isinstance(q["at"], list) else [q["at"]])]
            A, w, k = vec(q["amount"]), 2 * math.pi * q.get("hz", 5), q.get("decay", 4)
            s.contacts += ts
            return lambda t: sum((A * math.exp(-k * (t - x)) * math.sin(w * (t - x)) for x in ts if t > x), np.zeros(len(A)))
        if kind == "noise":
            q = d["noise"]
            known(q, SUB["noise"], "noise")
            A, hz, seed = vec(q["amount"]), q.get("hz", .4), q.get("seed", 1)
            return lambda t: A * np.array([sum(math.sin(2 * math.pi * hz * t * f + (seed + 7 * i) * p) / k for f, p, k in ((1, 1.7, 1), (1.618, 3.1, 1.7), (2.414, 5.3, 2.9))) / 1.93
                                           for i in range(len(A))])
        f, n, h = s.make(d["of"]), d.get("deriv", 0), d.get("smooth", .05)
        gain, lag, lim, ax = d.get("gain", 1), d.get("delay", 0), d.get("limit"), d.get("axis")
        if n not in (0, 1, 2):
            raise ValueError("deriv: 0 (valor), 1 (velocidade) ou 2 (aceleração)")

        def of(t):
            t -= lag
            v = f(t) if n == 0 else (f(t + h) - f(t - h)) / (2 * h) if n == 1 else (f(t + h) - 2 * f(t) + f(t - h)) / h ** 2
            v = (v if ax is None else v[ax:ax + 1]) * gain
            return lim * np.tanh(v / lim) if lim else v
        return of


def breaks(f, dur, declared=(), rate=240, jump=.6):
    """Descontinuidade de verdade em f(t): salto de valor ou de velocidade que não some quando se olha mais de perto.
    Movimento rápido porém contínuo encolhe com o passo; salto não."""
    ts = np.arange(0, dur + 1e-9, 1 / rate)
    X = np.stack([np.atleast_1d(f(t)) for t in ts]).astype(float)
    if len(ts) < 5:
        return []
    size = float(np.ptp(X, 0).max())
    if size < 1e-6:
        return []
    out, busy = [], []
    for order, name, lim in ((1, "posição", .02), (2, "velocidade", jump)):
        D = np.abs(np.diff(X, order, axis=0)).max(1) / size * (1 if order == 1 else rate)
        for i in np.argsort(-D)[:12]:
            if D[i] < lim:
                break
            t = float(ts[i + order - 1] if order == 2 else (ts[i] + ts[i + 1]) / 2)
            if any(abs(t - c) < .02 for c in declared) or any(abs(t - c) < .05 for c in busy):
                continue
            a, b, seen = float(ts[i]), float(ts[i + order]), D[i]
            for _ in range(5):  # aproxima do ponto suspeito
                q = np.linspace(a, b, 9)
                Y = np.stack([np.atleast_1d(f(x)) for x in q])
                h = q[1] - q[0]
                d = np.abs(np.diff(Y, order, axis=0)).max(1) / size / (1 if order == 1 else h)
                j = int(d.argmax())
                seen, a, b = float(d[j]), float(q[max(j - 1, 0)]), float(q[min(j + order + 1, 8)])
                if b - a < 3 / BAKE and order == 2:  # abaixo disso mede-se a amostragem da mola, não o movimento
                    break
            if seen > .55 * D[i] and seen > lim:
                busy.append(t)
                out.append({"t": round(t, 3), "de": name, "tamanho": round(seen, 2)})
    return sorted(out, key=lambda x: x["t"])


if __name__ == "__main__":
    print(__doc__)
