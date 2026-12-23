"""Render do experimento 04 (Cycles). Quadros 1-76: respingo se reunindo (malhas em ordem inversa); 77-120: a tampa assenta."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import bpy, numpy as np, math; from mathutils import Vector; from blender_scene import *
END = 120; a = args(END); s = reset(end=END, samples=20); s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 10; S = 4.
amber = material('perfume', (1, .80, .52), .0, transmission=1, ior=1.36); nt = amber.node_tree; va = nt.nodes.new('ShaderNodeVolumeAbsorption'); va.inputs['Color'].default_value = (.95, .42, .08, 1); va.inputs['Density'].default_value = 1.5
nt.links.new(va.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs['Volume'])
me = bpy.data.meshes.new('liq'); liq = bpy.data.objects.new('liq', me); bpy.context.collection.objects.link(liq); liq.scale = (S,)*3; liq.location = (-S/2, -S/2, -.0345*S)
def before(f):
    d = np.load(os.path.join(work('04'), f'm{max(0, 76-f):03d}.npz')); v, t = d['v'], d['f']; me.clear_geometry()
    me.vertices.add(len(v)); me.vertices.foreach_set('co', v.ravel()); me.loops.add(t.size); me.loops.foreach_set('vertex_index', t.ravel()); me.polygons.add(len(t))
    me.polygons.foreach_set('loop_start', np.arange(0, t.size, 3)); me.polygons.foreach_set('use_smooth', np.ones(len(t), bool)); me.update(calc_edges=True)
    if not me.materials: me.materials.append(amber)
stone = material('pedra', (.035, .026, .022), .16, coat=.3); bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(stone)
# tampa: bloco preto com colar de latão (forma genérica, sem marca)
blk = material('tampa', (.01, .01, .011), .18, coat=.6); brass = material('latao', (.86, .58, .26), .22, 1.)
z0 = (.038-.0345)*S; neck = z0+.372*S
bpy.ops.mesh.primitive_cylinder_add(radius=.042*S, depth=.05*S, vertices=96, location=(0, 0, 0)); col = bpy.context.object; bpy.ops.object.shade_auto_smooth(); col.data.materials.append(brass)
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, .085*S)); cap = bpy.context.object; cap.scale = (.115*S, .1*S, .12*S); bpy.ops.object.transform_apply(location=False, scale=True); cap.data.materials.append(blk); b = cap.modifiers.new('b', 'BEVEL'); b.width = .025; b.segments = 5; cap.parent = col
for f in range(1, END+1):
    u = smooth((f-70)/34); col.location = (0, 0, lerp(neck+2.2, neck, u)); col.rotation_euler = (0, 0, (1-u)*math.pi/2); col.keyframe_insert('location', frame=f); col.keyframe_insert('rotation_euler', frame=f)
world((0, 0, 0), 1); T = (0, 0, 1.1)
# contraluz grande e quente dá o contorno do líquido; duas tiras laterais desenham as arestas
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 5.2, 1.5), rotation=(math.pi/2, 0, 0)); bk = bpy.context.object; bk.scale = (3.4, 3.2, 1); g = material('fundo', (1, .42, .14), rough=1., emission=1.); bk.data.materials.append(g)
n = g.node_tree; pb = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); pb.inputs['Base Color'].default_value = (0, 0, 0, 1); pb.inputs['Specular IOR Level'].default_value = 0; tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (-1, -1, 0); mp.inputs['Scale'].default_value = (2, 2, 0); gr = n.nodes.new('ShaderNodeTexGradient'); gr.gradient_type = 'SPHERICAL'; mu = n.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 3.2
n.links.new(tc.outputs['Generated'], mp.inputs[0]); n.links.new(mp.outputs[0], gr.inputs[0]); n.links.new(gr.outputs['Fac'] if 'Fac' in gr.outputs else gr.outputs[1], mu.inputs[0]); n.links.new(mu.outputs[0], pb.inputs['Emission Strength'])
softbox((-3.6, .6, 2.2), T, .7, 260, (1, .9, .78), 4); softbox((3.4, -1.4, 2.6), T, .4, 130, (.75, .85, 1), 4); softbox((0, -1.5, 5.5), T, 1.6, 90)
cam = camera(58, 4)
def pose(f):
    u = smooth((f-1)/104); ang = math.radians(lerp(-128, -84, u)); d = lerp(6.4, 8.0, u); t = Vector((0, 0, lerp(.55, 1.02, u))); return t+Vector((math.cos(ang)*d, math.sin(ang)*d, lerp(.25, .32, u))), t, 58, 0
key_camera(cam, pose, range(1, END+1), focus=lambda f: (0, -.2, .8)); go('04', a, before)
