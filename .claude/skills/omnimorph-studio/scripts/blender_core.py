"""Núcleo Blender/Cycles: cena, câmera, materiais por atributo, malha fixa ou mutante, desfoque de movimento."""
import math, os, time
import numpy as np
import motion as mo


def camera_at(plan, t):
    ks = plan["camera"]
    T = np.array([k["t"] for k in ks], float)
    val = np.array([k["pos"] + k["target"] + [k["lens"], k.get("roll", 0), k.get("fstop", 8)] for k in ks], float)
    v = mo.path(T, val, t)
    hh = plan["meta"].get("handheld", 0)  # respiração de operador, em graus: 0.15 discreto, 0.5 documental
    if hh:
        r = np.linalg.norm(v[3:6] - v[:3]) * math.radians(hh)
        v[3:6] += r * np.array([mo.drift(t, 1, .35), mo.drift(t, 2, .35), mo.drift(t, 3, .28)])
        v[7] += hh * 0.5 * mo.drift(t, 4, .22)
    for q in plan.get("impacts", []):  # impacto físico -> câmera sente, decai
        if t > q["t"]:
            dt = (t - q["t"]) * plan["meta"]["duration"]
            v[2] += q["amount"] * math.exp(-dt * 7) * math.sin(dt * 34)
    return v


def setup(bpy, plan, a):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc, meta, look = bpy.context.scene, plan["meta"], plan.get("look", {})
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = a.samples or meta.get("samples", 48)
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = meta.get("bounces", 5)
    sc.cycles.transmission_bounces = meta.get("bounces", 5) + 2
    sc.cycles.adaptive_threshold = meta.get("noise", 0.05)
    sc.cycles.use_fast_gi = False
    sc.render.use_persistent_data = True
    if a.threads:
        sc.render.threads_mode, sc.render.threads = "FIXED", a.threads
    w, h = meta["resolution"]
    sc.render.resolution_x, sc.render.resolution_y = round(w * a.scale / 2) * 2, round(h * a.scale / 2) * 2
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.exposure = look.get("exposure", 0)

    def node_mat(name):
        m = bpy.data.materials.new(name)
        if not m.node_tree:
            m.use_nodes = True
        nt = m.node_tree
        return nt, nt.nodes["Principled BSDF"]

    for name in ("omni", "omni_membrane"):
        nt, b = node_mat(name)
        at = {}
        for n in ("Col", "Mat", "Glow", "Trans"):
            at[n] = nt.nodes.new("ShaderNodeAttribute")
            at[n].attribute_name = n
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        lk = nt.links.new
        lk(at["Mat"].outputs["Vector"], sep.inputs[0])
        lk(at["Col"].outputs["Color"], b.inputs["Base Color"])
        lk(sep.outputs[0], b.inputs["Metallic"])
        lk(sep.outputs[1], b.inputs["Roughness"])
        lk(sep.outputs[2], b.inputs["Coat Weight"])
        b.inputs["Coat Roughness"].default_value = 0.12
        lk(at["Col"].outputs["Color"], b.inputs["Emission Color"])
        lk(at["Glow"].outputs["Fac"], b.inputs["Emission Strength"])
        lk(at["Trans"].outputs["Fac"], b.inputs["Transmission Weight"])
        b.inputs["IOR"].default_value = look.get("ior", 1.45)
        if name == "omni_membrane":  # luz atravessa a pele
            tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
            mx = nt.nodes.new("ShaderNodeMixShader")
            mx.inputs[0].default_value = 0.45
            lk(at["Col"].outputs["Color"], tr.inputs[0])
            lk(b.outputs[0], mx.inputs[1])
            lk(tr.outputs[0], mx.inputs[2])
            lk(mx.outputs[0], nt.nodes["Material Output"].inputs[0])
    if not look.get("glow_lights"):  # sem isto, todo triângulo entra na árvore de luzes por causa do atributo Glow
        for name in ("omni", "omni_membrane"):
            bpy.data.materials[name].cycles.emission_sampling = "NONE"
    fl = look.get("floor") or {}
    nt, b = node_mat("omni_floor")
    b.inputs["Base Color"].default_value = [*fl.get("color", [0.02, 0.022, 0.026]), 1]
    b.inputs["Roughness"].default_value = fl.get("roughness", 0.3)
    s = 60  # ciclorama: chão que sobe em curva
    pr = [(-s, 0)] + [(8, 0)] + [(8 + 6 * math.sin(x), 6 - 6 * math.cos(x)) for x in np.linspace(0.1, math.pi / 2, 14)] + [(14, 40)]
    vs = [(x, y, z) for x in (-s, s) for y, z in pr]
    n = len(pr)
    fs = [(i, i + n, i + n + 1, i + 1) for i in range(n - 1)]
    if fl.get("wrap"):  # fundo que dá a volta: a câmera pode orbitar sem ver onde ele acaba
        pr = [(0, 0), (16, 0)] + [(16 + 6 * math.sin(x), 6 - 6 * math.cos(x)) for x in np.linspace(0.1, math.pi / 2, 14)] + [(22, 40)]
        n, th = len(pr), np.radians(np.linspace(-fl["wrap"] / 2, fl["wrap"] / 2, 97))
        vs = [(r * math.sin(a), r * math.cos(a), z) for a in th for r, z in pr]
        fs = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1) for j in range(96) for i in range(1, n - 1)]
        k = len(vs)  # o chão é um plano só, por baixo da curva
        vs += [(-s, -s, 0), (s, -s, 0), (s, s, 0), (-s, s, 0)]
        fs.append((k, k + 1, k + 2, k + 3))
    me = bpy.data.meshes.new("floor")
    me.from_pydata(vs, [], fs)
    me.shade_smooth()
    me.materials.append(bpy.data.materials["omni_floor"])
    if look.get("floor") is not False:
        sc.collection.objects.link(bpy.data.objects.new("floor", me))
    from mathutils import Vector
    for i, l in enumerate(look.get("lights", [])):
        d = bpy.data.lights.new(f"light{i}", "AREA")
        d.energy, d.color, d.shape = l["power"], l.get("color", [1, 1, 1]), "RECTANGLE"
        d.size, d.size_y = l["size"]
        o = bpy.data.objects.new(d.name, d)
        o.location = l["pos"]
        o.rotation_euler = (Vector(l.get("target", [0, 0, 1.4])) - o.location).to_track_quat("-Z", "Y").to_euler()
        o.visible_camera = False
        sc.collection.objects.link(o)
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    if not wd.node_tree:
        wd.use_nodes = True
    bg = wd.node_tree.nodes.get("Background") or wd.node_tree.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = [*look.get("world", [0.02, 0.025, 0.035]), 1]
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    return sc


