"""Tecido (solver de cloth do Blender) cai sobre um pódio que não se vê: o pano é que o torna visível."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import bpy, math, numpy as np; from mathutils import Vector; from blender_scene import *
END = 110; a = args(END); s = reset(end=END, samples=18, look='AgX - High Contrast')
cache = os.path.join(work('07'), 'cloth.npz')
bpy.ops.mesh.primitive_grid_add(x_subdivisions=170, y_subdivisions=104, size=1, location=(0, 0, 0)); c = bpy.context.object; c.scale = (8.2, 5.0, 1); bpy.ops.object.transform_apply(scale=True)
r = np.random.default_rng(4)
for v in c.data.vertices: v.co.z = 2.95+.10*math.sin(v.co.x*1.9+.4)+.14*math.sin(v.co.y*1.5+v.co.x*.8)
if not os.path.exists(cache):
    blocks = [((0, 0, 1.05), (1.5, 1.4, 2.1)), ((-1.55, 0, .66), (1.55, 1.4, 1.32)), ((1.55, 0, .39), (1.55, 1.4, .78))]   # 1º, 2º, 3º
    for loc, sc in blocks:
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = sc; bpy.ops.object.transform_apply(location=False, scale=True)
        b = o.modifiers.new('b', 'BEVEL'); b.width = .05; b.segments = 3; o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .02; o.collision.cloth_friction = 1.5
    bpy.ops.mesh.primitive_plane_add(size=20); o = bpy.context.object; o.modifiers.new('c', 'COLLISION'); o.collision.thickness_outer = .02; o.collision.cloth_friction = 6
    m = c.modifiers.new('Cloth', 'CLOTH'); q = m.settings; q.quality = 7; q.mass = .6; q.air_damping = 1.0; q.tension_stiffness = q.compression_stiffness = 14; q.shear_stiffness = 3; q.bending_stiffness = .05; q.tension_damping = 6; q.compression_damping = 6
    k = m.collision_settings; k.distance_min = .018; k.collision_quality = 3; k.use_self_collision = True; k.self_distance_min = .012; m.point_cache.frame_end = END
    V = []
    for f in range(1, END+1):
        s.frame_set(f); e = c.evaluated_get(bpy.context.evaluated_depsgraph_get()); x = np.empty(len(c.data.vertices)*3, np.float32); e.data.vertices.foreach_get('co', x); V.append(x.reshape(-1, 3))
    np.savez_compressed(cache, V=np.array(V)); print('tecido simulado; pódio removido da cena')
    for o in [o for o in bpy.data.objects if o != c]: bpy.data.objects.remove(o)
    c.modifiers.remove(m)
V = np.load(cache)['V']
silk = material('seda', (.36, .004, .006), .36, sheen=.12); b = next(n for n in silk.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); b.inputs['Anisotropic'].default_value = .6; c.data.materials.append(silk)
for p in c.data.polygons: p.use_smooth = True
sd = c.modifiers.new('s', 'SOLIDIFY'); sd.thickness = .012; sb = c.modifiers.new('ss', 'SUBSURF'); sb.levels = sb.render_levels = 1
bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(material('chao', (.42, .42, .43), .42))
def before(f): c.data.vertices.foreach_set('co', V[f-1].ravel()); c.data.update()
world((.55, .62, .75), .10); O = (0, 0, .8)
softbox((-4.5, -2.2, 5), O, 1.6, 560, (1, .93, .85)); softbox((5, 2.5, 3), O, 1.2, 420, (.72, .84, 1), 3); softbox((0, -7, 2.2), O, 4, 60)
cam = camera(50, 4)
def pose(f):
    u = smooth((f-6)/96); ang = math.radians(lerp(-122, -76, u)); d = lerp(12.2, 11.0, u); return Vector((math.cos(ang)*d, math.sin(ang)*d, lerp(1.0, 2.5, u))), (0, 0, lerp(1.45, .95, u)), 50, 0
key_camera(cam, pose, range(1, END+1), focus=lambda f: (0, -.7, .9)); go('07', a, before)
