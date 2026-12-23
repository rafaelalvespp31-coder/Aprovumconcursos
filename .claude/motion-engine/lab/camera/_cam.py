"""Base dos testes de câmera: grava o plano (track.json), confere folga, aplica no Blender e renderiza."""
import os, sys, json, math; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '..')); from _common import *; sys.path.insert(0, os.path.join(ENGINE, 'camera'))
import numpy as np; from rig import *
def folder(slug): return os.path.join(HERE, slug)
def shoot(slug, k, a, allowed=(), ignore=(), before=None, check=True, world_cam=None):
    """slug = pasta do teste. Uma travessia de geometria só passa se o objeto estiver em `allowed` (o motivo vai no README)."""
    import bpy; import blender_rig as br; from blender_scene import camera
    k.save(os.path.join(folder(slug), 'track.json')); cam = camera(35); br.apply(k, cam); bpy.context.view_layer.update()
    if check: c = br.clearance(k, ignore=ignore); c['permitidas'] = list(allowed); json.dump(c, open(os.path.join(folder(slug), 'folga.json'), 'w'), ensure_ascii=False); print('folga', c, flush=True)
    os.makedirs(work(slug), exist_ok=True); go(slug, a, before)
def obj(kind, name, mat, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), bevel=0, seg=3, **k):
    """Primitiva com material, escala aplicada e chanfro (nenhuma aresta real é viva)."""
    import bpy; kind in ('cube', 'plane') and k.setdefault('size', 1); getattr(bpy.ops.mesh, f'primitive_{kind}_add')(location=loc, rotation=rot, **k); o = bpy.context.object; o.name = name; o.scale = scale; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat: o.data.materials.append(mat)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'
    if kind != 'plane' and (kind != 'cube' or bevel): bpy.ops.object.shade_auto_smooth()
    return o
def lathe(name, prof, mat, loc=(0, 0, 0), rot=(0, 0, 0), n=96):
    """Peça torneada: perfil [(raio, z)...] girado em z."""
    import bpy; P = np.array(prof, float); a = np.linspace(0, 2 * np.pi, n, endpoint=False); V = np.stack([np.outer(P[:, 0], np.cos(a)), np.outer(P[:, 0], np.sin(a)), np.repeat(P[:, 1:2], n, 1)], -1).reshape(-1, 3); m = len(P)
    F = [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(m - 1) for j in range(n)]; me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], F); me.update(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); o.location = loc; o.rotation_euler = rot; me.materials.append(mat)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.shade_auto_smooth(); return o
def image_mat(name, path, rough=.6, **k):
    import bpy; from blender_scene import material; m = material(name, rough=rough, **k); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); b = bsdf(m); m.node_tree.links.new(t.outputs[0], b.inputs['Base Color']); return m
def bsdf(m): return next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
def bump(m, scale=200., dist=.001, strength=.4, stretch=(1, 1, 1), detail=6, rough=None):
    """Microrrelevo procedural em coordenadas do objeto: não pixela em nenhuma distância."""
    n = m.node_tree; tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch; x = n.nodes.new('ShaderNodeTexNoise'); x.inputs['Scale'].default_value = scale; x.inputs['Detail'].default_value = detail; b = n.nodes.new('ShaderNodeBump'); b.inputs['Distance'].default_value = dist; b.inputs['Strength'].default_value = strength
    n.links.new(tc.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], x.inputs[0]); n.links.new(x.outputs[0], b.inputs['Height']); prev = next((l.from_socket for l in n.links if l.to_socket == bsdf(m).inputs['Normal']), None)
    if prev: n.links.new(prev, b.inputs['Normal'])
    n.links.new(b.outputs[0], bsdf(m).inputs['Normal'])
    if rough: r = n.nodes.new('ShaderNodeMapRange'); r.inputs['To Min'].default_value, r.inputs['To Max'].default_value = rough; n.links.new(x.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], bsdf(m).inputs['Roughness'])
    return m
