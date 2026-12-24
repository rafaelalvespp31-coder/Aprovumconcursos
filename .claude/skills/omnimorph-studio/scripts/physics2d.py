"""Física 2D para sequence2d.py: letras que colidem e chão que racha quando algo sobe por baixo.
Corpo rígido por Chipmunk (pip install pymunk), com o contorno real da letra, furos inclusive. Roda uma vez, a 480 passos/s,
e vira tabela: o render continua podendo pular quadros. Unidades em pixels da cena; y cresce para baixo."""
import math
import numpy as np
import motion as mo
import omnilib as ol

HZ, SUB = 120, 4


def thin(p, tol):
    """Tira pontos que não mudam o contorno (Douglas-Peucker)."""
    keep, todo = {0, len(p) // 2}, [(0, len(p) // 2), (len(p) // 2, len(p))]
    q = np.vstack([p, p[:1]])
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d = q[b] - q[a]
        r = q[a + 1:b] - q[a]
        e = np.abs(d[0] * r[:, 1] - d[1] * r[:, 0]) / max(np.hypot(*d), 1e-9)
        i = int(e.argmax())
        if e[i] > tol:
            keep.add(a + 1 + i)
            todo += [(a, a + 1 + i), (a + 1 + i, b)]
    return p[sorted(keep)]


def cross(a, b, c):
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])


def bridge(out, holes):
    """Liga cada furo ao contorno por um corte sem largura: vira um polígono só."""
    out = list(map(tuple, out))
    for h in sorted(holes, key=lambda h: -h[:, 0].max()):
        h = list(map(tuple, h))
        i = max(range(len(h)), key=lambda k: h[k][0])
        P = np.array(out + [out[0]])
        rest = [np.array(g + [g[0]]) for g in [h]] + [P]
        for j in sorted(range(len(out)), key=lambda k: (out[k][0] - h[i][0]) ** 2 + (out[k][1] - h[i][1]) ** 2):
            a, b = h[i], out[j]
            hit = False
            for R in rest:
                for c, d in zip(R, R[1:]):
                    if cross(a, b, c) * cross(a, b, d) < -1e-9 and cross(c, d, a) * cross(c, d, b) < -1e-9:
                        hit = True
                        break
                if hit:
                    break
            if not hit:
                break
        out = out[:j + 1] + h[i:] + h[:i + 1] + out[j:]
    return out


def convex(out, holes=(), tol=0.6):
    """Contorno com furos -> peças convexas (corte de orelhas e fusão das peças vizinhas)."""
    flip = lambda c, s: c if np.sign(ol.area(c)) == s else c[::-1]
    p = bridge(flip(thin(out, tol), 1), [flip(thin(h, tol), -1) for h in holes if len(h) > 5])
    if sum(cross((0, 0), a, b) for a, b in zip(p, p[1:] + p[:1])) < 0:
        p = p[::-1]
    idx, tri = list(range(len(p))), []
    while len(idx) > 3:
        best = None
        for k in range(len(idx)):
            i, j, l = idx[k - 1], idx[k], idx[(k + 1) % len(idx)]
            a, b, c = p[i], p[j], p[l]
            s = cross(a, b, c)
            if s < 1e-9:
                if abs(s) <= 1e-9:
                    best = (9e9, k, None)
                    break
                continue
            if any(cross(a, b, p[m]) > 1e-9 and cross(b, c, p[m]) > 1e-9 and cross(c, a, p[m]) > 1e-9 for m in idx if p[m] not in (a, b, c)):
                continue
            q = max(math.dist(a, b), math.dist(b, c), math.dist(c, a)) ** 2 / s  # prefere triângulos cheios
            if best is None or q < best[0]:
                best = (q, k, (i, j, l))
        if best is None:
            break
        if best[2]:
            tri.append(list(best[2]))
        idx.pop(best[1])
    if len(idx) == 3 and cross(*(p[i] for i in idx)) > 1e-9:
        tri.append(idx)
    P = [[p[i] for i in t] for t in tri]
    ok = lambda g: all(cross(g[i - 1], g[i], g[(i + 1) % len(g)]) >= -1e-6 for i in range(len(g)))
    joined = True
    while joined:
        joined = False
        edge = {}
        for n, g in enumerate(P):
            for a, b in zip(g, g[1:] + g[:1]):
                edge[(a, b)] = n
        for (a, b), n in edge.items():
            m = edge.get((b, a))
            if m is None or m == n:
                continue
            g, h = P[n], P[m]
            i, j = g.index(b), h.index(a)
            new = g[i:] + g[:i] + (h[j:] + h[:j])[1:-1]
            if len(set(new)) == len(new) and ok(new):
                P[n] = new
                P.pop(m)
                joined = True
                break
    return [np.array(g) for g in P]


