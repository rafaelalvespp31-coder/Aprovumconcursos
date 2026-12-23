"""Carvão -> diamante sob uma prensa. A geometria final é lapidação exata (casco de planos);
a rocha é a mesma malha deslocada por ruído, então cada ponto do carvão vira um ponto do diamante."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import bpy, bmesh, math, numpy as np; from mathutils import Vector, noise; from blender_scene import *
END = 120; a = args(END); s = reset(end=END, samples=28); s.cycles.max_bounces = 14; s.cycles.transmission_bounces = 14
# lapidação brilhante: mesa, 8 facetas de estrela/16 de coroa, cintura, 16 de pavilhão
bm = bmesh.new(); tau = 2*math.pi; ring = lambda r, z, n, o=0: [bm.verts.new((r*math.cos(tau*(i+o)/n), r*math.sin(tau*(i+o)/n), z)) for i in range(n)]
ring(.55, .36, 8); ring(.80, .235, 8, .5); ring(1, .035, 16); ring(1, -.035, 16); ring(.40, -.55, 8, .5); bm.verts.new((0, 0, -.88))
g = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=[x for x in g['geom_interior'] if isinstance(x, bmesh.types.BMVert)], context='VERTS')
for _ in range(5): bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=1, use_grid_fill=True)
bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4]); me = bpy.data.meshes.new('gema'); bm.to_mesh(me); gem = bpy.data.objects.new('gema', me); bpy.context.collection.objects.link(gem)
D = np.array([v.co for v in me.vertices]); U = D/np.linalg.norm(D, axis=1)[:, None]; print('vértices', len(D))
def rock(u):
    u = Vector(u); n = noise.fractal(u*1.2+Vector((3, 1, 7)), 1, 2, 4); c = noise.voronoi(u*2.1+Vector((1, 5, 2)))[0]; return u*(.86+.16*n+.30*(c[1]-c[0]))*1
R = np.array([rock(u) for u in U]); R[:, 2] *= .95
E_ = np.array([e.vertices for e in me.edges]); deg = np.bincount(E_.ravel(), minlength=len(D))[:, None]
for _ in range(7):                                                       # alisa só a serrilha dos triângulos alongados, não o relevo
    A_ = np.zeros_like(R); np.add.at(A_, E_[:, 0], R[E_[:, 1]]); np.add.at(A_, E_[:, 1], R[E_[:, 0]]); R = .4*R+.6*A_/deg
at = me.attributes.new('m', 'FLOAT', 'POINT'); PH = np.array([noise.noise(Vector(u)*2.6) for u in U])
def state(f):
    p = (f-44)/34                                                        # a frente parte dos dois polos (contato) para a cintura
    h = 1-np.abs(U[:, 2]); m = np.clip((p*1.75-h-.18*PH)/.22, 0, 1); return m*m*(3-2*m)
squash = lambda f: 1-.30*smooth((f-34)/16)*(1-smooth((f-52)/26))        # a rocha cede antes de se reorganizar
def before(f):
    m = state(f); q = squash(f); V = R*(1-m[:, None])+D*.98*m[:, None]; k = 1/math.sqrt(q); V = V*[k, k, q]
    me.vertices.foreach_set('co', V.ravel()); at.data.foreach_set('value', m.astype(np.float32)); me.update()
    z = float(max(abs(V[:, 2].min()), V[:, 2].max())); top.location.z = zc+plate(f, float(V[:, 2].max())); bot.location.z = zc-plate(f, float(-V[:, 2].min()))
    glow = max(0, min(1, (f-40)/10))*max(0, 1-(f-72)/14); gl.data.energy = 55*glow
def plate(f, z): return z+.02+lerp(1.35, 0, smooth((f-8)/28))+lerp(0, 1.75, smooth((f-80)/26))
mt = bpy.data.materials.new('metamorfose'); mt.use_nodes = True; nt = mt.node_tree; N, Lk = nt.nodes, nt.links.new; coal = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); outn = next(n for n in N if n.type == 'OUTPUT_MATERIAL')
coal.inputs['Base Color'].default_value = (.012, .012, .014, 1); coal.inputs['Roughness'].default_value = .42
nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 9; nz.inputs['Detail'].default_value = 8; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .5; bp.inputs['Distance'].default_value = .06; Lk(nz.outputs[0], bp.inputs['Height']); Lk(bp.outputs[0], coal.inputs['Normal'])
gls = N.new('ShaderNodeBsdfGlass'); gls.inputs['IOR'].default_value = 2.417; gls.inputs['Roughness'].default_value = 0; ga = N.new('ShaderNodeAttribute'); ga.attribute_name = 'm'; mx = N.new('ShaderNodeMixShader'); Lk(ga.outputs['Fac'], mx.inputs[0]); Lk(coal.outputs[0], mx.inputs[1]); Lk(gls.outputs[0], mx.inputs[2])
# incandescência só na frente de transformação: 4m(1-m)
sb = N.new('ShaderNodeMath'); sb.operation = 'SUBTRACT'; sb.inputs[0].default_value = 1; Lk(ga.outputs['Fac'], sb.inputs[1]); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; Lk(ga.outputs['Fac'], mu.inputs[0]); Lk(sb.outputs[0], mu.inputs[1]); m2 = N.new('ShaderNodeMath'); m2.operation = 'MULTIPLY'; m2.inputs[1].default_value = 11; Lk(mu.outputs[0], m2.inputs[0])
em = N.new('ShaderNodeEmission'); em.inputs[0].default_value = (1, .13, .012, 1); Lk(m2.outputs[0], em.inputs[1]); ad = N.new('ShaderNodeAddShader'); Lk(mx.outputs[0], ad.inputs[0]); Lk(em.outputs[0], ad.inputs[1]); Lk(ad.outputs[0], outn.inputs['Surface']); me.materials.append(mt)
zc = 0; steel = material('aco', (.20, .21, .23), .30, 1.)
def press(sg):
    bpy.ops.mesh.primitive_cylinder_add(radius=1.75, depth=4, vertices=160, location=(0, 0, 0)); o = bpy.context.object
    for v in o.data.vertices: v.co.z += 2*sg
    b = o.modifiers.new('b', 'BEVEL'); b.width = .07; b.segments = 4; b.limit_method = 'ANGLE'; bpy.ops.object.shade_auto_smooth(); o.data.materials.append(steel); return o
top, bot = press(1), press(-1)
gl = softbox((0, 0, 0), (0, -1, 0), .1, 0, (1, .3, .06)); gl.data.shape = 'DISK'; gl.data.type = 'POINT'; gl.data.shadow_soft_size = .5
for f in range(1, END+1): r = .25+f*.004+.55*smooth((f-78)/42); gem.rotation_euler = (0, 0, r); gem.keyframe_insert('rotation_euler', frame=f)
world((.012, .014, .02), 1); O = (0, 0, 0)
softbox((-4.2, -1.2, 1.6), O, 1.1, 420, (.82, .9, 1), 3.5); softbox((4, 1.8, .8), O, .7, 380, (1, .93, .84), 3.5); softbox((0, 4.2, .3), O, 3.2, 210, (.9, .95, 1), .5); softbox((1.2, -4.6, 2.6), O, .5, 60)
softbox((0, -5.5, 4.2), O, 1.4, 230, (.95, .97, 1), .35); softbox((-3, -3.5, -2.2), O, .9, 120, (.8, .88, 1), .3); softbox((2.5, 1.5, 4.5), O, 1.2, 260, (1, .95, .9))
cam = camera(85, 3.2)
def pose(f):
    u = smooth((f-1)/60); w = smooth((f-74)/46); ang = math.radians(-90+lerp(-9, 0, u)+16*w); el = math.radians(lerp(3, 5, u)+15*w); d = lerp(lerp(11.4, 9.0, u), 8.2, w); sh = .012*math.exp(-((f-44)/9)**2)
    return Vector((math.cos(ang)*math.cos(el)*d, math.sin(ang)*math.cos(el)*d, math.sin(el)*d)), (sh*math.sin(f*2.4), 0, sh*math.cos(f*3.1)), 85, 0
key_camera(cam, pose, range(1, END+1), focus=lambda f: pose(f)[0].normalized()*.75); go('05', a, before)
