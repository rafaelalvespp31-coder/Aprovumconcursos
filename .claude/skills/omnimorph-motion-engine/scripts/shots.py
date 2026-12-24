"""Planos: cada um pega uma cena do OMNIMORPH STUDIO (ou quadros prontos) e lhe dá relógio, camadas e câmera próprios.
Três tempos que não se misturam: tempo do filme (global), tempo do plano (tau, em segundos) e tempo da cena de origem (o relógio diz qual)."""
import copy, fnmatch, glob, hashlib, json, math, os, re, subprocess, tempfile
import numpy as np
from PIL import Image
import channels as ch
from channels import mo
import omnilib as ol

SHOT = "id source set duration until clock channels layers camera join why watch bg"
LAYER = "on pivot move turn scale feel why"
CAMERA = "frame keys add handheld smooth why"
FRAME = "at on fill place azimuth elevation lens fstop roll live why ease"
ADD3, ADD2 = "pan tilt roll dolly", "x y zoom"
CACHE = os.path.join(tempfile.gettempdir(), "omnimorph-motion")


def smooth_track(ts, Y, sigma):
    """Trilha densa e lisa, sem atraso: o operador antecipa. As pontas se prolongam."""
    h = 1 / 120
    n = max(2, int(round((ts[-1] - ts[0]) / h)) + 1)
    x = np.linspace(ts[0], ts[-1], n)
    D = np.stack([np.interp(x, ts, y) for y in Y.T], 1)
    r = int(4 * sigma / h)
    w = np.exp(-.5 * (np.arange(-r, r + 1) * h / max(sigma, 1e-6)) ** 2)
    P = np.pad(D, ((r, r), (0, 0)), "edge")
    return x, np.stack([np.convolve(p, w / w.sum(), "valid") for p in P.T], 1)


def turn2(p, deg):
    a = math.radians(deg)
    return p @ np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])


def turn3(deg):
    a, b, c = np.radians(deg)
    X = np.array([[1, 0, 0], [0, math.cos(a), -math.sin(a)], [0, math.sin(a), math.cos(a)]])
    Y = np.array([[math.cos(b), 0, math.sin(b)], [0, 1, 0], [-math.sin(b), 0, math.cos(b)]])
    Z = np.array([[math.cos(c), -math.sin(c), 0], [math.sin(c), math.cos(c), 0], [0, 0, 1]])
    return Z @ Y @ X


def smear(im, v):
    """Preenche o vão entre duas exposições quando a lente corre muito: média ao longo do vetor v (pixels)."""
    im = np.asarray(im, np.float32)
    v = np.asarray(v, float)
    while np.abs(v).max() > 1.5:
        v = v / 2
        dx, dy = (int(round(q)) for q in v)
        P = np.pad(im, ((abs(dy), abs(dy)), (abs(dx), abs(dx)), (0, 0)), "edge")
        im = (im + P[abs(dy) - dy:abs(dy) - dy + im.shape[0], abs(dx) - dx:abs(dx) - dx + im.shape[1]]) / 2
    return im


