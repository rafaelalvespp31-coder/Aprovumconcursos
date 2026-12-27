"""THE LIVING BRAIN — monta a cena e salva living_brain.blend.   uso: a3d 02_build_scene.py

Escala real em metros. Interfaces dielétricas com IOR relativo (o Cycles não tem prioridade de meios):
  ar|cristal 1.55 · cristal|líquido 1.55/1.333 · cristal|ar interno 1.55 · líquido|ar 1.333
"""
import math, os, sys
import numpy as np, bpy
from mathutils import Vector, Matrix, noise as mnoise
from mathutils.kdtree import KDTree
import common as A

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.realpath(__file__)), ".."))
D = np.load(f"{ROOT}/assets/geometry/brain.npz")
FPS, DUR = 24, 5; F0, F1 = 1, FPS * DUR
R_OUT, R_IN, LEVEL = 0.125, 0.119, 0.0785
N_CRYSTAL, N_LIQ = 1.55, 1.333
rng = np.random.default_rng(11)
sc = A.reset_scene(FPS); sc.frame_start, sc.frame_end = F0, F1
sc.render.resolution_x, sc.render.resolution_y = 1920, 1080
C = {k: A.collection(k) for k in ("BRAIN", "CRYSTAL", "LIQUID", "SET", "LIGHTS")}
mm = 1e-3

# =============================================================== materiais
def cortex_material(name, crown, valley, folia=False):
    mat, n, out = A.new_material(name)
    vec = n.add("ShaderNodeTexCoord").outputs["Object"]
    s = n.add("ShaderNodeAttribute", {"attribute_name": "sulc"}).outputs["Factor"]
    s = n.add("ShaderNodeMapRange", inputs={"Value": s, "From Min": -0.7, "From Max": 0.75, "To Min": 0, "To Max": 1}).outputs[0]
    mott = n.noise(vec, 160, 5, 0.6, 0.4); fine = n.noise(vec, 900, 5, 0.62)
    s2 = n.math("ADD", s, n.math("MULTIPLY", n.math("SUBTRACT", mott, 0.5), 0.55), clamp=True)
    mid = tuple(0.55 * a + 0.45 * b for a, b in zip(crown, valley))
    col = n.ramp(s2, [(0.08, crown), (0.5, mid), (0.95, valley)])
    # manchas de perfusão: rosado x creme
    col = n.mix(n.math("MULTIPLY", n.ramp(n.noise(vec, 62, 3, 0.5, 0.8), [(0.38, (0,) * 3), (0.68, (1,) * 3)]), 0.42), col, (0.70, 0.30, 0.255))
    # arteríolas da pia: bordas de Voronoi distorcidas, em duas escalas, com calibre irregular
    dist = n.add("ShaderNodeTexNoise", inputs={"Vector": vec, "Scale": 260, "Detail": 3}).outputs[1]
    for scale, width, amt in ((210, 0.045, 0.5), (620, 0.055, 0.32)):
        warp = n.add("ShaderNodeVectorMath", {"operation": "MULTIPLY_ADD"}, {0: dist, 1: (1.6 / scale,) * 3, 2: vec}).outputs[0]
        e = n.voronoi(warp, scale, "DISTANCE_TO_EDGE")
        w = n.math("MULTIPLY", n.noise(vec, scale * 0.7, 2), 2 * width)
        line = n.math("SUBTRACT", 1.0, n.math("DIVIDE", e, w), clamp=True)
        gate = n.ramp(n.noise(vec, scale * 0.42, 2, distortion=0.5), [(0.46, (0,) * 3), (0.62, (1,) * 3)])
        col = n.mix(n.math("MULTIPLY", n.math("MULTIPLY", line, gate), amt), col, (0.36, 0.035, 0.03))
    h1 = n.add("ShaderNodeBump", inputs={"Height": n.noise(vec, 420, 4, 0.55), "Distance": 0.34 * mm, "Strength": 0.9}).outputs[0]
    h2 = n.add("ShaderNodeBump", inputs={"Height": fine, "Distance": 0.14 * mm, "Strength": 0.9, "Normal": h1}).outputs[0]
    h3 = n.add("ShaderNodeBump", inputs={"Height": n.noise(vec, 3400, 3, 0.6), "Distance": 0.03 * mm, "Strength": 0.8, "Normal": h2}).outputs[0]
    rough = n.add("ShaderNodeMapRange", inputs={"Value": fine, "From Min": 0.3, "From Max": 0.7, "To Min": 0.17, "To Max": 0.32}).outputs[0]
    # pia-máter molhada: IOR efetivo ~1.50 (membrana proteica) visto de dentro do líquido -> relativo 1.125
    b = n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": col, "Roughness": rough, "IOR": 1.50 / N_LIQ, "Normal": h3,
              "Subsurface Weight": 0.55, "Subsurface Radius": (1.0, 0.36, 0.2), "Subsurface Scale": 1.7 * mm, "Subsurface Anisotropy": 0.8})
    b.subsurface_method = "BURLEY"
    # LOD por tipo de raio: rebatidas difusas não precisam de 12 texturas (-20% de tempo, mesma imagem)
    avg = tuple(0.62 * a + 0.38 * b_ for a, b_ in zip(crown, valley))
    lod = n.add("ShaderNodeMixShader"); n.set(lod, 0, n.math("GREATER_THAN", n.add("ShaderNodeLightPath").outputs["Diffuse Depth"], 0.5))
    n.set(lod, 1, b.outputs[0]); n.set(lod, 2, n.add("ShaderNodeBsdfDiffuse", inputs={"Color": avg}).outputs[0])
    n.set(out, "Surface", lod.outputs[0]); return mat

