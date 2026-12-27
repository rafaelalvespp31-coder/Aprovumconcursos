"""Biblioteca compartilhada do advanced-3d-studio.

Roda dentro do Blender (`blender -b --python x.py -- args`) ou com o módulo `bpy`.
Verificada no Blender 5.2 LTS; tem ramos de compatibilidade para 4.2+ (não testados aqui).
Unidade: 1 BU = 1 metro. Eixo Z para cima; frente do objeto em -Y.
"""
import json
import math
import os
import sys

import bpy
from mathutils import Vector

SKILL = os.path.abspath(os.path.join(os.path.dirname(os.path.realpath(__file__)), ".."))


# ------------------------------------------------------------------ utilidades
def cli_args():
    """Argumentos do usuário, nos dois modos de execução."""
    return sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]


def presets(kind):
    with open(os.path.join(SKILL, "presets", f"{kind}_presets.json"), encoding="utf-8") as fh:
        return json.load(fh)


def preset(kind, name):
    data = presets(kind)["presets"]
    if name not in data:
        raise SystemExit(f"preset de {kind} desconhecido: {name!r}. Disponíveis: {', '.join(sorted(data))}")
    return data[name]


def ensure_cycles():
    if "cycles" not in bpy.context.preferences.addons:
        import addon_utils
        addon_utils.enable("cycles")