class Shot:
    spatial, native, ids = False, True, ()  # native: a câmera é do motor; senão a lente age sobre a imagem

    def __init__(s, d, film, plan, base):
        s.d, s.film, s.plan, s.base, s.id, s.fps = d, film, plan, base, d["id"], film.fps
        s.W, s.H = film.res
        s.lens, s.now, s._held = [], 0.0, (None, None)
        s.marks = {}
        s.setup()
        s.start = film.clock_end
        if "until" in d:
            want = film.when(d["until"]) - s.start
        else:
            want = d.get("duration", s.src)
        s.n = max(2, round(want * s.fps))
        s.dur = s.n / s.fps
        ks = d.get("clock") or [[0, 0], [s.dur, s.src]]
        ks = [k if isinstance(k, dict) else dict(zip(("at", "v", "ease"), k)) for k in ks]
        ks = ch.norm_keys([{**k, "v": s.source_time(k["v"])} for k in ks], s.film_time)
        s.clock_keys = ks
        s._clock = ch.keyed(ks, free_ends=True)
        s.bank = ch.Bank(d.get("channels", {}), s.dur, s.when)
        s.layers = []
        for q in d.get("layers", []):
            ch.known(q, LAYER, f"plano {s.id}, camada")
            on = q["on"] if isinstance(q["on"], list) else [q["on"]]
            if s.ids and not any(fnmatch.fnmatch(i, p) for i in s.ids for p in on):
                raise ValueError(f"plano {s.id}: a camada {on} não encontra ninguém; há {' '.join(s.ids[:30])}")
            s.layers.append((on, q, {k: s.bank.make(q[k]) for k in ("move", "turn", "scale") if k in q}))
        s.set_camera(d.get("camera") or {})

    # tempo ---------------------------------------------------------------
    def clock(s, tau):
        return float(np.clip(s._clock(tau)[0], 0, s.src))

    def film_time(s, x):
        """Instante do plano dito em segundos, batida, 'end' (sem eventos da cena: o relógio ainda não existe)."""
        return float(x) if isinstance(x, (int, float)) else s.film.when(x, s)

    def when(s, x):
        if isinstance(x, (int, float)):
            return float(x)
        name, off = split(x)
        if name in s.marks:  # evento da cena: quando o relógio passa por ele
            ts = np.linspace(0, s.dur, 2001)
            v = np.array([s.clock(t) for t in ts])
            i = int(np.argmax(v >= s.marks[name] - 1e-6))
            if v[i] < s.marks[name] - 1e-3:
                raise ValueError(f"plano {s.id}: o relógio nunca chega a '{name}' ({s.marks[name]:.2f} s da cena)")
            return float(ts[i]) + off
        c = name.rsplit(".", 1)[0]
        if "." in name and c in s.bank.specs:
            s.bank.get(c)
            if name in s.bank.events:
                return s.bank.events[name] + off
        return s.film.when(x, s)

    def source_time(s, v):
        if isinstance(v, (int, float)):
            return float(v)
        name, off = split(v)
        if name == "end":
            return s.src + off
        if name not in s.marks:
            raise ValueError(f"plano {s.id}: a cena não tem '{name}'; eventos: {' '.join(list(s.marks)[:40]) or 'nenhum'}")
        return s.marks[name] + off

    # camadas -------------------------------------------------------------
    def dress(s, name, P, box):
        """Aplica as camadas a uma lista de arrays de pontos do mesmo dono. box() -> (min, max) do grupo."""
        for on, q, c in s.layers:
            if not any(fnmatch.fnmatch(name, p) for p in on):
                continue
            t, (lo, hi) = s.now, box(on)
            pv = q.get("pivot", "center")
            mid = (lo + hi) / 2
            if isinstance(pv, list):
                mid = np.array(pv, float)
            elif pv in ("base", "top"):
                k = 2 if s.spatial else 1
                mid[k] = (lo if (pv == "base") == s.spatial else hi)[k]
            k = c["scale"](t) if "scale" in c else np.ones(1)
            P = [(p - mid) * k for p in P]
            if "move" in c and q.get("feel"):  # alonga na direção em que corre, com volume constante
                v = (c["move"](t + .01) - c["move"](t - .01)) / .02
                sp = float(np.linalg.norm(v))
                if sp > 1e-6:
                    a, b = mo.stretch(sp, q["feel"], float((hi - lo).max()))
                    b = b if s.spatial else 1 / a
                    P = [p * b + np.outer(p @ (v / sp), v / sp) * (a - b) for p in P]
            if "turn" in c:
                g = c["turn"](t)
                P = [p @ turn3(g).T if s.spatial else turn2(p, g[0]) for p in P]
            P = [p + mid + (c["move"](t) if "move" in c else 0) for p in P]
        return P

    # câmera --------------------------------------------------------------
    def set_camera(s, c):
        ch.known(c, CAMERA, f"plano {s.id}, câmera")
        s.cam_spec, s.track = c, None
        ch.known(c.get("add", {}), ADD3 if s.spatial else ADD2, f"plano {s.id}, câmera add")
        s.add = {k: s.bank.make(v) for k, v in c.get("add", {}).items()}
        if ("frame" in c or "keys" in c) and not s.native:
            raise ValueError(f"plano {s.id}: quadros prontos não têm câmera interna; use add (x, y, zoom)")
        if "keys" in c:
            s.track = s.raw_keys(c["keys"])
        elif "frame" in c:
            s.track = s.framed(c["frame"], c.get("smooth", .3))

    def framed(s, ks, sigma):
        """Enquadramento resolvido: a cada instante, a distância e a mira que põem o sujeito no lugar pedido do quadro."""
        ks = [dict(k) for k in ks]
        for k in ks:
            ch.known(k, FRAME, f"plano {s.id}, frame")
            k["at"] = s.when(k["at"])
        for a, b in zip(ks, ks[1:]):  # o que não se repete continua valendo
            for x in FRAME.split():
                if x in a and x not in b and x not in ("why", "ease"):
                    b[x] = a[x]
        P = {}
        for x, v in (("fill", .7), ("place", [.5, .5]), ("azimuth", 0), ("elevation", 4), ("lens", 50), ("roll", 0), ("fstop", 8)):
            P[x] = ch.keyed([{"at": k["at"], "v": ch.vec(k.get(x, v)), **({"ease": k["ease"]} if "ease" in k and i else {})} for i, k in enumerate(ks)])
        on = lambda k: tuple(k.get("on", ["*"]) if isinstance(k.get("on", ["*"]), list) else [k["on"]])
        key = hashlib.sha1((json.dumps([s.d, s.plan, s.film.res, s.fps, [k["at"] for k in ks], [k["v"].tolist() for k in s.clock_keys]], sort_keys=True, default=str)
                            + "".join(str(os.path.getmtime(os.path.join(ch.HERE, f))) for f in ("shots.py", "channels.py"))).encode()).hexdigest()[:16]
        path = os.path.join(CACHE, key + ".npz")
        if os.path.exists(path):
            q = np.load(path)
            x, Y = q["x"], q["y"]
        else:
            ts = np.linspace(0, s.dur, int(np.clip(math.ceil(s.dur * 8), 12, 96)) + 1)
            Y, pts = [], []
            for t in ts:
                p = {k: f(t) for k, f in P.items()}
                j = int(np.clip(np.searchsorted([k["at"] for k in ks], t, side="right") - 1, 0, max(len(ks) - 2, 0)))
                a, b = ks[j], ks[min(j + 1, len(ks) - 1)]
                w = float(ol.smooth((t - a["at"]) / max(b["at"] - a["at"], 1e-6))) if a is not b else 0
                sol = lambda k: s.solve(s.points(t if k.get("live", True) else k["at"], on(k)), p)
                st = sol(a) if w == 0 or a is b else sol(b) if w == 1 else sol(a) * (1 - w) + sol(b) * w
                Y.append(st)
                h = [k for k, y in ((a, w < .58), (b, w > .42)) if y and k.get("live", True)]  # quem está sendo largado pode sair de quadro
                pts.append(s.points(t, tuple({x for k in h for x in on(k)})) if h else None)
            x, D = smooth_track(ts, np.array(Y), sigma)
            need = []  # alisar pode deixar o sujeito escapar: recua o quanto faltar, com antecedência
            for t, q in zip(ts, pts):
                st = np.array([np.interp(t, x, y) for y in D.T])
                need.append(0 if q is None else s.excess(q, st, {k: f(t) for k, f in P.items()}))
            r = max(1, int(round(2 * sigma / (ts[1] - ts[0]))))
            need = np.array([max(need[max(0, i - r):i + r + 1]) for i in range(len(need))])
            D[:, -1] += (1 if s.spatial else -1) * smooth_track(ts, need[:, None], sigma)[1][:, 0]
            Y = D
            os.makedirs(CACHE, exist_ok=True)
            tmp = f"{path}.{os.getpid()}.npz"
            np.savez(tmp, x=x, y=Y)
            os.replace(tmp, path)
        f = ch.sampled(x, Y)

        def focus(t):
            """De quem é o quadro neste instante (None: enquadramento parado, de propósito)."""
            j = int(np.clip(np.searchsorted([k["at"] for k in ks], t, side="right") - 1, 0, max(len(ks) - 2, 0)))
            a, b = ks[j], ks[min(j + 1, len(ks) - 1)]
            h = b if a is not b and ol.smooth((t - a["at"]) / (b["at"] - a["at"])) >= .5 else a
            return on(h) if h.get("live", True) else None
        s.focus = focus
        return lambda t: s.state(f(t), {k: g(t) for k, g in P.items()})

    def lens_at(s, tau):
        """Soma das correções das emendas: deslocamento (em larguras de quadro) e log do zoom."""
        o = np.zeros(3)
        for a, b, f in s.lens:
            if a <= tau <= b:
                o += f(tau)
        return o

    def signature(s, tau):
        s.now = tau
        q = [s.clock(tau), *s.camera(tau)]
        for _, _, c in s.layers:
            for f in c.values():
                q += list(f(tau))
        return tuple(np.round(q, 6))

    # quadro --------------------------------------------------------------
    def image(s, f, scale):
        """Quadro f do plano com desfoque de obturador: tantas exposições quantas o movimento pedir."""
        g = f // 2 * 2 if s.plan.get("meta", {}).get("on_twos") else f
        a, sh = g / s.fps, s.film.shutter / s.fps
        s0, s1 = s.signature(a), s.signature(a + sh)
        if s0 == s1:
            if s._held[0] == (s0, scale):
                return s._held[1].copy()
            im = np.asarray(s.draw(a, scale, f), np.float32)
            s._held = ((s0, scale), im)
            return im.copy()
        n = int(np.clip(math.ceil(s.travel(a, a + sh) * scale / 3), 3, 28))
        L = lambda j: s.lens_at(a + sh * j / n)[:2] * s.W * scale
        return sum(smear(s.draw(a + sh * j / n, scale, f), L(j + 1) - L(j)) for j in range(n)) / n

    def travel(s, a, b):
        """Quantos pixels o que está em quadro anda entre dois instantes."""
        A, B = s.box(a), s.box(b)
        L = np.abs(s.lens_at(b) - s.lens_at(a))
        far = max(L[0], L[1]) * s.W + L[2] * s.W / 2
        if A is None or B is None:
            return far
        return max(far, float(np.abs(np.array(A) - np.array(B)).max() * s.W))

    def box(s, tau, on=("*",)):
        """Caixa do sujeito na tela, em larguras de quadro a partir do centro: (x0, y0, x1, y1). y para baixo."""
        P = s.points(tau, on)
        if P is None or not len(P):
            return None
        q = s.project(P, tau)
        return (*q.min(0), *q.max(0))

    def screen(s, tau, on=("*",)):
        """Centro e log do tamanho do sujeito na tela: o que uma emenda precisa casar."""
        b = s.box(tau, on)
        if b is None:
            raise ValueError(f"plano {s.id}: {on} não tem geometria em {tau:.2f} s")
        return np.array([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, math.log(max(b[2] - b[0], b[3] - b[1], 1e-6))])

    def points(s, tau, on):
        return None