def vessel_material(name, a, b_, sss):
    mat, n, out = A.new_material(name)
    vec = n.add("ShaderNodeTexCoord").outputs["Object"]
    col = n.ramp(n.noise(vec, 320, 4, 0.6), [(0.3, a), (0.7, b_)])
    bump = n.add("ShaderNodeBump", inputs={"Height": n.noise(vec, 1500, 3), "Distance": 0.04 * mm}).outputs[0]
    b = n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": col, "Roughness": 0.2, "IOR": 1.47 / N_LIQ, "Normal": bump,
              "Subsurface Weight": sss, "Subsurface Radius": (1, 0.2, 0.12), "Subsurface Scale": 0.5 * mm})
    n.set(out, "Surface", b.outputs[0]); return mat

def glass(name, ior, color=(1, 1, 1), bump=None):
    mat, n, out = A.new_material(name)
    g = n.add("ShaderNodeBsdfGlass", {"distribution": "MULTI_GGX"}, {"Color": color, "Roughness": 0.0, "IOR": ior})
    n.set(out, "Surface", g.outputs[0]); return mat, n, g

# =============================================================== encéfalo
brain = A.link(bpy.data.objects.new("BRAIN_ctrl", None), C["BRAIN"]); brain.empty_display_size = 0.03
cx = cortex_material("MAT_cortex", (0.80, 0.545, 0.455), (0.40, 0.115, 0.095))
cbm = cortex_material("MAT_cerebellum", (0.72, 0.43, 0.345), (0.30, 0.075, 0.06))
bsm = cortex_material("MAT_brainstem", (0.82, 0.64, 0.52), (0.55, 0.27, 0.21))
for key, mat, sub in (("cortex_L", cx, 1), ("cortex_R", cx, 1), ("cerebellum", cbm, 0), ("brainstem", bsm, 0)):
    ob = A.mesh_object(f"BRAIN_{key}", D[key + "_v"], D[key + "_f"], C["BRAIN"], attrs={"sulc": D[key + "_s"]})
    ob.data.materials.append(mat); ob.parent = brain
    if sub:
        m = ob.modifiers.new("Subdivision", "SUBSURF"); m.levels, m.render_levels = 0, sub; m.use_limit_surface = False  # superfície-limite com valência 15 custa ~9 GB