def parts(ps, tol=0.6):
    """[(contorno, é_furo)] de um ator -> peças convexas."""
    from sequence2d import point_in
    ho, r = [p for p, h in ps if h and np.ptp(p, 0).max() > 1], []
    for o in (p for p, h in ps if not h and np.ptp(p, 0).max() > 1):
        r += convex(o, [h for h in ho if point_in(o, h.mean(0))], tol)
    return r


def center(polys):
    A, C = 0, np.zeros(2)
    for g in polys:
        for b, c in zip(g[1:], g[2:]):
            s = cross(g[0], b, c)
            A, C = A + s, C + s * (g[0] + b + c) / 3
    return C / A


def turn(p, c, th, d):
    """Gira p em torno de c e desloca d."""
    x, y = (p - c).T
    return np.stack([x * math.cos(th) - y * math.sin(th), x * math.sin(th) + y * math.cos(th)], 1) + c + d


class Ground:
    """Chão visto de lado: crosta que racha em placas, e o que sobe passa por trás da terra da frente."""
    def __init__(s, d, actors, res):
        s.d, s.y = d, d["y"]
        s.th = d.get("thickness", 50)
        rng = np.random.default_rng(d.get("seed", 4))
        s.tiles, spans = [], []
        for b in d["breaks"]:
            a = actors[b["by"]]
            t1 = a.mv[0]["window"][1] if a.mv else 0
            q = np.vstack([p for p, h in a.base(t1)[0] if not h])
            m = b.get("margin", 0.25 * np.ptp(q[:, 1]))
            spans.append((q[:, 0].min() - m, q[:, 0].max() + m, (q[:, 0].min() + q[:, 0].max()) / 2, b))
        s.spans = []
        for x0, x1, c, b in sorted(spans, key=lambda e: e[0]):  # letras vizinhas dividem o mesmo pedaço de crosta
            if s.spans and x0 <= s.spans[-1][1] + 20:
                s.spans[-1][1] = max(x1, s.spans[-1][1])
                s.spans[-1][2].append((c, b))
            else:
                s.spans.append([x0, x1, [(c, b)]])
        s.fissures = []
        for x0, x1, who in s.spans:
            n = max(2, round((x1 - x0) / d.get("chunk", 60)))
            X = np.linspace(x0, x1, n + 1)
            j = lambda k: k * rng.uniform(-1, 1, n + 1) * np.r_[0, np.ones(n - 1), 0]
            w = (x1 - x0) / n
            top, mid, low = X + j(.28 * w), X + j(.25 * w), X + j(.3 * w)
            my, ly = s.y + s.th * .5 + j(.16 * s.th), s.y + s.th + 0 * X
            up, md, lo = (np.stack(e, 1) for e in ((top, s.y + 0 * X), (mid, my), (low, ly)))
            for i in range(n):
                for a, b in ((up, md), (md, lo)):
                    q = np.array([a[i], a[i + 1], b[i + 1], b[i]])
                    for g in ([q[[0, 1, 2]], q[[0, 2, 3]]] if rng.random() < .35 else [q]):
                        cx = g[:, 0].mean()
                        c, br = min(who, key=lambda e: abs(e[0] - cx))
                        reach = max(abs(x - c) for x in (x0, x1) if min(who, key=lambda e: abs(e[0] - x))[0] == c) if len(who) == 1 else w * n / len(who)
                        s.tiles.append({"p": g, "crack": br["crack"], "far": min(1, abs(cx - c) / max(reach, 1)), "burst": br.get("burst", 0), "c": c, "tone": rng.uniform(-1, 1)})
            for c, br in who:  # fissuras que descem pela terra da frente
                for _ in range(d.get("fissures", 4)):
                    x, y, line = c + rng.uniform(-.35, .35) * (x1 - x0) / len(who), s.y + s.th, []
                    for _ in range(int(rng.integers(4, 8))):
                        line.append((x, y))
                        x, y = x + rng.normal(0, .5) * w * .6, y + rng.uniform(.4, 1) * w * .5
                    s.fissures.append((np.array(line), br["crack"], rng.uniform(3, 7)))
        s.res = res

    def layers(s, t):
        """Desenho em ordem: trás (antes das letras) e frente (depois). Cada item: (pontos, cor, largura|None)."""
        from PIL import ImageColor
        W, H = 4000 + s.res[0], s.res[1] * 3
        rgb = lambda k, o: np.array(ImageColor.getrgb(s.d.get(k, o)), float)
        col, soil = rgb("color", "#4a4038"), rgb("soil", "#2a231e")
        box = lambda x0, x1, y0, y1: np.array([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], float)
        tup = lambda c: tuple(int(v) for v in np.clip(c, 0, 255))
        back = [(box(-W, W, s.y, H), tup(soil), None)]
        front = [(box(-W, W, s.y + s.th - .5, H), tup(col), None)]
        x = -W
        for x0, x1, _ in s.spans:
            front.append((box(x, x0, s.y, s.y + s.th), tup(col), None))
            x = x1
        front.append((box(x, W, s.y, s.y + s.th), tup(col), None))
        for line, (a, b), w in s.fissures:
            u = float(ol.smooth((t - a) / (b - a) * 1.4 - .4))
            if u > .02:
                c = ol.resample(line, 24)[:max(2, round(24 * u))]
                k = np.linspace(1, 0, len(c))[:, None] * w * u  # afina até a ponta
                front.append((np.vstack([c - k * (1, 0), (c + k * (1, 0))[::-1]]), tup(soil), None))
        for g, tile in zip(s.at(t), s.tiles):
            a, b = tile["crack"]
            u = float(ol.smooth((t - a) / (b - a) * 1.6 - .6 * tile["far"]))
            front.append((g, tup(col * (1 + .13 * tile["tone"] * u)), None))
            if u > .02:
                front.append((np.vstack([g, g[:2]]), tup(soil), 4.5 * u))
        return back, front

    def at(s, t):
        return [turn(k["p"], k["c0"], *s.world.offset(k["n"], t)) if "n" in k else k["p"] for k in s.tiles]


