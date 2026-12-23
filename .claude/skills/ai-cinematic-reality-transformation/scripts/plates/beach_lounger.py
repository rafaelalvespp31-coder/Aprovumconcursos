"""Cenario 3D: praia tropical ficticia, espreguicadeira a sombra atras da pessoa. Vertical, Cycles em CPU.
Uso: python beach_lounger.py saida.png [largura altura amostras]"""
import math
import random
import sys

import bpy

out = sys.argv[1]
W, H, SPP = (int(v) for v in (sys.argv[2:5] or (1080, 1920, 48)))
random.seed(4)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene


def mat(name, color, rough=.6, bump=None, metal=0.0):
    """bump = (escala, forca, distancia)"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if bump:
        co = nt.nodes.new("ShaderNodeTexCoord")
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = bump[0]
        n.inputs["Detail"].default_value = 6
        u = nt.nodes.new("ShaderNodeBump")
        u.inputs["Strength"].default_value, u.inputs["Distance"].default_value = bump[1], bump[2]
        nt.links.new(co.outputs["Object"], n.inputs["Vector"])
        nt.links.new(n.outputs["Fac"] if "Fac" in n.outputs else n.outputs[0], u.inputs["Height"])
        nt.links.new(u.outputs[0], b.inputs["Normal"])
    return m


def plane(x, y, z, sx, sy, m):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(x, y, z))
    o = bpy.context.object
    o.scale = (sx, sy, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.data.materials.append(m)
    return o


def rounded(loc, dim, m, bevel, parent=None, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.scale = dim
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new("b", "BEVEL")
    b.width, b.segments = bevel, 8
    for p in o.data.polygons:
        p.use_smooth = True
    o.data.materials.append(m)
    o.parent, o.location, o.rotation_euler = parent, loc, rot
    return o


# camera: celular na mao, horizonte a 30% do topo
cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd)
sc.collection.objects.link(cam); sc.camera = cam
cd.sensor_fit = "VERTICAL"; cd.sensor_height = 36; cd.lens = 31; cd.clip_end = 5000
half = 18 / 31                                         # meia altura do quadro a 1 m
pitch = math.atan(.4 * half)
cam.location = (0, 0, 1.25); cam.rotation_euler = (math.pi / 2 - pitch, 0, 0)
cd.dof.use_dof = True; cd.dof.focus_distance = .75; cd.dof.aperture_fstop = 5.6

plane(0, 5, 0, 400, 40, mat("sand", (.62, .48, .32), .95, (3, .55, .12)))
plane(0, 16.2, .012, 400, 1.2, mat("wet", (.30, .23, .16), .18, (2, .2, .03)))
plane(0, 17.3, .035, 400, .7, mat("foam", (.85, .88, .88), .7, (5, 1, .1)))
plane(0, 26, .03, 600, 17, mat("shallow", (.05, .42, .42), .12, (1.6, .5, .12)))
plane(0, 2034, .02, 6000, 4000, mat("deep", (.012, .17, .24), .14, (.6, .6, .3)))

# espreguicadeira, em coordenadas da camera (x direita, y cima, -z frente)
d = 1.15
hh, hw = half * d, half * d * W / H
fabric = mat("fabric", (.74, .56, .36), .9, (55, .35, .006))
wood = mat("teak", (.26, .12, .05), .5, (9, .3, .01))
tilt = (math.radians(-14), 0, math.radians(-3))
for i in range(4):                                     # gomos da almofada
    rounded((.0, hh * (.0 - i * .46), -d - .02 + i * .05), (hw * 1.85, hh * .47, .13), fabric, .055, cam, tilt)
for x in (-1.0, 1.0):
    rounded((hw * x, -hh * .5, -d - .06), (.045, hh * 1.7, .06), wood, .012, cam, tilt)
rounded((0, hh * .27, -d - .09), (hw * 2.1, .05, .05), wood, .012, cam, tilt)

# sombra (guarda-sol fora de quadro) para a luz combinar com a gravacao em ambiente interno
sh = plane(0, .9, 3.4, 4.5, 3.2, mat("shade", (.8, .75, .65)))
sh.visible_camera = False

leaf = mat("leaf", (.05, .17, .035), .45)


def frond(base, yaw, length, droop):
    v, f = [], []
    for k in range(46):
        t = k / 45
        cx, cz = length * t, -droop * t * t * length
        ln = .62 * math.sin(math.pi * min(1, .12 + t * .92)) * length / 2.2 + .03
        for s in (-1, 1):
            i = len(v)
            a = .55 + random.uniform(-.08, .08)
            v += [(cx, 0, cz), (cx + .035, 0, cz), (cx + ln * a, s * ln * .85, cz - ln * .45)]
            f.append((i, i + 1, i + 2))
    me = bpy.data.meshes.new("f"); me.from_pydata(v, [], f); me.materials.append(leaf)
    o = bpy.data.objects.new("f", me); o.location = base; o.rotation_euler = (0, 0, yaw)
    sc.collection.objects.link(o)


for yaw, ln, dr in ((2.9, 2.6, .32), (3.35, 2.4, .5), (3.8, 2.3, .42), (2.4, 2.2, .25)):
    frond((1.75, 4.6, 2.95), yaw, ln, dr)
bpy.ops.mesh.primitive_cylinder_add(radius=.11, depth=8, location=(1.95, 4.7, -1.1), rotation=(0, .07, 0))
bpy.context.object.data.materials.append(mat("trunk", (.22, .16, .11), .9, (8, .8, .05)))

w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
nt = w.node_tree
bg = next(n for n in nt.nodes if n.type == "BACKGROUND")
tc, sep, ramp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(tc.outputs["Generated"], sep.inputs[0]); nt.links.new(sep.outputs["Z"], ramp.inputs[0])
e = ramp.color_ramp.elements
e[0].position, e[0].color = 0, (.62, .80, .90, 1)
e[1].position, e[1].color = .6, (.07, .24, .62, 1)
m = ramp.color_ramp.elements.new(.16); m.color = (.22, .50, .84, 1)
nt.links.new(ramp.outputs[0], bg.inputs[0]); bg.inputs[1].default_value = 1.0
sd = bpy.data.lights.new("sun", "SUN"); sd.energy, sd.angle, sd.color = 4.2, .02, (1, .9, .74)
so = bpy.data.objects.new("sun", sd); so.rotation_euler = (math.radians(-38), math.radians(28), 0)
sc.collection.objects.link(so)

sc.render.engine = "CYCLES"
sc.cycles.device = "CPU"; sc.cycles.samples = SPP
sc.cycles.use_denoising = True; sc.cycles.denoiser = "OPENIMAGEDENOISE"
sc.cycles.max_bounces = 5; sc.cycles.sample_clamp_indirect = 4
sc.render.resolution_x, sc.render.resolution_y = W, H
sc.view_settings.view_transform = "AgX"; sc.view_settings.look = "AgX - Medium High Contrast"; sc.view_settings.exposure = .35
sc.render.image_settings.file_format = "PNG"; sc.render.image_settings.color_depth = "16"
sc.render.filepath = out
bpy.ops.render.render(write_still=True)