class Flat(Shot):
    """O que é comum aos motores 2D: câmera = (centro x, centro y, log do zoom)."""

    def solve(s, P, p):
        if P is None or not len(P):
            return np.array([s.w0 / 2, s.h0 / 2, 0.0])
        lo, hi = P.min(0), P.max(0)
        z = float(p["fill"][0]) * min(s.W / max(hi[0] - lo[0], 1e-6), s.H / max(hi[1] - lo[1], 1e-6))
        return np.r_[(lo + hi) / 2 - (p["place"] - .5) * [s.W, s.H] / z, math.log(z)]

    def excess(s, P, st, p):
        if P is None or not len(P):
            return 0
        q = np.abs((P - st[:2]) * math.exp(st[2]) / [s.W, s.H]).max()
        return max(0, math.log(q / .485))

    def state(s, st, p):
        return st

    def raw_keys(s, ks):
        ks = [{**k, "at": s.when(k["at"])} for k in ks]
        for k in ks:
            ch.known(k, "at center zoom ease why", f"plano {s.id}, câmera keys")
        f = ch.keyed([{"at": k["at"], "v": np.r_[k["center"], math.log(k.get("zoom", 1))], **({"ease": k["ease"]} if "ease" in k else {})} for k in ks])
        return lambda t: f(t) + [0, 0, math.log(s.fit)]

    def base_camera(s, tau):
        v = np.array(s.track(tau) if s.track else s.own_camera(tau), float)
        if "zoom" in s.add:
            v[2] += math.log(max(float(s.add["zoom"](tau)[0]), 1e-3))
        for i, k in enumerate("xy"):
            if k in s.add:
                v[i] += float(s.add[k](tau)[0])
        return v

    def camera(s, tau):
        v, (dx, dy, lz) = s.base_camera(tau), s.lens_at(tau)
        v[2] += lz
        v[:2] -= np.array([dx, dy]) * s.W / math.exp(v[2])
        return v

    def project(s, P, tau):
        c = s.camera(tau)
        return (P - c[:2]) * math.exp(c[2]) / s.W


