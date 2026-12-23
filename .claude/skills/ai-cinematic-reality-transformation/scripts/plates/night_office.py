"""Cenario 3D: escritorio de cobertura, noite, cidade ficticia. Cycles em CPU.
Uso: python night_office.py saida.png [largura altura amostras]"""
import math
import random
import sys

import bpy

out = sys.argv[1]
W, H, SPP = (int(v) for v in (sys.argv[2:5] or (1920, 1080, 64)))
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def mat(name, color, rough=0.5, metal=0.0, emit=0.0, transmission=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Transmission Weight"].default_value = transmission
    if emit:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = emit
    return m


def box(x, y, z, sx, sy, sz, m):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, z))
    o = bpy.context.object
    o.scale = (sx, sy, sz)
    o.data.materials.append(m)
    return o


def area(x, y, z, size, power, color, rot=(0, 0, 0)):
    d = bpy.data.lights.new("a", "AREA")
    d.size, d.energy, d.color = size, power, color
    o = bpy.data.objects.new("a", d)
    o.location, o.rotation_euler = (x, y, z), rot
    sc.collection.objects.link(o)


# interior: camera olha para +Y; janela em y=7
floor = mat("floor", (0.018, 0.016, 0.015), 0.16)
wall = mat("wall", (0.055, 0.042, 0.034), 0.6)
wood = mat("wood", (0.10, 0.042, 0.018), 0.35)
metal = mat("metal", (0.03, 0.03, 0.035), 0.3, 1)
brass = mat("brass", (0.75, 0.45, 0.16), 0.25, 1)
leather = mat("leather", (0.02, 0.016, 0.014), 0.42)
warm = mat("warm", (1.0, 0.56, 0.24), emit=14)
box(0, 3, -0.05, 14, 9, 0.1, floor)
box(0, 3, 3.25, 14, 9, 0.1, wall)
box(4.6, 3, 1.6, 0.1, 9, 3.3, wood)
for i in range(7):                                   # ripado na parede direita
    box(4.5, 0.6 + i * 1.0, 1.6, 0.06, 0.05, 3.2, brass)
for x in (-5.4, -3.2, -1.0, 1.2, 3.4):               # montantes da janela
    box(x, 7, 1.6, 0.07, 0.12, 3.3, metal)
box(0, 7, 0.06, 14, 0.14, 0.12, metal)
box(0, 6.6, 3.17, 9, 0.05, 0.03, warm)               # sanca de luz

for z in (0.7, 1.35, 2.0, 2.65):                     # estante a direita
    box(3.9, 5.2, z, 1.1, 0.38, 0.04, wood)
    box(3.9, 5.36, z - 0.05, 1.0, 0.02, 0.02, warm)
    for _ in range(9):
        h = random.uniform(0.16, 0.34)
        c = random.choice([(.12, .03, .02), (.03, .05, .09), (.18, .13, .07), (.04, .04, .04)])
        box(random.uniform(3.45, 4.35), 5.16, z + h / 2 + 0.02, 0.05, 0.2, h, mat("bk", c, 0.6))

box(-1.7, 5.0, 0.74, 2.4, 0.95, 0.06, wood)          # mesa
box(-2.7, 5.0, 0.36, 0.08, 0.8, 0.72, metal)
box(-0.7, 5.0, 0.36, 0.08, 0.8, 0.72, metal)
box(-1.6, 5.75, 0.95, 0.62, 0.12, 0.85, leather)     # poltrona
box(-2.45, 5.0, 0.95, 0.03, 0.03, 0.4, brass)        # luminaria
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.12, location=(-2.45, 5.0, 1.22))
bpy.context.object.data.materials.append(warm)
for x in (1.5, 2.1, 2.7):                            # pendentes
    box(x, 5.6, 2.85, 0.01, 0.01, 0.7, metal)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.09, location=(x, 5.6, 2.45))
    bpy.context.object.data.materials.append(warm)

# cidade ficticia: torres com janelas emissivas por ruido em grade
lit = []
for i, (c, s) in enumerate([((1, .55, .22), 1.5), ((1, .74, .45), 1.2), ((.45, .68, 1), 1.0)]):
    m = mat(f"tower{i}", (0.012, 0.016, 0.026), 0.4)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    mul = nt.nodes.new("ShaderNodeVectorMath"); mul.operation = "MULTIPLY"
    mul.inputs[1].default_value = (0.6, 0.6, 0.36)
    flo = nt.nodes.new("ShaderNodeVectorMath"); flo.operation = "FLOOR"
    noise = nt.nodes.new("ShaderNodeTexWhiteNoise")
    gt = nt.nodes.new("ShaderNodeMath"); gt.operation = "GREATER_THAN"
    gt.inputs[1].default_value = 0.9
    st = nt.nodes.new("ShaderNodeMath"); st.operation = "MULTIPLY"
    st.inputs[1].default_value = s
    nt.links.new(geo.outputs["Position"], mul.inputs[0])
    nt.links.new(mul.outputs[0], flo.inputs[0])
    nt.links.new(flo.outputs[0], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Value"], gt.inputs[0])
    nt.links.new(gt.outputs[0], st.inputs[0])
    nt.links.new(st.outputs[0], bsdf.inputs["Emission Strength"])
    bsdf.inputs["Emission Color"].default_value = (*c, 1)
    lit.append(m)
for _ in range(230):
    y = random.uniform(190, 700)
    x = random.uniform(-0.75, 0.75) * y
    h = random.uniform(50, 135) * (0.7 + y / 1100)
    box(x, y, h / 2 - 80, random.uniform(16, 34), random.uniform(16, 34), h, random.choice(lit))

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = next(n for n in w.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.022, 0.04, 0.095, 1)
bg.inputs[1].default_value = 0.9
area(-1.5, 3.5, 3.1, 1.6, 38, (1, .68, .42))
area(3.2, 4.0, 3.1, 1.2, 34, (1, .62, .34))
area(-4.8, 4.5, 2.0, 2.0, 24, (.4, .6, 1), (0, math.radians(-90), 0))

cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -0.6, 1.42); cam.rotation_euler = (math.radians(89), 0, 0)
cd.lens = 32; cd.clip_end = 2000
cd.dof.use_dof = True; cd.dof.focus_distance = 1.5; cd.dof.aperture_fstop = 1.8

sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"; sc.cycles.samples = SPP
sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 6; sc.cycles.sample_clamp_indirect = 4
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = "AgX"; sc.view_settings.exposure = 0.35
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_depth = "16"
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
