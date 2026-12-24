"""Corpo rígido de verdade (Bullet, dentro do bpy): colisão entre peças, atrito, torque, centro de massa.
A simulação roda uma vez ao montar a cena, a 60 passos gravados por segundo, e vira tabela: o render continua podendo pular quadros."""
import math
import numpy as np
import motion as mo


def simulate(bodies, secs, feel="metal", floor=0.0, gravity=9.81, kick=(0, 0, 0), spin=0.0, delay=0.0, walls=(), seed=1):
    """bodies: [(V, F)] fechados, em unidades de cena (1 = 1 m). Devolve posições [q, corpo, 3] e quatérnios [q, corpo, 4]."""
    import bpy
    f = mo.FEEL[feel]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.fps, sc.gravity = 60, (0, 0, -gravity)
    n = int(math.ceil(secs * 60)) + 1
    sc.frame_start, sc.frame_end = 1, n
    bpy.ops.rigidbody.world_add()
    w = sc.rigidbody_world
    w.substeps_per_frame, w.solver_iterations = 20, 40
    w.point_cache.frame_start, w.point_cache.frame_end = 1, n
    w.collection = bpy.data.collections.new("rb")

    def add(name, V, F, at, active):
        me = bpy.data.meshes.new(name)
        me.from_pydata((V - at).tolist(), [], [list(map(int, q)) for q in F])
        o = bpy.data.objects.new(name, me)
        o.location, o.rotation_mode = at, "QUATERNION"
        sc.collection.objects.link(o)
        w.collection.objects.link(o)
        b = o.rigid_body
        b.type, b.collision_shape = "ACTIVE" if active else "PASSIVE", "MESH" if active else "BOX"
        b.friction, b.restitution = max(f["friction"], .02), f["bounce"]
        b.use_margin, b.collision_margin = True, 0.004
        b.linear_damping, b.angular_damping = .02, .08
        return o

    box = np.array([[x, y, z] for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)], float)
    quad = [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]
    add("floor", box * (200, 200, 1) + (0, 0, floor - 1), quad, np.array([0, 0, floor - 1.0]), False)
    for i, q in enumerate(walls):  # {"at", "size"}: caixas fixas do cenário
        add(f"wall{i}", box * np.array(q["size"]) / 2 + q["at"], quad, np.array(q["at"], float), False)
    rng, obs, C = np.random.default_rng(seed), [], []
    for i, (V, F) in enumerate(bodies):
        T = np.array([t for q in F if len(q) == 4 for t in ((q[0], q[1], q[2]), (q[0], q[2], q[3]))] + [q for q in F if len(q) == 3])
        a, b, c = V[T[:, 0]], V[T[:, 1]], V[T[:, 2]]
        vol = np.einsum("ij,ij->i", a, np.cross(b, c)) / 6
        cm = ((a + b + c) / 4 * vol[:, None]).sum(0) / vol.sum()  # centro de massa do sólido, não da caixa
        o = add(f"b{i}", V, F, cm, True)
        o.rigid_body.mass = max(abs(vol.sum()) * f["density"] * 1000, 1e-3)
        obs.append(o)
        C.append(cm)
        k0 = 2 + int(round(delay * i * 60))
        r = o.rigid_body
        r.kinematic = True  # segura na pose exata e solta com a velocidade do empurrão
        r.keyframe_insert("kinematic", frame=1)
        v = (np.array(kick, float) + rng.normal(0, .15, 3) * np.linalg.norm(kick)) / 60
        ax, an = rng.normal(size=3), math.radians(spin) / 60 * rng.uniform(.5, 1)
        ax /= np.linalg.norm(ax)
        for fr, s in ((1, 0), (k0, 0), (k0 + 1, 1), (k0 + 2, 2)):
            o.location = cm + v * s
            o.rotation_quaternion = (math.cos(an * s / 2), *(ax * math.sin(an * s / 2)))
            o.keyframe_insert("location", frame=fr)
            o.keyframe_insert("rotation_quaternion", frame=fr)
        r.kinematic = False
        r.keyframe_insert("kinematic", frame=k0 + 2)
    P, Q = np.zeros((n, len(obs), 3)), np.zeros((n, len(obs), 4))
    for k in range(n):
        sc.frame_set(k + 1)
        dg = bpy.context.evaluated_depsgraph_get()
        for i, o in enumerate(obs):
            m = o.evaluated_get(dg).matrix_world
            P[k, i], Q[k, i] = m.translation, m.to_quaternion()
    for k in range(1, n):  # mesmo hemisfério, para interpolar pelo caminho curto
        Q[k] *= np.where((Q[k] * Q[k - 1]).sum(1) < 0, -1, 1)[:, None]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return np.array(C), P, Q


def at(P, Q, s):
    """Pose no segundo s."""
    x = min(max(s, 0) * 60, len(P) - 1)
    i = min(int(x), len(P) - 2)
    f = x - i
    q = Q[i] * (1 - f) + Q[i + 1] * f
    return P[i] * (1 - f) + P[i + 1] * f, q / np.linalg.norm(q, axis=1, keepdims=True)


def turn(q, v):
    """Gira os vetores v (n,3) pelos quatérnios q (n,4: w, x, y, z)."""
    a = 2 * np.cross(q[:, 1:], v)
    return v + q[:, :1] * a + np.cross(q[:, 1:], a)