for key, a, b_, sss in (("arteries", (0.21, 0.006, 0.008), (0.33, 0.014, 0.014), 0.15), ("veins", (0.075, 0.012, 0.03), (0.17, 0.02, 0.045), 0.25),
                        ("capillaries", (0.27, 0.012, 0.014), (0.22, 0.010, 0.022), 0.15)):
    cu = bpy.data.curves.new(f"VESSEL_{key}", "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = 1.0; cu.use_fill_caps = True
    cu.bevel_resolution = 2 if key != "capillaries" else 0; p, i = D[key + "_p"], 0
    for cnt in D[key + "_n"]:
        sp = cu.splines.new("POLY"); sp.points.add(int(cnt) - 1); q = p[i:i + cnt]; i += cnt
        sp.points.foreach_set("co", np.c_[q[:, :3], np.ones(cnt)].astype(np.float32).ravel())
        sp.points.foreach_set("radius", q[:, 3]); sp.use_smooth = True
    ob = A.link(bpy.data.objects.new(f"VESSEL_{key}", cu), C["BRAIN"]); ob.parent = brain
    cu.materials.append(vessel_material(f"MAT_{key}", a, b_, sss))

def drive(owner, path, expr, index=-1):
    fc = owner.driver_add(path, index) if index >= 0 else owner.driver_add(path)
    fc.driver.type = "SCRIPTED"; fc.driver.expression = expr
    if not fc.driver.is_valid: raise SystemExit(f"driver inválido: {expr}")

BRAIN_Z, YAW = -0.0055, 118
T = f"((frame-{F0})/{FPS})"
# flutuação amortecida pelo líquido + pulso cerebral (duplo, ~0,35% do volume linear)
brain.location = (0, 0, BRAIN_Z)
drive(brain, "location", f"{BRAIN_Z}+0.0011*sin({T}*1.05)", 2)
drive(brain, "location", f"0.0009*sin({T}*0.8+0.6)", 0)
drive(brain, "rotation_euler", f"0.016*sin({T}*0.9)", 1)
drive(brain, "rotation_euler", f"{math.radians(YAW)}+0.03*sin({T}*0.55-0.4)", 2)
for i in range(3):
    drive(brain, "scale", f"1+0.0035*pow(max(sin({T}*3.4),0),3)+0.0016*pow(max(sin({T}*3.4-1.1),0),3)", i)

# =============================================================== líquido: modos de sloshing
# Superfície livre por superposição dos modos lineares de um recipiente circular (raízes de J'm).
# omega = sqrt(g k tanh(k H)); reproduzido 5x mais lento, como captura em alta velocidade.
from scipy.special import jv
Rw = math.sqrt(R_IN ** 2 - LEVEL ** 2); SLOW, AREF = 0.2, 2.6 * mm
MODES = [  # m, raiz, fase angular, amplitude (x AREF), fase temporal
    (1, 1.8412, 0.4, 1.00, 0.0), (1, 1.8412, 0.4 + math.pi / 2, 0.55, 1.3), (2, 3.0542, 1.1, 0.42, 0.7),
    (0, 3.8317, 0.0, 0.34, 2.1), (3, 4.2012, 2.0, 0.22, 0.2)]
MEN_H, MEN_L = 1.9 * mm, 2.7 * mm                                            # menisco: comprimento capilar da água
NS, NA = 110, 256
s_ = 1 - (1 - np.linspace(0, 1, NS + 1)[1:]) ** 1.7                           # anéis mais densos na borda
ang = np.linspace(0, 2 * math.pi, NA, endpoint=False)
def disc(mode=None):
    S, TH = np.meshgrid(s_, ang, indexing="ij"); z = LEVEL + MEN_H * np.exp(-(1 - S) * Rw / MEN_L)
    if mode:
        m, k, ph, *_ = mode; z = z + AREF * jv(m, k * S) / abs(jv(m, k)) * np.cos(m * (TH - ph)); c0 = AREF * jv(m, 0) / abs(jv(m, k))
    else: c0 = 0
    r = S * (np.sqrt(R_IN ** 2 - z[-1] ** 2) + 0.03 * mm)[None]
    return np.vstack([[0, 0, LEVEL + c0], np.stack([r * np.cos(TH), r * np.sin(TH), z], -1).reshape(-1, 3)])
base = disc(); i = np.arange(NA); j = (i + 1) % NA
quads = np.vstack([np.c_[1 + a * NA + i, 1 + (a + 1) * NA + i, 1 + (a + 1) * NA + j, 1 + a * NA + j] for a in range(NS - 1)])
me = bpy.data.meshes.new("LIQUID_surface")
me.from_pydata(base.tolist(), [], [(0, 1 + a, 1 + b) for a, b in zip(i, j)] + quads.tolist()); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
liq = A.link(bpy.data.objects.new("LIQUID_surface", me), C["LIQUID"]); liq.shape_key_add(name="Rest")
amps = []
for q, md in enumerate(MODES):
    kb = liq.shape_key_add(name=f"slosh_{q}_m{md[0]}"); kb.data.foreach_set("co", disc(md).astype(np.float32).ravel())
    kb.slider_min, kb.slider_max = -2, 2; k = md[1] / Rw; w = math.sqrt(9.81 * k * math.tanh(k * 0.15)) * SLOW
    expr = f"{md[3]}*exp(-0.05*{T})*sin({w:.4f}*{T}+{md[4]})"; amps.append(expr); drive(kb, "value", expr)
liqm, n, g = glass("MAT_liquid_surface", N_LIQ)
v = n.add("ShaderNodeTexCoord").outputs["Object"]
nz = n.add("ShaderNodeTexNoise", {"noise_dimensions": "4D"}, {"Vector": v, "Scale": 75, "Detail": 2, "Roughness": 0.4})
drive(nz.inputs["W"], "default_value", f"0.16*{T}")
n.set(g, "Normal", n.add("ShaderNodeBump", inputs={"Height": nz.outputs[0], "Distance": 0.35 * mm, "Strength": 0.6}).outputs[0])
me.materials.append(liqm); liq["a3d_ignore"] = "aberta"                      # interface planejada: o contorno é a parede de cristal

# =============================================================== cristal
def sphere(name, r, flip, col, seg=256, rings=128):
    import bmesh
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)
    if flip: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); m.polygons.foreach_set("use_smooth", [True] * len(m.polygons))
    return A.link(bpy.data.objects.new(name, m), col)