class World:
    """Junta quem cai (`physics` com janela), quem empurra (`"push"`), quem é obstáculo (`"static"`) e as placas do chão."""
    def __init__(s, cfg, actors):
        w = s.w = cfg.get("world", {})
        s.size, s.dur, s.actors = cfg["meta"]["resolution"], cfg["meta"]["duration"], {a.id: a for a in actors}
        s.ground = Ground(cfg["ground"], s.actors, cfg["meta"]["resolution"]) if "ground" in cfg else None
        full = [a.id for a in actors if a.d.get("physics") and a.d["physics"] != "push" and len(a.mv) and isinstance(a.d["physics"], dict) and "return" not in a.d["physics"]]
        s.free = {a.id: a.d["physics"] for a in actors if isinstance(a.d.get("physics"), dict)}
        s.notes = [f"{i}: tem `moves` e física sem `return`; a queda e a animação vão se somar" for i in full]
        s.simulate()
        if s.ground:
            s.ground.world = s

    def simulate(s):
        try:
            import pymunk
        except ImportError:
            raise SystemExit("colisão 2D e chão que racha pedem a biblioteca pymunk: pip install pymunk")
        sp = pymunk.Space()
        sp.gravity = (0, s.w.get("gravity", 2600))
        sp.iterations, sp.collision_slop = 40, 0.05
        B = pymunk.Body
        s.rows, s.end = [], {}

        def body(polys, c, feel, kind, grow=0.3):
            f = mo.FEEL[feel]
            b = B(body_type=B.STATIC if kind == "static" else B.DYNAMIC)
            b.position = tuple(c)
            sh = []
            for g in polys:
                q = pymunk.Poly(b, [tuple(e) for e in g - c], radius=grow)
                q.density, q.friction, q.elasticity = f["density"] * 1e-3, max(f["friction"], .02), f["bounce"] ** .5
                sh.append(q)
            sp.add(b, *sh)
            return b

        far = 4000
        if "floor" in s.w or s.ground:
            y = s.w.get("floor", 0) if not s.ground else s.ground.y + s.ground.th
            body([np.array([(-far, y), (far, y), (far, y + 400), (-far, y + 400)], float)], np.array([0, y]), s.w.get("feel", "wood"), "static")
        for x in s.w.get("walls", []):  # [x, x]: paredes verticais invisíveis
            sg = -1 if x < s.w.get("mid", 1e-9 + np.mean(s.w["walls"])) else 1
            body([np.array([(x, -far), (x + sg * 200, -far), (x + sg * 200, far), (x, far)], float)[::sg]], np.array([x, 0]), "wood", "static")
        rng = np.random.default_rng(s.w.get("seed", 2))
        items, push = [], []
        for i, (aid, d) in enumerate(s.free.items()):
            a = s.actors[aid]
            t0 = d["window"][0] + d.get("delay", 0) / s.dur
            g = parts(a.base(t0)[0])
            c = center(g)
            b = body(g, c, d.get("feel") or a.d.get("feel") or "wood", "dynamic")
            b.body_type = B.KINEMATIC  # segura na pose exata até soltar
            items.append(dict(b=b, c=c, t0=t0, t1=d["window"][1], v=np.array(d.get("kick", [0, 0]), float), w=math.radians(d.get("spin", 0)), id=aid, at0=a.base(t0)[2]))
            s.end[aid] = len(items) - 1
        for a in s.actors.values():
            k = a.d.get("physics")
            if k in ("push", "static"):
                ps, _, at0 = a.base(0.0)
                g = parts(ps)
                c = center(g)
                b = body(g, c, a.d.get("feel", "wood"), "static" if k == "static" else "dynamic")
                if k == "push":
                    b.body_type = B.KINEMATIC
                    push.append((a, b, c, at0))
            elif k is not None and not isinstance(k, dict):
                raise ValueError(f"ator {a.id}: physics '{k}' não existe; use push, static ou {{window, kick, spin, return}}")
        if s.ground:
            G = s.ground
            x = -far
            for x0, x1, _ in G.spans + [[far, far, 0]]:
                body([np.array([(x, G.y), (x0, G.y), (x0, G.y + G.th), (x, G.y + G.th)], float)], np.array([x, G.y]), "stone", "static")
                x = x1
            for k in G.tiles:
                c = center([k["p"]]) if cross(*k["p"][:3]) > 0 else center([k["p"][::-1]])
                b = body([c + (k["p"] - c) * .97], c, G.d.get("feel", "stone"), "dynamic", 0)  # folga: placas nascem encostadas, sem se empurrar
                b.body_type = B.KINEMATIC
                k["c0"], k["n"] = c, len(items)
                side = np.sign(c[0] - k["c"]) or 1
                kick = np.array([side * rng.uniform(.1, .6), -rng.uniform(.5, 1)]) * k["burst"] * (1 - .7 * k["far"])
                items.append(dict(b=b, c=c, t0=k["crack"][1], t1=1.01, v=kick, w=rng.uniform(-2, 2) * (k["burst"] > 0), id=None))
        held = {q["b"]: q for q in items if q["id"]}
        woken = set()

        def touch(arb, space, data):  # quem está parado e leva uma pancada se solta na hora, em vez de agir como parede
            x, y = (e.body for e in arb.shapes)
            for u, v in ((x, y), (y, x)):
                if u in held and u.body_type == B.KINEMATIC and v.body_type == B.DYNAMIC and held[u]["t0"] > s.now:
                    woken.add(u)
                    arb.process_collision = False
        sp.on_collision(None, None, pre_solve=touch)
        n = int(math.ceil(s.dur * HZ)) + 1
        s.tab = np.zeros((n, len(items), 3))
        dt = 1 / HZ / SUB
        speed = np.zeros(len(items))
        for f in range(n):
            for i, q in enumerate(items):
                s.tab[f, i] = (*q["b"].position, q["b"].angle)
            for k in range(SUB):
                now = s.now = (f + k / SUB) / HZ / s.dur
                for a, b, c, at0 in push:  # segue a animação e empurra o que encontra
                    p0, p1 = (c + a.base(min(now + e, 1))[2] - at0 for e in (0, dt / s.dur))
                    b.position, b.velocity = tuple(p0), tuple((p1 - p0) / dt)
                for i, q in enumerate(items):
                    b = q["b"]
                    if b.body_type == B.KINEMATIC and q["t0"] <= now < q["t1"]:
                        b.body_type = B.DYNAMIC
                        b.velocity, b.angular_velocity = tuple(q["v"]), q["w"]
                    elif b.body_type == B.DYNAMIC and now >= q["t1"]:
                        speed[i] = b.velocity.length
                        b.body_type = B.KINEMATIC
                        b.velocity, b.angular_velocity = (0, 0), 0
                    elif q["id"] and b.body_type == B.DYNAMIC and b.velocity.length < 400:  # atrito crescente no fim: quem já rola devagar assenta em vez de congelar
                        z = 1 - 14 * dt * float(ol.clamp01(1 - (q["t1"] - now) * s.dur / .8))
                        b.velocity, b.angular_velocity = (b.velocity.x * z, b.velocity.y), b.angular_velocity * z
                sp.step(dt)
                for b in woken:
                    held[b]["t0"], held[b]["v"], held[b]["w"] = now, np.zeros(2), 0.0
                    sh = list(b.shapes)  # contato ignorado fica ignorado até separar: recolocar as formas zera isso
                    sp.remove(*sh)
                    sp.add(*sh)
                woken.clear()
        s.at0 = {q["id"]: q["at0"] for q in items if q["id"]}
        s.home = np.array([[*q["c"], 0] for q in items]) if items else np.zeros((0, 3))
        h = max([np.ptp(np.vstack([p for p, _ in s.actors[a].base(0)[0]])[:, 1]) for a in s.free] or [100])
        for aid, i in s.end.items():
            if speed[i] > .12 * h and all(-h < v < m + h for v, m in zip(s.tab[-1, i, :2], s.size)):  # fora do quadro ninguém vê
                s.notes.append(f"{aid}: ainda se move ({speed[i]:.0f} px/s) quando a simulação para; alongue a janela")
        # volta: quem está por cima sai primeiro
        order = sorted(s.free, key=lambda a: s.tab[-1, s.end[a], 1])
        s.rank = {a: k / max(1, len(order) - 1) for k, a in enumerate(order)}

    def offset(s, i, t):
        """(ângulo, deslocamento) do corpo i no instante t."""
        x = min(max(t, 0) * s.dur * HZ, len(s.tab) - 1)
        k = min(int(x), len(s.tab) - 2)
        q = s.tab[k, i] + (s.tab[k + 1, i] - s.tab[k, i]) * (x - k) - s.home[i]
        return float(q[2]), q[:2]

    def move(s, a, t):
        """(centro, ângulo, deslocamento) a somar à animação do ator, ou None."""
        d = s.free.get(a.id)
        if not d:
            return None
        i = s.end[a.id]
        th, off = s.offset(i, t)
        r = d.get("return")
        if r:
            full = 2 * math.pi * round(float(s.tab[-1, i, 2]) / (2 * math.pi))  # volta pelo caminho curto
            k = float(mo.staged(t, {"window": r, "stagger": d.get("stagger", .45), "feel": d.get("feel") or a.d.get("feel")}, s.rank[a.id]))
            if k:
                th, off = th * (1 - k) + full * k, off * (1 - k) + np.array([0, -d.get("lift", 60)]) * 4 * max(k, 0) * max(1 - k, 0)
        return s.home[i, :2] + a.base(t)[2] - s.at0[a.id], th, off  # o centro acompanha um movimento simultâneo

    def overlap(s, t):
        """Maior invasão entre letras soltas, em % da área da menor (mede no desenho, não na física)."""
        from PIL import Image, ImageDraw
        M = []
        for aid in s.free:
            ps = s.actors[aid].pose(t)[0]
            M.append(ps)
        if len(M) < 2:
            return 0.0
        lo = np.min([p.min(0) for m in M for p, _ in m], 0)
        hi = np.max([p.max(0) for m in M for p, _ in m], 0)
        R = []
        for m in M:
            im = Image.new("1", tuple(int(v) + 3 for v in hi - lo))
            d = ImageDraw.Draw(im)
            for v in (False, True):
                for p, h in m:
                    if h == v:
                        d.polygon([tuple(q) for q in p - lo + 1], fill=int(not h))
            R.append(np.array(im))
        return max(100 * float((x & y).sum()) / max(min(x.sum(), y.sum()), 1) for i, x in enumerate(R) for y in R[i + 1:])