class Sequence(Flat):
    """sequence2d: atores com estágios. Camadas por ator, câmera do motor."""

    def setup(s):
        import sequence2d as sq
        s.sq, me = sq, s.plan["meta"]
        s.w0, s.h0 = me["resolution"]
        s.src = me["duration"]
        s.fit = min(s.W / s.w0, s.H / s.h0)
        s.own = copy.deepcopy(s.plan.get("camera"))
        s.actors = sq.stage(s.plan)
        s.plan["meta"]["resolution"] = [s.W, s.H]
        s.ids = tuple(a.id for a in s.actors)
        for a in s.actors:
            for i, m in enumerate(a.mv):
                s.marks[f"{a.id}.move{i + 1}.start"], s.marks[f"{a.id}.move{i + 1}.end"] = m["window"][0] * s.src, m["window"][1] * s.src
            for k in ("window", "return"):
                if isinstance(a.d.get("physics"), dict) and k in a.d["physics"]:
                    n = {"window": "physics", "return": "return"}[k]
                    s.marks[f"{a.id}.{n}.start"], s.marks[f"{a.id}.{n}.end"] = [v * s.src for v in a.d["physics"][k]]
            a.pose = s.wear(a, a.pose)
        for i, h in enumerate(s.plan.get("hits", [])):
            s.marks[f"hit{i + 1}"] = h["t"] * s.src
        for i, h in enumerate(s.plan.get("ground", {}).get("breaks", [])):
            s.marks[f"break{i + 1}"] = (h["crack"][0] if isinstance(h.get("crack"), list) else h.get("crack", 0)) * s.src

    def wear(s, a, pose):
        def box(on):
            q = [p for b in s.actors if any(fnmatch.fnmatch(b.id, x) for x in on) for p, h in b.bare(s.t0) if not h]
            return np.min([p.min(0) for p in q], 0), np.max([p.max(0) for p in q], 0)

        def worn(t):
            ps, col, at = pose(t)
            if not getattr(s, "layers", None):
                return ps, col, at
            s.t0 = t
            P = s.dress(a.id, [p for p, _ in ps], box)
            return [(p, h) for p, (_, h) in zip(P, ps)], col, at
        a.bare = lambda t: pose(t)[0]
        return worn

    def use(s, tau):
        s.now = tau
        mo.DUR[0] = s.sq.act.dur = s.sq.Actor.dur = s.src
        return s.clock(tau) / s.src

    def own_camera(s, tau):
        c, z = CAMERA0(s.sq)({"camera": s.own} if s.own else {}, s.clock(tau) / s.src, s.w0, s.h0)
        return [*c, math.log(z * s.fit)]

    def points(s, tau, on):
        t = s.use(tau)
        q = [p for a in s.actors if any(fnmatch.fnmatch(a.id, x) for x in on) for p, h in a.pose(t)[0] if not h]
        return np.vstack(q) if q else None

    def shapes(s, tau, on):
        """[(externos, furos, cor)] de quem interessa, para saber por onde a câmera pode entrar."""
        t, out = s.use(tau), []
        for a in s.actors:
            if any(fnmatch.fnmatch(a.id, x) for x in on):
                ps, col, _ = a.pose(t)
                out.append(([p for p, h in ps if not h], [p for p, h in ps if h], col))
        return out

    def draw(s, tau, scale, f):
        t = s.use(tau)
        c = s.camera(tau)
        CAMERA0(s.sq)
        s.sq.camera = lambda *_: (c[:2], math.exp(c[2]))
        return s.sq.paint(s.plan, s.actors, t, scale, f)