outer = sphere("CRYSTAL_outer", R_OUT, False, C["CRYSTAL"]); inner = sphere("CRYSTAL_inner", R_IN, True, C["CRYSTAL"])
gm, n, g = glass("MAT_crystal_outer", N_CRYSTAL, (0.995, 0.998, 1.0))
v = n.add("ShaderNodeTexCoord").outputs["Object"]                            # ondulação de sopro, quase imperceptível
n.set(g, "Normal", n.add("ShaderNodeBump", inputs={"Height": n.noise(v, 14, 1), "Distance": 0.10 * mm, "Strength": 0.5}).outputs[0])
# manuseio real: manchas de toque com cristas de digital + poeira fina; some de longe, aparece em close e contraluz
patch = n.ramp(n.noise(v, 21, 3, 0.55, 0.6), [(0.60, (0,) * 3), (0.72, (1,) * 3)])
ridge = n.add("ShaderNodeTexWave", {"wave_type": "RINGS"}, {"Vector": v, "Scale": 330, "Distortion": 5.0, "Detail": 2.0, "Detail Scale": 0.25}).outputs[1]
film = n.math("MULTIPLY", patch, n.math("MULTIPLY_ADD", ridge, 0.05, 0.02))
dust = n.math("MULTIPLY", n.math("LESS_THAN", n.voronoi(v, 520), 0.10), n.ramp(n.noise(v, 9, 2), [(0.45, (0,) * 3), (0.7, (1,) * 3)]))
n.set(g, "Roughness", n.math("ADD", film, n.math("MULTIPLY", dust, 0.35)))
outer.data.materials.append(gm)
im, n, g = glass("MAT_crystal_inner_wet_dry", N_CRYSTAL)
sep = n.add("ShaderNodeSeparateXYZ", inputs={"Vector": n.add("ShaderNodeTexCoord").outputs["Object"]})
th = n.math("ARCTAN2", sep.outputs[1], sep.outputs[0]); h = LEVEL + MEN_H
for md, expr in zip(MODES, amps):                                            # mesma linha d'água da malha do líquido
    val = n.add("ShaderNodeValue"); drive(val.outputs[0], "default_value", f"{AREF}*{np.sign(jv(md[0], md[1])):.0f}*{expr}")
    h = n.math("ADD", h, n.math("MULTIPLY", val.outputs[0], n.math("COSINE", n.math("MULTIPLY", n.math("SUBTRACT", th, md[2]), md[0]))))