def put_mesh(bpy, ob, part, fresh):
    """part = dict(V, C, A, G, X, faces?). Topologia nova só quando vier `faces`."""
    me = ob.data
    if fresh:
        me.clear_geometry()
        q, tr = part["faces"]
        me.vertices.add(len(part["V"]))
        nl = q.size + tr.size
        me.loops.add(nl)
        me.polygons.add(len(q) + len(tr))
        me.loops.foreach_set("vertex_index", np.concatenate([q.ravel(), tr.ravel()]).astype(np.int32))
        me.polygons.foreach_set("loop_start", np.concatenate([np.arange(len(q)) * 4, q.size + np.arange(len(tr)) * 3]).astype(np.int32))
        for nm, ty in (("Col", "FLOAT_COLOR"), ("Mat", "FLOAT_VECTOR"), ("Glow", "FLOAT"), ("Trans", "FLOAT"), ("velocity", "FLOAT_VECTOR"), ("Rest", "FLOAT_VECTOR")):
            me.attributes.new(nm, ty, "POINT")
    n = len(part["V"])
    f = lambda x: np.asarray(x, np.float32).ravel()
    me.vertices.foreach_set("co", f(part["V"]))
    at = me.attributes
    at["Col"].data.foreach_set("color", f(np.c_[np.clip(part["C"], 0, None), np.ones(n)]))
    at["Mat"].data.foreach_set("vector", f(part["A"]))
    at["Glow"].data.foreach_set("value", f(part["G"]))
    at["Trans"].data.foreach_set("value", f(part.get("X", np.zeros(n))))
    at["velocity"].data.foreach_set("vector", f(part.get("vel", np.zeros((n, 3)))))
    if part.get("rest") is not None:
        at["Rest"].data.foreach_set("vector", f(part["rest"]))
    if fresh:
        me.update(calc_edges=True)
        me.shade_smooth()
        if part.get("flat_caps"):  # tampa do traço não entorta a luz das laterais
            me.polygons.foreach_set("use_smooth", np.r_[np.ones(len(q), bool), np.zeros(len(tr), bool)])
    if part.get("sharp"):  # arestas vivas recalculadas: a letra pode nascer de uma parede lisa
        me.update()
        me.set_sharp_from_angle(angle=math.radians(part["sharp"]))
    me.update()