def reset_scene(fps=24):
    """Cena vazia. Só altera a sessão em memória, nunca arquivos."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    ensure_cycles()
    sc = bpy.context.scene
    sc.unit_settings.system, sc.unit_settings.scale_length = "METRIC", 1.0
    sc.render.fps = fps
    return sc


def collection(name, parent=None):
    col = bpy.data.collections.get(name) or bpy.data.collections.new(name)
    parent = parent or bpy.context.scene.collection
    if col.name not in parent.children:
        parent.children.link(col)
    return col


def link(obj, col=None):
    (col or bpy.context.scene.collection).objects.link(obj)
    return obj


def mesh_object(name, verts, faces, col=None, smooth=True, attrs=None):
    """Malha a partir de arrays numpy (rápido mesmo com milhões de faces)."""
    import numpy as np
    me = bpy.data.meshes.new(name)
    verts, faces = np.asarray(verts, np.float32), np.asarray(faces, np.int32)
    n = faces.shape[1]
    me.vertices.add(len(verts)); me.vertices.foreach_set("co", verts.ravel())
    me.loops.add(faces.size); me.loops.foreach_set("vertex_index", faces.ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set("loop_start", np.arange(0, faces.size, n, dtype=np.int32))
    me.update(calc_edges=True)
    if me.validate():
        print(f"[aviso] {name}: a malha tinha dados inválidos, corrigidos por validate()")
    me.polygons.foreach_set("use_smooth", np.full(len(faces), smooth))
    for key, val in (attrs or {}).items():
        a = me.attributes.new(key, "FLOAT", "POINT"); a.data.foreach_set("value", np.asarray(val, np.float32))
    return link(bpy.data.objects.new(name, me), col)


def world_bounds(objs):
    dg = bpy.context.evaluated_depsgraph_get()
    pts = [o.evaluated_get(dg).matrix_world @ Vector(c) for o in objs for c in o.evaluated_get(dg).bound_box]
    lo = Vector(min(p[i] for p in pts) for i in range(3)); hi = Vector(max(p[i] for p in pts) for i in range(3))
    return lo, hi


def fcurves_of(id_block):
    """F-curves de um datablock: ações em camadas (4.4+/5.x) e legadas."""
    ad = id_block.animation_data
    if not ad or not ad.action:
        return []
    act = ad.action
    if hasattr(act, "layers") and act.layers:
        slot = ad.action_slot
        return [fc for l in act.layers for s in l.strips for b in s.channelbags
                if slot is None or b.slot_handle == slot.handle for fc in b.fcurves]
    return list(getattr(act, "fcurves", []))


def ease(id_block, start=0.45, end=0.45, path=None):
    """Aceleração/desaceleração naturais: alças horizontais com comprimento relativo ao trecho.
    start/end em 0..1; valor maior = arranque/parada mais longo."""
    for fc in fcurves_of(id_block):
        if path and fc.data_path != path:
            continue
        k = fc.keyframe_points
        for i, p in enumerate(k):
            p.interpolation = "BEZIER"
            if 0 < i < len(k) - 1:                         # chaves do meio passam sem parar
                p.handle_left_type = p.handle_right_type = "AUTO_CLAMPED"
                continue
            p.handle_left_type = p.handle_right_type = "FREE"
            if i == 0 and len(k) > 1:
                p.handle_right = (p.co[0] + (k[1].co[0] - p.co[0]) * max(start, 0.01), p.co[1])
                p.handle_left = (p.co[0] - 1, p.co[1])
            elif i:
                p.handle_left = (p.co[0] - (p.co[0] - k[i - 1].co[0]) * max(end, 0.01), p.co[1])
                p.handle_right = (p.co[0] + 1, p.co[1])
        fc.update()


def kelvin(t):
    """Cor linear aproximada de um corpo negro (Tanner Helland), normalizada pelo máximo."""
    t = t / 100.0
    r = 255 if t <= 66 else 329.7 * (t - 60) ** -0.1332
    g = 99.47 * math.log(t) - 161.12 if t <= 66 else 288.12 * (t - 60) ** -0.0755
    b = 255 if t >= 66 else (0 if t <= 19 else 138.52 * math.log(t - 10) - 305.04)
    c = [min(max(x, 0), 255) / 255 for x in (r, g, b)]
    c = [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return tuple(x / max(c) for x in c)


# ------------------------------------------------------------------ nós
class Nodes:
    """Atalho para montar node trees: n.add(tipo, props, **inputs) aceita valor ou socket."""

    def __init__(self, tree):
        self.t, self.x = tree, 0

    def add(self, kind, props=None, inputs=None, **kw):
        nd = self.t.nodes.new(kind)
        nd.location = (self.x, -300 * (len(self.t.nodes) % 4)); self.x += 90
        for k, v in (props or {}).items():
            setattr(nd, k, v)
        for k, v in {**(inputs or {}), **{a.replace("_", " "): b for a, b in kw.items()}}.items():
            self.set(nd, k, v)
        return nd

    def set(self, nd, key, val):
        sock = nd.inputs[key]
        if isinstance(val, bpy.types.NodeSocket):
            self.t.links.new(val, sock)
        else:
            if sock.type == "RGBA" and len(val) == 3:
                val = (*val, 1)
            sock.default_value = val

    def math(self, op, a, b=0.0, c=0.0, clamp=False):
        nd = self.add("ShaderNodeMath", {"operation": op, "use_clamp": clamp})
        for i, v in enumerate((a, b, c)):
            self.set(nd, i, v)
        return nd.outputs[0]

    def mix(self, fac, a, b, mode="MIX"):
        nd = self.add("ShaderNodeMix", {"data_type": "RGBA", "blend_type": mode})
        self.set(nd, 0, fac); self.set(nd, 6, a); self.set(nd, 7, b)
        return nd.outputs[2]

    def ramp(self, fac, stops, interp="EASE"):
        nd = self.add("ShaderNodeValToRGB"); cr = nd.color_ramp; cr.interpolation = interp
        while len(cr.elements) < len(stops):
            cr.elements.new(0.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position = p; e.color = (*c, 1) if len(c) == 3 else c
        self.set(nd, 0, fac)
        return nd.outputs[0]

    def noise(self, vec, scale, detail=4, rough=0.5, distortion=0.0, lac=2.0):
        nd = self.add("ShaderNodeTexNoise", {"noise_dimensions": "3D"}, {"Vector": vec, "Scale": scale, "Detail": detail,
                      "Roughness": rough, "Distortion": distortion, "Lacunarity": lac})
        return nd.outputs[0]

    def voronoi(self, vec, scale, feature="F1", out="Distance"):
        nd = self.add("ShaderNodeTexVoronoi", {"feature": feature}, {"Vector": vec, "Scale": scale})
        return nd.outputs[out]


def new_material(name):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    mat.node_tree.nodes.clear()
    n = Nodes(mat.node_tree)
    out = n.add("ShaderNodeOutputMaterial")
    return mat, n, out


def _texture(n, vec, spec):
    kind, scale = spec.get("texture", "noise"), spec["scale"]
    if "stretch" in spec:
        m = n.add("ShaderNodeMapping", inputs={"Vector": vec, "Scale": spec["stretch"]}); vec = m.outputs[0]
    if kind == "noise":
        return n.noise(vec, scale, spec.get("detail", 4), spec.get("roughness", 0.5), spec.get("distortion", 0))
    if kind == "voronoi":
        return n.voronoi(vec, scale, spec.get("feature", "F1"))
    if kind == "wave":
        nd = n.add("ShaderNodeTexWave", {"wave_type": spec.get("wave_type", "BANDS"), "bands_direction": spec.get("direction", "X")},
                   {"Vector": vec, "Scale": scale, "Distortion": spec.get("distortion", 0), "Detail": spec.get("detail", 2)})
        return nd.outputs[1]
    raise ValueError(f"textura desconhecida: {kind}")


def make_material(preset_name, name=None, overrides=None, scale=1.0):
    """Material procedural a partir de material_presets.json.

    overrides: dict de sockets do Principled. `scale`: multiplica frequências (e divide alturas) quando
    o objeto não está em tamanho real. Coordenadas de objeto: aplique a escala antes."""
    spec = preset("material", preset_name)
    mat, n, out = new_material(name or f"MAT_{preset_name}")
    vec = n.add("ShaderNodeTexCoord").outputs["Object"]
    if scale != 1.0:
        vec = n.add("ShaderNodeVectorMath", {"operation": "SCALE"}, {0: vec, "Scale": scale}).outputs[0]
    if spec["shader"] == "metal":
        bsdf = n.add("ShaderNodeBsdfMetallic", {"fresnel_type": "PHYSICAL_CONDUCTOR"})
    elif spec["shader"] == "glass":
        bsdf = n.add("ShaderNodeBsdfGlass")
    else:
        bsdf = n.add("ShaderNodeBsdfPrincipled")
        bsdf.subsurface_method = spec.get("subsurface_method", "RANDOM_WALK")
    for k, v in spec["inputs"].items():
        if k == "Subsurface Scale":
            v = v / scale
        n.set(bsdf, k, v)
    if cv := spec.get("color_variation"):
        col = n.ramp(_texture(n, vec, cv), cv["stops"])
        if bl := cv.get("overlay"):
            col = n.mix(bl["mix"], col, n.ramp(_texture(n, vec, bl), bl["stops"]), bl.get("mode", "MULTIPLY"))
        n.set(bsdf, "Color" if spec["shader"] == "glass" else "Base Color", col)
    if rv := spec.get("roughness_variation"):
        mr = n.add("ShaderNodeMapRange", inputs={"Value": _texture(n, vec, rv), "From Min": 0.3, "From Max": 0.7,
                                                  "To Min": rv["min"], "To Max": rv["max"]})
        n.set(bsdf, "Roughness", mr.outputs[0])
    nrm = None
    for b in spec.get("bump", []):
        inp = {"Height": _texture(n, vec, b), "Distance": b["distance"] / scale, "Strength": b.get("strength", 1.0)}
        if nrm:
            inp["Normal"] = nrm
        nrm = n.add("ShaderNodeBump", {"invert": b.get("invert", False)}, inp).outputs[0]
    if nrm:
        n.set(bsdf, "Normal", nrm)
    for k, v in (overrides or {}).items():
        for l in list(bsdf.inputs[k].links):
            mat.node_tree.links.remove(l)
        n.set(bsdf, k, v)
    n.set(out, "Surface", bsdf.outputs[0])
    if vol := spec.get("volume"):
        kind = {"absorption": "ShaderNodeVolumeAbsorption", "scatter": "ShaderNodeVolumeScatter"}[vol["type"]]
        vn = n.add(kind, inputs={"Color": vol["color"], "Density": vol["density"] * scale})
        n.set(out, "Volume", vn.outputs[0])
    mat["a3d_preset"] = preset_name
    return mat


# ------------------------------------------------------------------ luz
def look_at(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat("-Z", "Y").to_euler()


def polar(center, radius, az, el):
    """az 0 = frente (-Y), positivo para a direita da câmera; el = elevação. Graus."""
    a, e = math.radians(az), math.radians(el)
    return Vector(center) + radius * Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e)))


def soften_light(ld, softness):
    """Queda suave da emissão até a borda, como o difusor de uma softbox real. Sem isso, vidro e metal
    refletem retângulos brancos de borda dura. Compensa a potência perdida pelo gradiente."""
    ld.use_nodes = True; ld.node_tree.nodes.clear(); n = Nodes(ld.node_tree)
    uv = n.add("ShaderNodeSeparateXYZ", inputs={"Vector": n.add("ShaderNodeNewGeometry").outputs["Parametric"]})
    f, gain = 1.0, 1.0
    for ax in (0, 1):
        d = n.math("SUBTRACT", 1.0, n.math("ABSOLUTE", n.math("MULTIPLY_ADD", uv.outputs[ax], 2.0, -1.0)))   # 0 borda, 1 centro
        m = n.add("ShaderNodeMapRange", {"interpolation_type": "SMOOTHERSTEP"}, {"Value": d, "From Min": 0.0, "From Max": softness})
        f = n.math("MULTIPLY", m.outputs[0], f); gain /= (1 - softness / 2)
    em = n.add("ShaderNodeEmission", inputs={"Strength": n.math("MULTIPLY", f, gain)})
    n.set(n.add("ShaderNodeOutputLight"), "Surface", em.outputs[0])


def area_light(name, loc, target, size, power, temp=5600, col=None, spread=180, shape="RECTANGLE", softness=0.6):
    ld = bpy.data.lights.new(name, "AREA")
    ld.shape = shape; ld.size = size[0]; ld.size_y = size[1]
    ld.energy, ld.color, ld.spread = power, kelvin(temp), math.radians(spread)
    if softness:
        soften_light(ld, softness)
    ob = link(bpy.data.objects.new(name, ld), col); ob.location = loc; look_at(ob, target)
    ob.visible_camera = False                       # invisível direto; continua em reflexos e refrações
    return ob


def make_world(top=(0.02, 0.02, 0.022), bottom=(0.002, 0.002, 0.002), strength=1.0, hdri=None, rotation=0.0):
    w = bpy.data.worlds.new("WORLD"); bpy.context.scene.world = w
    if not w.node_tree:
        w.use_nodes = True
    w.node_tree.nodes.clear(); n = Nodes(w.node_tree)
    out = n.add("ShaderNodeOutputWorld"); geo = n.add("ShaderNodeTexCoord").outputs["Generated"]
    if hdri:
        m = n.add("ShaderNodeMapping", inputs={"Vector": geo, "Rotation": (0, 0, math.radians(rotation))})
        env = n.add("ShaderNodeTexEnvironment", inputs={"Vector": m.outputs[0]})
        env.image = bpy.data.images.load(os.path.abspath(hdri)); col = env.outputs[0]
    else:
        z = n.add("ShaderNodeSeparateXYZ", inputs={"Vector": geo}).outputs[2]
        col = n.ramp(n.math("MULTIPLY_ADD", z, 0.5, 0.5), [(0.25, bottom), (0.8, top)])
    bg = n.add("ShaderNodeBackground", inputs={"Color": col, "Strength": strength})
    n.set(out, "Surface", bg.outputs[0])
    return w


def make_light_rig(preset_name, center=(0, 0, 0), radius=1.0, power=1.0, hdri=None, col=None, floor=None, stage=None):
    """Instancia um rig de lighting_presets.json em volta do assunto. Distâncias e tamanhos em raios do
    assunto; potência escala com raio², mantendo a exposição em qualquer escala. floor = altura do chão:
    ergue painéis que encostariam nele. stage = objeto do cenário: painéis
    laterais baixos deixam de iluminá-lo (light linking), senão abrem uma poça branca ao lado do assunto."""
    spec = preset("lighting", preset_name); col = col or collection("LIGHTS"); out = []
    for l in spec["lights"]:
        loc = polar(center, l["distance"] * radius, l["azimuth"], l["elevation"])
        if floor is not None:
            loc.z = max(loc.z, floor + radius * (0.55 + l["size"][-1] / 2 * math.cos(math.radians(l["elevation"]))))
        out.append(area_light(f"LGT_{l['name']}", loc, center, [s * radius for s in l["size"]],
                              l["watts"] * power * radius ** 2, l.get("kelvin", 5600), col,
                              l.get("spread", 180),
                              l.get("shape", "RECTANGLE"), l.get("softness", 0.6)))
        if stage is not None and l["elevation"] < 25:
            lk = bpy.data.collections.new(f"LINK_{l['name']}"); lk.objects.link(stage)
            lk.collection_objects[0].light_linking.link_state = "EXCLUDE"; out[-1].light_linking.receiver_collection = lk
    w = spec.get("world", {})
    make_world(w.get("top", (0.02,) * 3), w.get("bottom", (0.002,) * 3), w.get("strength", 1.0), hdri)
    if vol := spec.get("atmosphere"):
        me = bpy.data.meshes.new("ATMOSPHERE"); r = vol["extent"] * radius
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_cube(bm, size=2 * r); bm.to_mesh(me); bm.free()
        ob = link(bpy.data.objects.new("ATMOSPHERE", me), col); ob.location = center; ob.display_type = "WIRE"
        mat, n, o = new_material("MAT_atmosphere")
        n.set(o, "Volume", n.add("ShaderNodeVolumeScatter", inputs={"Density": vol["density"] / radius,
                                                                     "Anisotropy": vol.get("anisotropy", 0.4)}).outputs[0])
        me.materials.append(mat)
    return out


# ------------------------------------------------------------------ câmera
class CameraRig:
    """Pivô (órbita) + câmera filha (dolly/truck/pedestal/pan/tilt/roll) + alvo de foco.
    Tudo editável no .blend com poucas chaves Bézier."""

    def __init__(self, center=(0, 0, 0), radius=1.0, lens=50, fstop=8.0, sensor=36.0, name="CAM_main"):
        sc = bpy.context.scene; col = collection("CAMERA"); self.radius = radius
        self.pivot = link(bpy.data.objects.new(name + "_pivot", None), col); self.pivot.location = center
        self.pivot.empty_display_size = radius * 0.2
        self.data = bpy.data.cameras.new(name); self.cam = link(bpy.data.objects.new(name, self.data), col)
        self.cam.parent = self.pivot
        self.data.lens, self.data.sensor_width = lens, sensor
        self.data.clip_start, self.data.clip_end = radius * 0.005, radius * 500
        self.focus = link(bpy.data.objects.new(name + "_focus", None), col); self.focus.location = center
        self.focus.empty_display_size = radius * 0.05
        self.data.dof.use_dof = True; self.data.dof.focus_object = self.focus; self.data.dof.aperture_fstop = fstop
        sc.camera = self.cam

    def fit_distance(self, margin=1.25):
        """Distância em que o assunto (esfera envolvente) cabe no quadro com a margem pedida."""
        r = bpy.context.scene.render; asp = r.resolution_x / r.resolution_y
        fov = 2 * math.atan(self.data.sensor_width / (2 * self.data.lens))
        half = min(fov, 2 * math.atan(math.tan(fov / 2) / asp)) / 2 if asp >= 1 else \
            math.atan(math.tan(fov / 2) * asp)
        return self.radius * margin / math.sin(half)

    def fit_box(self, lo, hi, az=0, el=8, margin=1.12):
        """Distância que enquadra a caixa real do assunto (melhor que a esfera para objetos largos/altos)."""
        r = bpy.context.scene.render; tx = self.data.sensor_width / (2 * self.data.lens); ty = tx * r.resolution_y / r.resolution_x
        if r.resolution_y > r.resolution_x:
            ty = self.data.sensor_width / (2 * self.data.lens); tx = ty * r.resolution_x / r.resolution_y
        back = polar((0, 0, 0), 1, az, el); right = Vector((math.cos(math.radians(az)), math.sin(math.radians(az)), 0)); up = back.cross(right)
        c = (Vector(lo) + Vector(hi)) / 2; best = 0
        for i in range(8):
            v = Vector([(lo, hi)[i >> k & 1][k] for k in range(3)]) - c
            best = max(best, v.dot(back) + margin * max(abs(v.dot(right)) / tx, abs(v.dot(up)) / ty))
        return best

    def key(self, frame, az=0, el=8, dist=None, truck=0, pedestal=0, pan=0, tilt=0, roll=0, lens=None,
            pivot=None, focus=None, fstop=None):
        r = math.radians; d = self.fit_distance() if dist is None else dist
        self.pivot.rotation_euler = (r(90 - el), 0, r(az)); self.pivot.keyframe_insert("rotation_euler", frame=frame)
        self.cam.location = (truck, pedestal, d); self.cam.keyframe_insert("location", frame=frame)
        self.cam.rotation_euler = (r(tilt), r(-pan), r(roll)); self.cam.keyframe_insert("rotation_euler", frame=frame)
        if pivot is not None:
            self.pivot.location = pivot; self.pivot.keyframe_insert("location", frame=frame)
        if lens is not None:
            self.data.lens = lens; self.data.keyframe_insert("lens", frame=frame)
        if focus is not None:
            self.focus.location = focus; self.focus.keyframe_insert("location", frame=frame)
        if fstop is not None:
            self.data.dof.aperture_fstop = fstop; self.data.keyframe_insert("dof.aperture_fstop", frame=frame)

    def ease(self, start=0.45, end=0.45):
        for b in (self.pivot, self.cam, self.focus, self.data):
            ease(b, start, end)

    def move(self, name, f0, f1, intensity=1.0, **base):
        """Aplica um movimento de camera_presets.json entre f0 e f1."""
        spec = preset("camera", name); fit = base.pop("dist", None) or self.fit_distance()
        if spec.get("path"):
            raise SystemExit(f"{name} é movimento de trajeto: use CameraRig.fly_path(points, f0, f1)")
        lens0 = self.data.lens
        for i, k in enumerate(spec["keys"]):
            t = k.get("t", i / max(len(spec["keys"]) - 1, 1)); st = dict(base)
            for p in ("az", "el", "pan", "tilt", "roll"):
                if p in k:
                    st[p] = base.get(p, 8 if p == "el" else 0) + k[p] * intensity
            st["dist"] = fit * (1 + (k.get("dist", 1) - 1) * intensity)
            for p in ("truck", "pedestal"):
                st[p] = base.get(p, 0) + k.get(p, 0) * self.radius * intensity
            if "lens" in k:
                st["lens"] = lens0 * (1 + (k["lens"] - 1) * intensity)
            if "focus_depth" in k:                       # rack focus: alvo desliza ao longo do eixo óptico
                bpy.context.view_layer.update()
                axis = (polar((0, 0, 0), 1, base.get("az", 0), base.get("el", 8)))
                st["focus"] = Vector(self.pivot.location) + axis * k["focus_depth"] * self.radius
            self.key(round(f0 + t * (f1 - f0)), **st)
        e = spec.get("ease", [0.45, 0.45])
        if spec.get("linear"):
            for b in (self.pivot, self.cam):
                for fc in fcurves_of(b):
                    for p in fc.keyframe_points:
                        p.interpolation = "LINEAR"
        else:
            self.ease(*e)
        return spec

    def fly_path(self, points, f0, f1, look=None, bank=0.0, ease_in=0.3, ease_out=0.3):
        """Fly-through/FPV: câmera em curva NURBS. look=None olha na direção do trajeto."""
        cu = bpy.data.curves.new("CAM_path", "CURVE"); cu.dimensions = "3D"; cu.twist_mode = "Z_UP"
        sp = cu.splines.new("NURBS"); sp.points.add(len(points) - 1); sp.use_endpoint_u = True; sp.order_u = 4
        for p, c in zip(sp.points, points):
            p.co = (*c, 1)
        ob = link(bpy.data.objects.new("CAM_path", cu), collection("CAMERA"))
        self.cam.parent = None; self.cam.location = (0, 0, 0); self.cam.rotation_euler = (0, 0, 0)
        for b in (self.cam,):
            b.animation_data_clear()
        c = self.cam.constraints.new("FOLLOW_PATH"); c.target = ob; c.use_fixed_location = True
        c.forward_axis, c.up_axis, c.use_curve_follow = "TRACK_NEGATIVE_Z", "UP_Y", look is None
        c.offset_factor = 0; c.keyframe_insert("offset_factor", frame=f0)
        c.offset_factor = 1; c.keyframe_insert("offset_factor", frame=f1); ease(self.cam, ease_in, ease_out)
        if look is not None:
            self.focus.location = look
            t = self.cam.constraints.new("TRACK_TO"); t.target = self.focus; t.track_axis, t.up_axis = "TRACK_NEGATIVE_Z", "UP_Y"
        if bank:
            mid = (f0 + f1) // 2
            for f, a in ((f0, 0), (mid, bank), (f1, 0)):
                self.cam.rotation_euler[2] = math.radians(a); self.cam.keyframe_insert("rotation_euler", index=2, frame=f)
        return ob


# ------------------------------------------------------------------ hardware e render
def compute_devices():
    """GPUs utilizáveis pelo Cycles, por backend."""
    ensure_cycles(); p = bpy.context.preferences.addons["cycles"].preferences; found = {}
    for b in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
        try:
            p.compute_device_type = b; p.refresh_devices()
            g = [d.name for d in p.devices if d.type == b]
            if g:
                found[b] = g
        except (TypeError, RuntimeError):
            continue
    try:
        p.compute_device_type = "NONE"
    except TypeError:
        pass
    return found


def use_best_device(scene):
    gpus = compute_devices()
    if gpus:
        b = next(iter(gpus)); p = bpy.context.preferences.addons["cycles"].preferences
        p.compute_device_type = b; p.refresh_devices()
        for d in p.devices:
            d.use = d.type == b
        scene.cycles.device = "GPU"
        return f"{b}: {', '.join(gpus[b])}"
    scene.cycles.device = "CPU"
    return f"CPU ({os.cpu_count()} threads)"


def apply_render_preset(scene, name, resolution=None, samples=None):
    """Configura Cycles/EEVEE. Retorna o que foi aplicado."""
    ensure_cycles(); s = preset("render", name); r, c = scene.render, scene.cycles
    r.engine = s["engine"] if s["engine"] != "EEVEE" else (
        "BLENDER_EEVEE" if bpy.app.version >= (5, 0, 0) else "BLENDER_EEVEE_NEXT")
    r.resolution_x, r.resolution_y = resolution or s["resolution"]; r.resolution_percentage = 100
    dev = "EEVEE"
    if s["engine"] == "CYCLES":
        dev = use_best_device(scene)
        c.samples = samples or s["samples"]; c.use_adaptive_sampling = True
        c.adaptive_threshold = s["noise_threshold"]; c.adaptive_min_samples = s.get("min_samples", 0)
        c.use_denoising = s["denoise"]
        if s["denoise"]:
            c.denoiser = "OPENIMAGEDENOISE"; c.denoising_input_passes = "RGB_ALBEDO_NORMAL"
            c.denoising_prefilter = s.get("prefilter", "ACCURATE")
        for k, v in s["bounces"].items():
            setattr(c, {"total": "max_bounces", "transparent": "transparent_max_bounces"}.get(k, f"{k}_bounces"), v)
        c.caustics_reflective = c.caustics_refractive = s.get("caustics", True)
        c.blur_glossy = s.get("filter_glossy", 0.5)
        c.sample_clamp_indirect = s.get("clamp_indirect", 10); c.sample_clamp_direct = 0
        c.use_animated_seed = True
        if hasattr(c, "use_guiding"):
            c.use_guiding = bool(s.get("path_guiding")) and c.device == "CPU"
        r.use_persistent_data = True
    if hasattr(r, "compositor_device") and not (dev or "").startswith(("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI")):
        r.compositor_device = "CPU"                 # em servidor sem GPU/EGL o padrão aborta o processo
    r.use_motion_blur = s.get("motion_blur", False); r.motion_blur_shutter = 0.5
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = s.get("look", "AgX - Medium High Contrast")
    except TypeError:
        scene.view_settings.look = "None"
    return {"preset": name, "device": dev, "engine": r.engine, "resolution": [r.resolution_x, r.resolution_y],
            "samples": c.samples if s["engine"] == "CYCLES" else None}


def image_output(scene, fmt="PNG", depth="16", codec="ZIP"):
    im = scene.render.image_settings
    if hasattr(im, "media_type"):
        im.media_type = "MULTI_LAYER_IMAGE" if fmt == "OPEN_EXR_MULTILAYER" else "IMAGE"
    im.file_format = fmt
    if fmt.startswith("OPEN_EXR"):
        im.color_depth = depth if depth in ("16", "32") else "16"; im.exr_codec = codec
    elif fmt == "PNG":
        im.color_mode, im.color_depth, im.compression = "RGB", depth, 30


def save_blend(path, pack=True):
    """Salva .blend. Recusa sobrescrever arquivo que não foi criado por esta skill."""
    path = os.path.abspath(path); os.makedirs(os.path.dirname(path), exist_ok=True)
    marker = path + ".a3d"
    if os.path.exists(path) and not os.path.exists(marker):
        raise SystemExit(f"recusado: {path} já existe e não foi gerado por esta skill. Use outro nome.")
    if pack:
        bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=path, compress=True, check_existing=False)
    open(marker, "w").write("gerado por advanced-3d-studio\n")
    return path