def CAMERA0(sq):
    if not hasattr(sq, "_camera0"):
        sq._camera0 = sq.camera
    return sq._camera0


class Kinetic(Flat):
    """kinetic2d: o filme explicativo inteiro é um plano. A câmera dele é a dele; aqui entram relógio, soma de câmera e emendas."""

    def setup(s):
        import kinetic2d as k2
        me = s.plan["meta"]
        s.w0, s.h0 = me["resolution"]
        s.src, s.fit = me["duration"], s.W / s.w0
        if abs(s.w0 / s.h0 - s.W / s.H) > .01:
            raise ValueError(f"plano {s.id}: a cena é {s.w0}x{s.h0} e o filme {s.W}x{s.H}; o motor kinetic2d precisa da mesma proporção")
        s.k = k2.Film(s.plan, s.base)
        for st, v in zip(s.k.cfg["states"], s.k.via):
            if v:
                s.marks[f"{st.get('id')}.start"], s.marks[f"{st.get('id')}.end"] = v["a"], v["b"]
        for w in s.k.words:
            s.marks.setdefault("word:" + w[0].strip(".,;:!?…\"“”()").lower(), w[1])
        s.dive = [(v["a"], v["b"]) for v in s.k.via if v and v["through"]]
        s.cam0 = s.k.camera
        s.k.camera = s.seen
        if s.d.get("layers") or (s.d.get("camera") or {}).keys() & {"frame", "keys"}:
            raise ValueError(f"plano {s.id}: no kinetic2d, peças e enquadramento se dirigem no próprio filme; aqui use clock, camera.add e join")

    def seen(s, t):
        if any(a <= t <= b for a, b in s.dive):  # na travessia quem manda é o motor
            return s.cam0(t)
        c, z, r = s.cam0(t)
        v = s.camera(s.now) if abs(t - s.clock(s.now)) < 1e-6 else np.r_[c, math.log(z * s.fit)]
        return v[:2], math.exp(v[2]) / s.fit, r

    def own_camera(s, tau):
        mo.DUR[0] = 1.0
        c, z, _ = s.cam0(s.clock(tau))
        return [*c, math.log(z * s.fit)]

    def shapes(s, tau, on):
        mo.DUR[0] = 1.0
        return [(p.o, p.h, tuple(int(round(v)) for v in p.col)) for p in s.k.scene(s.clock(tau))[0] if p.o and p.z >= 0]

    def points(s, tau, on):
        q = [p for o, _, _ in s.shapes(tau, on) for p in o]
        return np.vstack(q) if q else None

    def draw(s, tau, scale, f):
        s.now, mo.DUR[0] = tau, 1.0
        S = scale * s.fit
        im = s.k.frame(s.clock(tau), S)
        return im.resize((round(s.W * scale), round(s.H * scale)), Image.LANCZOS)


