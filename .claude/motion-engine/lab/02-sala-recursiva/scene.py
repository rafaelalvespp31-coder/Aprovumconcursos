"""Câmera impossível: a porta da sala dá para a mesma sala, menor e com a gravidade girada 90°.
A trajetória é M^s (s de 0 a 1), M = similaridade sala->sala da porta; logo o último quadro emenda no primeiro."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import bpy, math, numpy as np; from mathutils import Vector, Matrix, Quaternion; from blender_scene import *
END = 96; a = args(END); s = reset(end=END, samples=16, look='AgX - Medium High Contrast'); s.cycles.max_bounces = 4; s.view_settings.exposure = .9; K = .4; R = 2.; DEP = 6.2; DR = Vector((.55, -.35, -DEP))   # sala 4x4, porta 1,6x1,6
wall = material('parede', (.06, .15, .16), .8); flo = material('piso', (.30, .15, .065), .35); cei = material('teto', (.34, .36, .36), .9); brass = material('latao', (.8, .5, .2), .3, 1); lamp = material('lampada', (1, .55, .2), emission=95); moon = material('janela', (.42, .62, 1), emission=15); cream = material('creme', (.75, .70, .6), .6); dark = material('escuro', (.03, .022, .018), .4); rug = material('tapete', (.38, .035, .03), .95)
books = [material(f'l{i}', c, .6) for i, c in enumerate([(.45, .03, .03), (.65, .55, .38), (.03, .10, .16), (.02, .02, .025), (.55, .28, .07)])]; col = bpy.data.collections.new('sala'); objs = []
def box(c, d, m, rot=(0, 0, 0)):
    """caixa em eixos da sala: x lado, y altura, z profundidade (negativo = adiante)"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); o = bpy.context.object; o.scale = d; o.data.materials.append(m); bpy.context.collection.objects.unlink(o); col.objects.link(o); return o
t = .1; zc = -DEP/2; o = DR; h = .8
box((-R-t/2, 0, zc), (t, 4.2, DEP), wall); box((R+t/2, 0, zc), (t, 4.2, DEP), wall); box((0, -R-t/2, zc), (4, t, DEP), flo); box((0, R+t/2, zc), (4, t, DEP), cei)
zz = -DEP-t*.2; T = t*.4                                                      # parede do fundo com vão da porta, alinhado à sala seguinte
box(((-R+o.x-h)/2, 0, zz), (o.x-h+R, 4, T), wall); box(((R+o.x+h)/2, 0, zz), (R-o.x-h, 4, T), wall); box((o.x, (R+o.y+h)/2, zz), (1.6, R-o.y-h, T), wall); box((o.x, (-R+o.y-h)/2, zz), (1.6, o.y-h+R, T), wall)
for x, y, w, g in ((o.x-h-.03, o.y, .06, 1.72), (o.x+h+.03, o.y, .06, 1.72), (o.x, o.y+h+.03, 1.6, .06), (o.x, o.y-h-.03, 1.6, .06)): box((x, y, zz+.05), (w, g, .1), brass)
box((-.2, -R+.012, -2.9), (2.2, .02, 3), rug)
for y in (-1.95, -1.3, -.65, 0, .65, 1.3): box((-R+.17, y, -3.1), (.34, .045, 2.6), dark)     # estante
for z in (-1.8, -4.4): box((-R+.17, -.32, z), (.34, 3.3, .05), dark)
r = np.random.default_rng(8)
for y in (-1.95, -1.3, -.65, 0, .65):
    z = -1.86
    while z > -4.3:
        w = r.uniform(.05, .12); H = r.uniform(.36, .54); z -= w
        if r.random() < .88: box((-R+.17, y+.03+H/2, z+w/2), (r.uniform(.2, .28), H, w*.92), books[r.integers(5)])
box((1.45, -1.12, -3.2), (.95, .06, 1.7), dark)                                          # mesa, com folha, livro e luminária
for z in (-2.42, -3.98):
    for x in (1.04, 1.86): box((x, -1.57, z), (.06, .86, .06), dark)
box((1.3, -1.08, -3.05), (.42, .012, .3), cream, (0, .15, 0)); box((1.55, -1.03, -3.6), (.34, .11, .46), books[0]); box((1.55, -.93, -3.62), (.3, .08, .4), books[1])
box((1.66, -.86, -2.62), (.035, .46, .035), brass); box((1.66, -1.075, -2.62), (.2, .03, .2), brass)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.125, location=(1.6, -.56, -2.62), segments=32, ring_count=16); L_ = bpy.context.object; bpy.ops.object.shade_smooth(); L_.data.materials.append(lamp); bpy.context.collection.objects.unlink(L_); col.objects.link(L_)
box((R-.015, .62, -3.3), (.03, 1.3, 1.5), moon)
for d in ((0, 1.4, .07), (0, .06, 1.6)): box((R-.04, .62, -3.3), (.05, d[1], d[2]), dark)
box((.72, -1.45, -3.1), (.5, .06, .5), books[4]); box((.5, -1.1, -3.1), (.05, .7, .5), books[4])
for x in (.52, .92):
    for z in (-2.9, -3.3): box((x, -1.73, z), (.045, .5, .045), dark)
bpy.ops.mesh.primitive_torus_add(location=(.55, 1.15, -DEP+.06), major_radius=.3, minor_radius=.03); q = bpy.context.object; q.data.materials.append(brass); bpy.context.collection.objects.unlink(q); col.objects.link(q)
bpy.ops.mesh.primitive_cylinder_add(location=(.55, 1.15, -DEP+.035), radius=.29, depth=.03, vertices=64); q = bpy.context.object; q.data.materials.append(cream); bpy.context.collection.objects.unlink(q); col.objects.link(q)
box((.55, 1.24, -DEP+.06), (.022, .2, .012), dark); box((.62, 1.15, -DEP+.06), (.15, .022, .012), dark)
Qr = Quaternion((0, 0, 1), math.pi/2)
def Mpow(p):
    k = K**p; q = Quaternion((0, 0, 1), math.pi/2*p); fx = fixed; return Matrix.Translation(fx) @ q.to_matrix().to_4x4() @ Matrix.Diagonal((k, k, k, 1)) @ Matrix.Translation(-fx)
A = K*np.array(Qr.to_matrix()); fixed = Vector(np.linalg.solve(np.eye(3)-A, np.array(DR)))      # M x = K R x + DR
for i in range(-1, 5):
    e = bpy.data.objects.new(f'n{i}', None); e.instance_type = 'COLLECTION'; e.instance_collection = col; bpy.context.collection.objects.link(e); e.matrix_world = Mpow(i)
world((.01, .012, .02), 1); cam = camera(18); cam.data.clip_start = .0005; C0 = Vector((-.35, .30, -.35)); F_ = (fixed-C0).normalized(); X_ = F_.cross(Vector((0, 1, 0))).normalized(); Y_ = X_.cross(F_); view = Matrix((X_, Y_, -F_)).transposed().to_quaternion()
hw = None; prev = None
for f in range(1, END+2):
    p = (f-1)/END; m = Mpow(p); loc = m @ C0; q = Quaternion((0, 0, 1), math.pi/2*p) @ view
    if prev and prev.dot(q) < 0: q.negate()
    prev = q.copy(); cam.rotation_mode = 'QUATERNION'; cam.location = loc; cam.rotation_quaternion = q; cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_quaternion', frame=f)
    if hw is None and loc.z < -DEP: hw = (f, loc.x-DR.x, loc.y-DR.y); print('atravessa a porta no quadro %d a (%.2f, %.2f) do centro (vão ±0,80)' % hw)
go('02', a)
