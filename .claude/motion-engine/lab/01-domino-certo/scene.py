"""Dominós (corpo rígido, Bullet): a queda expõe a face vermelha e desenha um ✓ visto de cima."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import json, math, bpy, numpy as np; from mathutils import Vector; from blender_scene import *
END = 132; a = args(END); s = reset(end=END, samples=16, blur=.5, look='AgX - High Contrast')
W, T, H, GAP = .70, .07, .86, .27
# caminho do ✓ com o canto arredondado, amostrado por comprimento de arco
P = np.array([(-3.3, .9), (-1.0, -1.7), (3.9, 3.6)]); d1 = (P[1]-P[0])/np.linalg.norm(P[1]-P[0]); d2 = (P[2]-P[1])/np.linalg.norm(P[2]-P[1]); R = 1.45
q = np.linspace(0, 1, 40)[:, None]; A, B = P[1]-d1*R, P[1]+d2*R; arc = (1-q)**2*A+2*(1-q)*q*P[1]+q*q*B
path = np.vstack([np.linspace(P[0], A, 200)[:-1], arc, np.linspace(B, P[2], 400)[1:]]); L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))]
u = np.arange(0, L[-1], GAP); pts = np.c_[np.interp(u, L, path[:, 0]), np.interp(u, L, path[:, 1])]; tan = np.gradient(pts, axis=0)
ink = material('tinta', (.012, .012, .014), .28, coat=.4); red = material('certo', (.78, .012, .006), .38, coat=.3); paper = material('papel', (.80, .79, .77), .75)
bpy.ops.mesh.primitive_plane_add(size=80); floor = bpy.context.object; floor.data.materials.append(paper)
D = []
for (x, y), (tx, ty) in zip(pts, tan):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, H/2)); o = bpy.context.object; o.scale = (T, W, H); bpy.ops.object.transform_apply(location=False, scale=True)
    o.rotation_euler = (0, 0, math.atan2(ty, tx)); o.data.materials.append(ink); o.data.materials.append(red)
    for p in o.data.polygons:
        if p.normal.x < -.9: p.material_index = 1            # face de trás: só aparece depois da queda
    b = o.modifiers.new('b', 'BEVEL'); b.width = .018; b.segments = 2; b.material = 0; D.append(o)
bpy.ops.mesh.primitive_uv_sphere_add(radius=.2, segments=48, ring_count=24); ball = bpy.context.object; bpy.ops.object.shade_smooth(); ball.data.materials.append(red)
n0 = Vector((*tan[0], 0)).normalized(); hit = Vector((*pts[0], .68)) - n0*(.2+T/2)
def ballpos(f): return hit + n0*(-2.4*(1-min(1, (f-1)/27)) if f <= 28 else .16*math.sin(min(1, (f-28)/10)*math.pi/2) - 7*smooth((f-38)/44))
for f in range(1, END+1): ball.location = ballpos(f) + Vector((0, 0, 1.2*smooth((f-38)/26))); ball.keyframe_insert('location', frame=f)
bpy.ops.rigidbody.world_add(); rw = s.rigidbody_world; rw.substeps_per_frame = 40; rw.solver_iterations = 60; rw.point_cache.frame_end = END
def rb(o, kind, **k):
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.rigidbody.object_add(); r = o.rigid_body; r.type = kind
    for x, y in k.items(): setattr(r, x, y)
rb(floor, 'PASSIVE', friction=.9, collision_shape='BOX'); rb(ball, 'PASSIVE', kinematic=True, collision_shape='SPHERE')
for o in D: rb(o, 'ACTIVE', mass=1, friction=.35, restitution=.02, collision_shape='BOX', use_margin=True, collision_margin=.002)
M = []
for f in range(1, END+1): s.frame_set(f); dg = bpy.context.evaluated_depsgraph_get(); M.append([np.array(o.evaluated_get(dg).matrix_world) for o in D])
M = np.array(M); up = M[:, :, 2, 2]
fell = [int(np.argmax(up[:, i] < .85))+1 if (up[:, i] < .85).any() else None for i in range(len(D))]
print('dominós', len(D), 'não caíram', fell.count(None), 'último em', fell[-1]); json.dump(fell, open(os.path.join(work('01'), 'fell.json'), 'w'))
# assa o resultado da simulação em chaves (permite desfoque de movimento e render fora de ordem)
from mathutils import Matrix
bpy.ops.rigidbody.world_remove()
for i, o in enumerate(D):
    o.rotation_mode = 'QUATERNION'; pq = None
    for k in range(END):
        m = Matrix(M[k, i]); o.location = m.translation; q_ = m.to_quaternion()
        if pq and pq.dot(q_) < 0: q_.negate()
        pq = q_; o.rotation_quaternion = q_; o.keyframe_insert('location', frame=k+1); o.keyframe_insert('rotation_quaternion', frame=k+1)
world((.9, .92, 1), .35); softbox((-7, 7, 9), (0, 0, 0), 5, 1500, (1, .96, .9)); softbox((9, -4, 5), (0, 0, 0), 3, 260, (.8, .88, 1))
c = np.r_[pts.mean(0) + [.25, .15], 0]; cam = camera(40, 5.6)
def pose(f):
    u = smooth((f-34)/78)                                   # a grua só parte quando a cadeia começa
    ang = lerp(math.radians(-38), math.radians(-90), u); el = lerp(math.radians(7), math.radians(89.5), u); d = lerp(7.4, 16.2, u)
    t = Vector(lerp((pts[0][0]+1.5, pts[0][1]-.5, .42), (c[0], c[1], 0), u))
    return t + Vector((math.cos(ang)*math.cos(el), math.sin(ang)*math.cos(el), math.sin(el)))*d, t, lerp(46, 40, u), 0
key_camera(cam, pose, range(1, END+1)); go('01', a)