class Raster(Flat):
    """Imagem sem geometria: quadros prontos, vídeo filmado ou de IA, still, viagem de zoom. A lente age sobre a imagem."""
    native = False

    def own_camera(s, tau):
        return [s.W / 2, s.H / 2, 0]

    def draw(s, tau, scale, f):
        s.now = tau
        size = (round(s.W * scale), round(s.H * scale))
        im, c = s.picture(tau, size), s.camera(tau)
        z = math.exp(c[2])
        if abs(z - 1) < 1e-6 and np.allclose(c[:2], [s.W / 2, s.H / 2]):
            return im.resize(size, Image.LANCZOS) if im.size != size else im
        w, h = im.size
        sx, sy = size[0] / z, size[1] / z
        x0, y0 = c[0] * scale - sx / 2, c[1] * scale - sy / 2
        k = np.array([w / size[0], h / size[1]])
        # fora da imagem não há nada: a borda é espelhada (some no desfoque do chicote; parada, a auditoria acusa)
        X = np.abs(((np.linspace(x0, x0 + sx, size[0], False) + sx / size[0] / 2) * k[0]) % (2 * w))
        Y = np.abs(((np.linspace(y0, y0 + sy, size[1], False) + sy / size[1] / 2) * k[1]) % (2 * h))
        X, Y = np.where(X >= w, 2 * w - X, X) - .5, np.where(Y >= h, 2 * h - Y, Y) - .5
        A = np.asarray(im, np.float32)
        i, j = np.clip(np.floor(X).astype(int), 0, w - 2), np.clip(np.floor(Y).astype(int), 0, h - 2)
        u, v = np.clip(X - i, 0, 1)[None, :, None], np.clip(Y - j, 0, 1)[:, None, None]
        top, bot = A[j], A[j + 1]
        return (top[:, i] * (1 - u) + top[:, i + 1] * u) * (1 - v) + (bot[:, i] * (1 - u) + bot[:, i + 1] * u) * v


class Zoom(Raster):
    def setup(s):
        import infinite_zoom as iz
        me = s.plan["meta"]
        s.iz, s.src = iz, me["duration"]
        s.w0, s.h0 = me["resolution"]
        s.fit = 1
        s.worlds = [iz.World(d, s.base, s.W / s.H) for d in s.plan["worlds"]]
        s.pos = iz.travel(s.plan, 4001)
        for i in range(1, len(s.worlds)):
            q = s.pos if s.pos[-1] > s.pos[0] else s.pos[::-1]
            u = float(np.interp(i, q, np.linspace(0, 1, 4001)))
            s.marks[f"world{i}"] = (u if s.pos[-1] > s.pos[0] else 1 - u) * s.src

    def picture(s, tau, size):
        u = s.clock(tau) / s.src
        im = s.iz.frame(s.plan, s.worlds, float(np.interp(u, np.linspace(0, 1, 4001), s.pos)), u, size)
        return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8))


class Frames(Raster):
    """Pasta de PNG, vídeo ou imagem parada. Não inventa quadros: em câmera lenta repete, e a auditoria avisa."""

    def setup(s):
        p, s.fit = s.plan["path"], 1
        if os.path.isdir(p):
            s.files, s.rate = sorted(glob.glob(os.path.join(p, "*.png"))), s.plan.get("fps", s.fps)
        elif p.lower().endswith((".png", ".jpg", ".jpeg", ".webp")):
            s.files, s.rate = [p], s.fps
        else:
            r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=r_frame_rate", "-of", "csv=p=0", p], capture_output=True, text=True)
            if r.returncode:
                raise ValueError(f"plano {s.id}: não consegui ler {p}")
            a, b = r.stdout.strip().strip(",").split("/")
            s.rate = float(a) / float(b)
            out = os.path.join(CACHE, "v" + hashlib.sha1(f"{os.path.abspath(p)}{os.path.getmtime(p)}{os.path.getsize(p)}".encode()).hexdigest()[:16])
            if not os.path.exists(out):
                tmp = f"{out}.{os.getpid()}"
                os.makedirs(tmp)
                subprocess.run(["ffmpeg", "-v", "error", "-i", p, f"{tmp}/%06d.png"], check=True)
                try:
                    os.rename(tmp, out)
                except OSError:
                    pass
            s.files = sorted(glob.glob(os.path.join(out, "*.png")))
        if not s.files:
            raise ValueError(f"plano {s.id}: nenhum quadro em {p}")
        s.src = len(s.files) / s.rate if len(s.files) > 1 else s.d.get("duration", 3)
        s.w0, s.h0 = Image.open(s.files[0]).size
        if abs(s.w0 / s.h0 - s.W / s.H) > .01:
            raise ValueError(f"plano {s.id}: a imagem é {s.w0}x{s.h0} e o filme {s.W}x{s.H}; corte ou componha antes, a engine não estica")
        s.memo = {}

    def picture(s, tau, size):
        i = min(int(s.clock(tau) * s.rate + 1e-6), len(s.files) - 1) if len(s.files) > 1 else 0
        if i not in s.memo:
            if len(s.memo) > 8:
                s.memo.clear()
            s.memo[i] = Image.open(s.files[i]).convert("RGB")
        im = s.memo[i]
        return im.reduce(int(im.width / size[0])) if im.width >= 2 * size[0] else im


