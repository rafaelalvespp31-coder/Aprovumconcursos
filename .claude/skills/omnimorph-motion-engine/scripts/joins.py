"""Emendas: como um plano entrega o olhar ao seguinte. Cada tipo é um contrato que se mede, não um efeito.
  cut    corte seco; exige `why`
  flow   o último quadro de A já é o primeiro de B (mesma cena partida em dois planos)
  match  B nasce com o sujeito no mesmo lugar, tamanho e velocidade em que A o deixou, e a câmera devolve o enquadramento em `settle` s
  whip   chicote: A acelera a câmera, B freia a mesma câmera; a velocidade é igual nos dois lados do corte
  dive   a câmera mergulha na tinta de uma forma de A até ela ser tudo; B começa dentro dessa cor (só motores 2D)
  cover  um corpo atravessa rente à lente e cobre o quadro inteiro no instante da troca (serve entre quaisquer motores)"""
import math
import numpy as np
from PIL import Image, ImageDraw
import channels as ch
import omnilib as ol

OPTS = {"cut": "", "flow": "", "match": "from to settle", "whip": "dir travel seconds", "dive": "into seconds settle", "cover": "shape font color dir seconds spin"}
DIRS = {"left": (-1, 0), "right": (1, 0), "up": (0, -1), "down": (0, 1)}


def way(d, default):
    v = d.get("dir", default)
    v = np.array(DIRS[v] if isinstance(v, str) else v, float)
    return v / np.linalg.norm(v)


def names(x):
    return tuple([x] if isinstance(x, str) else x)


def tie(A, B, d):
    """Liga A a B. Devolve o contrato: tudo o que a auditoria precisa para conferir."""
    kind = d.get("type")
    if kind not in OPTS:
        raise ValueError(f"emenda '{kind}' não existe; use {' '.join(OPTS)}" + (". Fusão não liga planos: esconde que eles não se ligam" if str(kind) in "dissolve fade crossfade" else ""))
    ch.known(d, f"type why {OPTS[kind]}", f"emenda {A.id} -> {B.id} ({kind})")
    J = {"type": kind, "a": A, "b": B, "d": d, "wa": 0, "wb": 0}
    if kind == "cut" and not d.get("why"):
        raise ValueError(f"emenda {A.id} -> {B.id}: corte seco precisa de um motivo em `why`")
    if kind == "whip":
        L, K, v = d.get("seconds", .3), d.get("travel", 1.1), way(d, "left")  # dir: para onde a imagem corre
        if L > min(A.dur, B.dur):
            raise ValueError(f"emenda {A.id} -> {B.id}: o chicote dura mais que o plano")
        side = v * K
        A.lens.append((A.dur - L, A.dur + 1, lambda t: np.r_[side * max(0, (t - A.dur + L) / L) ** 3, 0]))
        B.lens.append((-1, L, lambda t: np.r_[-side * (1 - t / L) ** 3, 0]))
        J.update(wa=L, wb=L)
    if kind == "match":
        L, fr, to, h = d.get("settle", 1.2), names(d.get("from", "*")), names(d.get("to", "*")), 1 / 120
        a0, a1 = A.screen(A.dur - h, fr), A.screen(A.dur, fr)
        b0, b1 = B.screen(0, to), B.screen(h, to)
        va, vb = (a1 - a0) / h, (b1 - b0) / h
        o = np.zeros(3)
        o[2] = a1[2] - b0[2]
        o[:2] = a1[:2] - b0[:2] * math.exp(o[2])
        w = np.zeros(3)
        w[2] = va[2] - vb[2]
        w[:2] = va[:2] - math.exp(o[2]) * (vb[:2] + b0[:2] * w[2])
        st = {"o": o, "w": w}

        def back(t):  # quíntica: sai com o valor e a velocidade de A, chega parada
            x = min(max(t / L, 0), 1)
            p = 1 - 10 * x ** 3 + 15 * x ** 4 - 6 * x ** 5
            q = x - 6 * x ** 3 + 8 * x ** 4 - 3 * x ** 5
            return st["o"] * p + st["w"] * L * q + (st["w"] * t if t < 0 else 0)
        B.lens.append((-1, L, back))
        for _ in range(4):  # em 3D a lente não é linear: corrige pelo que de fato se vê
            c0, c1 = B.screen(0, to), B.screen(h, to)
            st["o"] = st["o"] + a1 - c0
            st["w"] = st["w"] + va - (c1 - c0) / h
        J.update(wb=L, fr=fr, to=to)
    if kind == "dive":
        if not hasattr(A, "shapes") or not hasattr(B, "shapes"):
            raise ValueError(f"emenda {A.id} -> {B.id}: dive precisa de tinta chapada dos dois lados (sequence2d, kinetic2d); para 3D ou filmagem use cover ou whip")
        from graphics2d import Piece
        from kinetic2d import inside
        best = None
        for o, h, col in A.shapes(A.dur, names(d.get("into", "*"))):
            q = Piece(o, h)
            X = inside(q, 70)
            E = np.vstack([ol.resample(np.asarray(p), 260, True) for p in o + h])
            r = np.sqrt(((X[:, None] - E[None]) ** 2).sum(-1)).min(1)
            if best is None or r.max() > best[1]:
                best = (X[r.argmax()], float(r.max()), col)
        if best is None:
            raise ValueError(f"emenda {A.id} -> {B.id}: não há forma '{d.get('into')}' em cena no fim de {A.id}")
        X, r, col = best
        L, L2 = d.get("seconds", 1.1), d.get("settle", 1.0)
        z0 = math.exp(A.base_camera(A.dur)[2])
        far = max(math.log(1.25 * math.hypot(A.W, A.H) / 2 / (r * z0)), .3)
        V = 2 * far / L
        K = V * L2 / 2

        def enter(t):
            u = max(0, (t - A.dur + L) / L)
            lz = far * u * u
            c = A.base_camera(t)
            q = (X - c[:2]) * math.exp(c[2]) / A.W
            w = (1 - math.exp(-lz)) / (1 - math.exp(-far))
            return np.r_[-q * math.exp(lz) * w, lz]
        A.lens.append((A.dur - L, A.dur + 1, enter))
        B.lens.append((-1, L2, lambda t: np.r_[0, 0, -K * (1 - t / L2) ** 2]))
        J.update(wa=L, wb=L2, color=col, speed=V)
    if kind == "cover":
        J.update(cover(A, d))
    return J