wet = n.math("LESS_THAN", sep.outputs[2], h)
n.set(g, "IOR", n.math("ADD", N_CRYSTAL, n.math("MULTIPLY", wet, N_CRYSTAL / N_LIQ - N_CRYSTAL)))
inner.data.materials.append(im)

# =============================================================== bolhas e partículas em suspensão
rot = Matrix.Rotation(math.radians(YAW), 3, "Z")
allv = np.vstack([D[k + "_v"] for k in ("cortex_L", "cortex_R", "cerebellum", "brainstem")])[::6]
allv = allv @ np.array(rot).T + np.array([0, 0, BRAIN_Z]); kd = KDTree(len(allv))
for q, p in enumerate(allv): kd.insert(p, q)
kd.balance()
bub = sphere("BUBBLE_src", 1.0, True, C["LIQUID"], 32, 16); bm_, n, g = glass("MAT_bubble", N_LIQ); bub.data.materials.append(bm_)
spk = sphere("MOTE_src", 1.0, False, C["LIQUID"], 10, 6); sm, n, o = A.new_material("MAT_mote")
n.set(o, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": (0.9, 0.82, 0.72), "Roughness": 0.6}).outputs[0]); spk.data.materials.append(sm)
for src in (bub, spk): src.location = (0, 0, -5); src.hide_render = src.hide_viewport = True
def free(p, r): return p.length < R_IN - r - 1.5 * mm and p.z < LEVEL - 4 * mm - r and kd.find(p)[2] > r + 3.2 * mm
def drift(kind, src, count, rr, rise, sway):
    made = tries = 0
    while made < count and tries < count * 60:
        tries += 1; r = float(rr[0] * (rr[1] / rr[0]) ** (rng.random() ** 2.2))
        p = Vector(rng.uniform(-1, 1, 3)) * R_IN; sd = float(rng.random() * 100); keys = []
        vz = rise * (r / rr[1]) ** 0.8 * rng.uniform(0.7, 1.1)
        for q in range(7):
            t = q / 6; wv = mnoise.noise_vector(Vector((sd, t * 1.4, 0)))
            keys.append(p + Vector((wv.x * sway, wv.y * sway, wv.z * sway * 0.6 + vz * t * DUR)))
        if not all(free(k, r) for k in keys): continue
        ob = A.link(bpy.data.objects.new(f"{kind}_{made:03d}", src.data), C["LIQUID"]); ob.scale = (r,) * 3
        for q, k in enumerate(keys):
            ob.location = k; ob.keyframe_insert("location", frame=F0 + q / 6 * (F1 - F0))
        made += 1
    print(kind, made, "de", count)
drift("BUBBLE", bub, 90, (0.2 * mm, 1.25 * mm), 0.0045, 0.004)
drift("MOTE", spk, 260, (0.035 * mm, 0.11 * mm), 0.0, 0.006)
made = 0                                                                     # microbolhas aderidas à parede
while made < 46:
    u = Vector(rng.normal(size=3)).normalized(); r = float(rng.uniform(0.12, 0.5)) * mm; p = u * (R_IN - r * 1.02)
    if p.z > LEVEL - 5 * mm: continue
    ob = A.link(bpy.data.objects.new(f"BUBBLE_wall_{made:03d}", bub.data), C["LIQUID"]); ob.scale = (r,) * 3; ob.location = p; made += 1

# =============================================================== set: berço de metal, pedra, fundo
FLOOR = -0.139
def lathe(name, prof, mat, seg=256):
    p = np.array(prof); a = np.linspace(0, 2 * math.pi, seg, endpoint=False); k = len(p)
    vv = np.stack([np.outer(np.cos(a), p[:, 0]), np.outer(np.sin(a), p[:, 0]), np.tile(p[:, 1], (seg, 1))], -1).reshape(-1, 3)
    I, J = np.meshgrid(np.arange(seg), np.arange(k), indexing="ij"); I, J = I.ravel(), J.ravel(); I2, J2 = (I + 1) % seg, (J + 1) % k
    ob = A.mesh_object(name, vv, np.c_[I * k + J, I2 * k + J, I2 * k + J2, I * k + J2], C["SET"]); ob.data.materials.append(mat)
    b = ob.modifiers.new("Bevel", "BEVEL"); b.width, b.segments, b.limit_method = 0.7 * mm, 4, "ANGLE"; b.harden_normals = True; return ob
seat = lambda r: -math.sqrt((R_OUT + 0.15 * mm) ** 2 - r ** 2)
mat, n, out = A.new_material("MAT_bronze"); vec = n.add("ShaderNodeTexCoord").outputs["Object"]
sx = n.add("ShaderNodeSeparateXYZ", inputs={"Vector": vec}); rad = n.math("SQRT", n.math("ADD", n.math("POWER", sx.outputs[0], 2), n.math("POWER", sx.outputs[1], 2)))
cv = n.add("ShaderNodeCombineXYZ", inputs={0: n.math("MULTIPLY", rad, 9000), 1: n.math("MULTIPLY", sx.outputs[2], 9000), 2: n.math("MULTIPLY", n.math("ARCTAN2", sx.outputs[1], sx.outputs[0]), 3)}).outputs[0]
b = n.add("ShaderNodeBsdfMetallic", {"fresnel_type": "F82"}, {"Base Color": (0.30, 0.215, 0.15), "Edge Tint": (0.6, 0.5, 0.42), "Roughness": 0.24, "Anisotropy": 0.45,
          "Normal": n.add("ShaderNodeBump", inputs={"Height": n.noise(cv, 1, 2), "Distance": 0.02 * mm, "Strength": 0.5}).outputs[0],
          "Tangent": n.add("ShaderNodeTangent", {"direction_type": "RADIAL", "axis": "Z"}).outputs[0]}); n.set(out, "Surface", b.outputs[0])
rs = np.linspace(0.058, 0.0665, 9)
lathe("SET_cradle", [(0.058, FLOOR), (0.0755, FLOOR), (0.0755, FLOOR + 0.005), (0.071, FLOOR + 0.0085), (0.0685, seat(0.0665) - 0.0012)] + [(r, seat(r)) for r in rs[::-1]], mat)
mat, n, out = A.new_material("MAT_black_stone"); vec = n.add("ShaderNodeTexCoord").outputs["Object"]
vein = n.ramp(n.noise(vec, 7, 9, 0.62, 1.6), [(0.485, (0,) * 3), (0.5, (1,) * 3), (0.515, (0,) * 3)])
col = n.mix(n.math("MULTIPLY", vein, 0.10), n.ramp(n.noise(vec, 60, 6), [(0.3, (0.006,) * 3), (0.7, (0.016, 0.015, 0.0145))]), (0.12, 0.10, 0.085))
rough = n.add("ShaderNodeMapRange", inputs={"Value": n.noise(vec, 30, 8, 0.65), "From Min": 0.3, "From Max": 0.7, "To Min": 0.13, "To Max": 0.27}).outputs[0]
fleck = n.math("MULTIPLY", n.math("LESS_THAN", n.voronoi(vec, 900), 0.13), n.ramp(n.noise(vec, 24, 3), [(0.42, (0,) * 3), (0.7, (0.8,) * 3)]))
col = n.mix(fleck, col, (0.16, 0.15, 0.14))
scr = n.add("ShaderNodeMapping", inputs={"Vector": vec, "Scale": (1, 0.03, 1), "Rotation": (0, 0, 0.6)}).outputs[0]
rough = n.math("ADD", rough, n.math("MULTIPLY", n.ramp(n.noise(scr, 1900, 2), [(0.66, (0,) * 3), (0.72, (1,) * 3)]), 0.22))
b = n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": col, "Roughness": rough, "IOR": 1.55}); n.set(out, "Surface", b.outputs[0])
TOP, PR = FLOOR, 0.158                                                       # pedestal de museu: sem linha de horizonte
lathe("SET_plinth", [(0.0005, TOP - 0.30), (PR, TOP - 0.30), (PR, TOP), (0.0005, TOP)], mat); bpy.data.objects["SET_plinth"].modifiers[0].width = 2.2 * mm
# fundo: domo de estúdio completo (sustenta qualquer ângulo), com halo frio atrás da esfera e outro fraco no lado oposto
mat, n, out = A.new_material("MAT_backdrop"); vec = n.add("ShaderNodeVectorMath", {"operation": "NORMALIZE"}, {0: n.add("ShaderNodeTexCoord").outputs["Object"]}).outputs[0]
def halo(direction, stops):
    dv = Vector(direction).normalized(); dt = n.add("ShaderNodeVectorMath", {"operation": "DOT_PRODUCT"}, {0: vec, 1: tuple(dv)}).outputs[1]
    return n.ramp(n.math("DIVIDE", n.math("ARCCOSINE", dt), math.pi), stops)
main = halo((0.08, 1, 0.10), [(0.0, (0.055, 0.085, 0.105)), (0.10, (0.018, 0.028, 0.036)), (0.34, (0.0022, 0.003, 0.004))])
back = halo((-0.1, -1, 0.08), [(0.0, (0.030, 0.036, 0.042)), (0.12, (0.010, 0.013, 0.016)), (0.42, (0.0012, 0.0016, 0.002))])
side = halo((-1, 0.1, 0.05), [(0.0, (0.016, 0.022, 0.027)), (0.30, (0.001, 0.0014, 0.0018))])
col = n.mix(1.0, n.mix(1.0, main, back, "ADD"), side, "ADD")
n.set(out, "Surface", n.add("ShaderNodeEmission", inputs={"Color": col, "Strength": 1.0}).outputs[0])
dome = sphere("SET_backdrop", 2.6, True, C["SET"], 96, 48); dome.data.materials.append(mat); dome["a3d_ignore"] = "normais"

# =============================================================== luz
A.make_world((0.004, 0.005, 0.006), (0.001,) * 3, 1.0)
def L(name, az, el, dist, size, w, k, tgt=(0, 0, 0), **kw): return A.area_light("LGT_" + name, A.polar((0, 0, 0), dist, az, el), tgt, size, w, k, C["LIGHTS"], **kw)
# Em esfera espelhada, a luz aparece na bissetriz câmera-luz: key a -112 graus e contraluz atrás empurram os reflexos para a borda.
L("key_softbox", -112, 34, 0.60, (0.34, 0.40), 17.0, 5000, softness=0.8)
L("back_top", 168, 60, 0.70, (0.50, 0.50), 14.0, 5900, softness=0.8)
L("strip_left", -140, 8, 0.62, (0.09, 0.66), 4.5, 6800, softness=0.7)
L("strip_right", 122, 14, 0.62, (0.09, 0.66), 6.0, 7400, softness=0.7)
L("fill_side", 94, 40, 0.8, (0.6, 0.6), 8.0, 4600, softness=1.0)

# =============================================================== câmera
import json
shot = json.load(open(f"{ROOT}/config/shot.json"))
rig = A.CameraRig((0, 0, 0), R_OUT, lens=shot["lens"], fstop=shot["fstop"])
for k in shot["keys"]:
    k = dict(k); f = round(F0 + k.pop("t") * (F1 - F0)); rig.key(f, **k)
rig.ease(*shot["ease"])
rig.data.dof.aperture_blades = 9
A.apply_render_preset(sc, "glass_still"); sc.frame_set(F0)
for ob in bpy.data.objects:                                                   # só a câmera anda o bastante para borrar
    if ob.type in ("MESH", "CURVE"): ob.cycles.use_motion_blur = False
for k, v in dict(titulo="THE LIVING BRAIN", anatomia="OpenNeuro ds002785 (AOMIC-PIOP1), CC0, 10.18112/openneuro.ds002785.v2.0.0").items(): sc[k] = v
print("salvo:", A.save_blend(f"{ROOT}/living_brain.blend"))