class Spatial(Shot):
    """morph3d: cena 3D. Câmera = [posição, alvo, lente, giro, abertura], calculada aqui e entregue ao Blender."""
    spatial = True

    def setup(s):
        import morph3d
        import blender_core as bc
        me = s.plan["meta"]
        s.bc, s.src = bc, me["duration"]
        s.scene = morph3d.Scene(s.plan)
        s.w0, s.h0 = me["resolution"]
        s.ids = tuple(s.scene.at(0))
        for p in s.plan.get("phases", []):
            s.marks[f"{p['name']}.start"], s.marks[f"{p['name']}.end"] = p["start"] * s.src, p["end"] * s.src
        for i, p in enumerate(s.plan.get("impacts", [])):
            s.marks[f"impact{i + 1}"] = p["t"] * s.src
        s.memo = {}
        if s.plan.get("look", {}).get("plate"):
            raise ValueError(f"plano {s.id}: cena composta sobre filmagem depende do rastreio da câmera original; renderize no Studio e traga os quadros prontos")

    def parts(s, tau):
        s.now, mo.DUR[0] = tau, s.src
        g = s.scene.at(s.clock(tau) / s.src)
        if s.layers:
            def box(on):
                q = [raw[k] for k in raw if any(fnmatch.fnmatch(k, x) for x in on) and len(raw[k])]
                return np.min([v.min(0) for v in q], 0), np.max([v.max(0) for v in q], 0)
            raw = {k: v["V"] for k, v in g.items()}
            for k, v in g.items():
                if len(v["V"]):
                    v["V"] = s.dress(k, [v["V"]], box)[0]
        return g

    def points(s, tau, on):
        key = round(tau, 5)
        if key not in s.memo:
            if len(s.memo) > 400:
                s.memo.clear()
            out = {}
            for k, v in s.parts(tau).items():
                V = v["V"]
                if len(V) and np.ptp(V, 0).max() > 1e-3:
                    out[k] = V[::max(1, len(V) // 3000)].copy()
            s.memo[key] = out
        q = [V for k, V in s.memo[key].items() if any(fnmatch.fnmatch(k, x) for x in on)]
        return np.vstack(q) if q else None

    def basis(s, c):
        f = c[3:6] - c[:3]
        f = f / np.linalg.norm(f)
        r = np.cross(f, [0, 0, 1])
        r /= max(np.linalg.norm(r), 1e-9)
        u, a = np.cross(r, f), math.radians(c[7])
        return f, r * math.cos(a) + u * math.sin(a), u * math.cos(a) - r * math.sin(a)

    def cast(s, P, c):
        """Projeção igual à do Blender (sensor de 36 mm no lado maior). Em larguras de quadro, y para baixo."""
        f, r, u = s.basis(c)
        q = P - c[:3]
        z = np.maximum(q @ f, 1e-3)
        k = c[6] / 36 * max(s.W, s.H) / s.W
        return np.stack([q @ r / z * k, -(q @ u) / z * k], 1)

    def project(s, P, tau):
        return s.cast(P, s.camera(tau))

    def past_backdrop(s, tau):
        """A câmera enxerga além da borda do fundo de estúdio?"""
        fl = s.plan.get("look", {}).get("floor") or {}
        if s.plan.get("look", {}).get("floor") is False or s.plan.get("surfaces"):
            return False
        c, w = s.camera(tau), fl.get("wrap")
        f, r, u = s.basis(c)
        k = c[6] / 36 * max(s.W, s.H) / s.W
        for x in (-.5, 0, .5):
            for y in (-.5, .5):
                d = f + r * x / k + u * y * s.H / s.W / k
                if d[2] < 0 and np.abs(c[:2] - d[:2] * c[2] / d[2]).max() < 8:
                    continue  # bate no chão, perto
                if w:
                    a, b, q = d[:2] @ d[:2], c[:2] @ d[:2], c[:2] @ c[:2] - 22 ** 2
                    p = c[:2] + d[:2] * (-b + math.sqrt(max(b * b - a * q, 0))) / a
                    if abs(math.degrees(math.atan2(p[0], p[1]))) > w / 2:
                        return True
                elif d[1] <= 0 or abs(c[0] + d[0] * (14 - c[1]) / d[1]) > 60:
                    return True
        return False

    def state(s, st, p):
        a, e, D = math.radians(p["azimuth"][0]), math.radians(p["elevation"][0]), math.exp(st[3])
        T = st[:3]
        return np.r_[T + D * np.array([math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)]), T, p["lens"][0], p["roll"][0], p["fstop"][0]]

    def solve(s, P, p):
        if P is None or not len(P):
            return np.array([0, 0, 1.0, math.log(10)])
        T, D = (P.min(0) + P.max(0)) / 2, 3 * float(np.linalg.norm(np.ptp(P, 0)))
        asp, want = s.H / s.W, (p["place"] - .5) * [1, s.H / s.W]
        for _ in range(12):
            c = s.state(np.r_[T, math.log(D)], p)
            q = s.cast(P, c)
            lo, hi = q.min(0), q.max(0)
            _, r, u = s.basis(c)
            k = D / (c[6] / 36 * max(s.W, s.H) / s.W)
            m = (lo + hi) / 2 - want
            T = T + (r * m[0] - u * m[1]) * k
            D = D * float(np.clip(max(hi[0] - lo[0], (hi[1] - lo[1]) / asp) / float(p["fill"][0]), .5, 2))
        return np.r_[T, math.log(D)]

    def excess(s, P, st, p):
        if P is None or not len(P):
            return 0
        q = np.abs(s.cast(P, s.state(st, p)) / [1, s.H / s.W]).max()
        return max(0, math.log(q / .485))

    def raw_keys(s, ks):
        ks = [{**k, "at": s.when(k["at"])} for k in ks]
        for k in ks:
            ch.known(k, "at pos target lens roll fstop ease why move", f"plano {s.id}, câmera keys")
        return ch.keyed([{"at": k["at"], "v": np.array([*k["pos"], *k["target"], k.get("lens", 50), k.get("roll", 0), k.get("fstop", 8)], float),
                          **({"ease": k["ease"]} if "ease" in k else {})} for k in ks])

    def base_camera(s, tau):
        if s.track:
            c = np.array(s.track(tau), float)
        else:
            mo.DUR[0] = s.src
            c = CAM3(s.bc)(s.plan, s.clock(tau) / s.src)
        hh = s.cam_spec.get("handheld", 0)
        g = lambda k: float(s.add[k](tau)[0]) if k in s.add else 0.0
        wob = lambda n, hz: hh * sum(math.sin(2 * math.pi * hz * tau * a + n * b) / d for a, b, d in ((1, 1.7, 1), (1.618, 3.1, 1.7), (2.414, 5.3, 2.9))) / 1.93
        c[7] += g("roll") + .5 * wob(4, .22)
        d = c[3:6] - c[:3]
        c[:3] += d / np.linalg.norm(d) * g("dolly")
        return s.look(c, g("pan") + wob(1, .35), g("tilt") + wob(2, .3))

    def look(s, c, pan, tilt):
        """Gira a câmera no próprio eixo, em graus: pan para a direita, tilt para cima."""
        f, r, u = s.basis(np.r_[c[:7], 0, c[8:]])
        d = c[3:6] - c[:3]
        a, b, D = math.radians(pan), math.radians(tilt), np.linalg.norm(d)
        c[3:6] = c[:3] + D * ((f * math.cos(a) + r * math.sin(a)) * math.cos(b) + u * math.sin(b))
        return c

    def camera(s, tau):
        c, (dx, dy, lz) = s.base_camera(tau), s.lens_at(tau)
        c[:3] = c[3:6] + (c[:3] - c[3:6]) * math.exp(-lz)
        k = 36 / c[6] * s.W / max(s.W, s.H)
        return s.look(c, -math.degrees(dx * k), math.degrees(dy * k)) if dx or dy else c

    def render(s, frames, a):
        """frames: quadros do plano; a: opções do Studio. Grava <n>.png com o número do plano."""
        s.plan["meta"].update(resolution=list(s.film.res), fps=s.fps, motion_blur=s.film.shutter, **({"samples": s.film.samples} if s.film.samples else {}))
        CAM3(s.bc)
        T = s.n + 1  # um quadro de folga de cada lado: o obturador da ponta enxerga o movimento que continua na emenda
        tau = lambda t: (t * T - 1) / s.fps
        s.bc.camera_at = lambda plan, t: s.camera(tau(t))
        s.bc.render(s.plan, a, [f + 1 for f in frames], T + 1, lambda t: s.parts(tau(t)))


def CAM3(bc):
    if not hasattr(bc, "_camera0"):
        bc._camera0 = bc.camera_at
    return bc._camera0


def split(x):
    m = re.fullmatch(r"(.*?)([+-]\d*\.?\d+)?", str(x).strip())
    return m[1].strip(), float(m[2] or 0)


def put(plan, path, v):
    """'actors.0.stages.1.color' ou 'meta.bg': ajusta a cena sem copiar o arquivo."""
    *way, last = path.split(".")
    for k in way:
        plan = plan[int(k)] if isinstance(plan, list) else plan[k]
    if isinstance(plan, list):
        plan[int(last)] = v
    else:
        plan[last] = v


def open_shot(d, film):
    ch.known(d, SHOT, f"plano {d.get('id', '?')}")
    src = os.path.normpath(os.path.join(film.base, d["source"].replace("$STUDIO", ch.studio())))
    if not os.path.exists(src):
        raise ValueError(f"plano {d['id']}: não achei {src}")
    if src.endswith(".json"):
        plan = json.load(open(src))
        for k, v in d.get("set", {}).items():
            put(plan, k, v)
        for key, cls in (("actors", Sequence), ("states", Kinetic), ("worlds", Zoom)):
            if key in plan:
                return cls(d, film, plan, os.path.dirname(src))
        if any(plan.get(k) for k in ("rig", "volumes", "grains", "surfaces", "blocks", "letters")):
            return Spatial(d, film, plan, os.path.dirname(src))
        raise ValueError(f"plano {d['id']}: {src} não é uma cena que os motores do Studio conheçam")
    return Frames(d, film, {"path": src, **d.get("set", {})}, os.path.dirname(src))