def render(plan, a, todo, total, scene_at):
    """scene_at(t) -> {id: part}. Cada quadro é função pura de t: pode renderizar fora de ordem e em paralelo."""
    import bpy
    from mathutils import Matrix, Vector
    scene = setup(bpy, plan, a)
    shutter = plan["meta"].get("motion_blur", 0)
    scene.render.use_motion_blur = shutter > 0
    scene.render.motion_blur_shutter = shutter or 0.5
    scene.render.fps = plan["meta"]["fps"]
    os.makedirs(a.out, exist_ok=True)
    gobos = None
    if plan.get("projections"):
        from spatial_type import projectors
        gobos = projectors(bpy, plan, scene)
    plate = plan.get("look", {}).get("plate")  # quadros filmados: a cena 3D entra por cima, com sombra recebida
    scene.render.film_transparent = bool(plate)
    cam, objs, dt = scene.camera, {}, 1 / max(1, total - 1)

    def matrix(c):
        pos, tgt = Vector(c[:3]), Vector(c[3:6])
        q = (tgt - pos).to_track_quat("-Z", "Y").to_matrix().to_4x4()
        return Matrix.Translation(pos) @ q @ Matrix.Rotation(math.radians(c[7]), 4, "Z"), (tgt - pos).length

    for f in todo:
        dst = os.path.join(os.path.abspath(a.out), f"{f:05d}.png")
        if os.path.exists(dst) and a.frames == "all":
            continue  # retomável
        t0, t = time.time(), f * dt
        parts = scene_at(t)
        if shutter:  # velocidade por vértice (só onde a topologia é estável)
            nxt = scene_at(min(1, t + dt * 0.5))
            prv = scene_at(max(0, t - dt * 0.5))
            for k, p in parts.items():
                if k in nxt and k in prv and not p.get("mutant"):
                    p["vel"] = (nxt[k]["V"] - prv[k]["V"]) * scene.render.fps
        for pid, p in parts.items():
            fresh = pid not in objs or p.get("mutant")
            if pid not in objs:
                me = bpy.data.meshes.new(pid)
                sh = p.get("shader", "omni")
                if p.get("spec") and sh not in bpy.data.materials:
                    from spatial_type import make_shader
                    make_shader(bpy, sh, p["spec"])
                me.materials.append(bpy.data.materials[sh])
                objs[pid] = bpy.data.objects.new(pid, me)
                scene.collection.objects.link(objs[pid])
                objs[pid].is_shadow_catcher = bool(p.get("catcher"))
            empty = len(p["V"]) == 0 or np.ptp(p["V"], axis=0).max() < 1e-3
            objs[pid].hide_render = bool(empty)
            if len(p["V"]):
                put_mesh(bpy, objs[pid], p, fresh)
        if gobos:
            gobos(t)
        cam.animation_data_clear()
        cam.rotation_mode = "QUATERNION"
        last = None
        for j, tt in enumerate((max(0, t - dt), t, min(1, t + dt)) if shutter else (t,)):
            c = camera_at(plan, tt)
            M, dist = matrix(c)
            loc, rot, _ = M.decompose()
            if last is not None and last.dot(rot) < 0:
                rot.negate()
            last = rot
            cam.location, cam.rotation_quaternion = loc, rot
            if shutter:
                cam.keyframe_insert("location", frame=j)
                cam.keyframe_insert("rotation_quaternion", frame=j)
        c = camera_at(plan, t)
        cam.data.lens, cam.data.dof.use_dof = c[6], True
        cam.data.dof.focus_distance = matrix(c)[1]
        cam.data.dof.aperture_fstop = c[8]
        cam.data.clip_start = 0.005
        scene.frame_set(1)
        scene.cycles.seed = f
        if a.blend:
            bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.blend))
            print("salvo", a.blend)
            return
        scene.render.filepath = dst
        bpy.ops.render.render(write_still=True)
        if plate:
            from PIL import Image
            fg = Image.open(dst).convert("RGBA")
            bg = Image.open(os.path.join(plate, f"{f:05d}.png")).convert("RGBA").resize(fg.size, Image.LANCZOS)
            Image.alpha_composite(bg, fg).convert("RGB").save(dst)
        print(f"quadro {f} {time.time() - t0:.1f}s", flush=True)