def cover(A, d):
    L, v, W, H = d.get("seconds", .7), way(d, "left"), A.W, A.H
    shp = d.get("shape", "disc")
    if shp == "disc":
        a = np.linspace(0, 2 * math.pi, 180, False)
        out, holes = [np.stack([np.cos(a), np.sin(a)], 1)], []
    elif shp == "box":
        out, holes = [np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]], float)], []
    else:
        cs = [c for c in ol.contours(ol.load_shape(shp, d.get("font"), 520)) if len(c) > 8]
        s = np.sign(ol.area(cs[0]))
        out, holes = [c for c in cs if np.sign(ol.area(c)) == s], [c for c in cs if np.sign(ol.area(c)) != s]
    from graphics2d import Piece
    from kinetic2d import inside
    X = inside(Piece(out, holes), 90)
    E = np.vstack([ol.resample(p, 260, True) for p in out + holes])
    r = np.sqrt(((X[:, None] - E[None]) ** 2).sum(-1)).min(1)
    c, r = X[r.argmax()], float(r.max())  # a parte mais cheia da forma é a que passa diante da lente
    out, holes = [(p - c) / r for p in out], [(p - c) / r for p in holes]
    turn = d.get("spin", 0)
    if turn and shp != "disc":
        far = max(np.linalg.norm(p, axis=1).max() for p in out)
        ext = (far, far)
    else:
        q = np.vstack(out) @ v
        ext = (-float(q.min()), float(q.max()))
    half = math.hypot(W, H) / 2
    k = half
    for _ in range(40):  # quanto maior a forma, mais rápido ela passa: acha o tamanho que cobre com folga de quadro e meio
        speed = (half * 2 + k * sum(ext)) / L
        k = half + 1.6 * speed / A.fps
    speed = (half * 2 + k * sum(ext)) / L
    t_in, t_out = (half + k * ext[1]) / speed, (half + k * ext[0]) / speed

    def at(g):
        """Contornos em pixels no instante g (0 = troca de plano)."""
        a = math.radians(turn) * g
        R = np.array([[math.cos(a), math.sin(a)], [-math.sin(a), math.cos(a)]])
        T = np.array([W / 2, H / 2]) + v * speed * g
        return [p @ R * k + T for p in out], [p @ R * k + T for p in holes]
    from PIL import ImageColor
    return {"wa": t_in, "wb": t_out, "at": at, "color": ImageColor.getrgb(d.get("color", "#111318"))[:3], "size": k, "speed": speed}


def veil(J, g, size, scale):
    """Máscara (0..1) do corpo que passa, no instante g em relação à troca."""
    o, h = J["at"](g)
    m = Image.new("L", size)
    dr = ImageDraw.Draw(m)
    for P, v in ((o, 255), (h, 0)):
        for p in P:
            dr.polygon([tuple(q) for q in p * scale], fill=v)
    return np.asarray(m, np.float32) / 255


def finish(shot, f, im, scale, shutter):
    """Pós: os corpos que passam pela lente nas duas pontas do plano."""
    im = np.asarray(im, np.float32)
    for J, g0 in ((shot.join_in, f / shot.fps), (shot.join_out, (f - shot.n) / shot.fps)):
        if J and J["type"] == "cover":
            g0 += (1 - shutter) / 2 / shot.fps  # a troca cai no meio dos dois quadros vizinhos
            if not -J["wa"] <= g0 <= J["wb"]:
                continue
            n = int(np.clip(math.ceil(J["speed"] * shutter / shot.fps * scale / 6), 6, 24))
            size = (im.shape[1], im.shape[0])
            m = sum(veil(J, g0 + shutter / shot.fps * j / n, (size[0] * 2, size[1] * 2), scale * 2) for j in range(n)) / n
            m = m.reshape(size[1], 2, size[0], 2).mean((1, 3))[..., None]
            im = im * (1 - m) + np.array(J["color"], np.float32) * m
    return Image.fromarray(np.clip(im + .5, 0, 255).astype(np.uint8))
