"""Executa um Track no Blender e confere a passagem da câmera pela geometria."""
import bpy, numpy as np
from mathutils import Vector, Quaternion


def apply(k, cam, start=1):
    """Uma chave por quadro (posição, quatérnio, focal, foco, abertura). O desfoque de movimento usa as mesmas chaves."""
    c = cam.data; c.sensor_width = k.meta['sensor']; cam.rotation_mode = 'QUATERNION'; c.clip_start = max(1e-5, float(min(k.focus.min() * .02, .01))); c.dof.use_dof = k.fstop is not None
    for i in range(k.n):
        f = start + i; cam.location = k.pos[i]; cam.rotation_quaternion = Quaternion(k.q[i]); c.lens = k.focal[i]
        for o, p in ((cam, 'location'), (cam, 'rotation_quaternion'), (c, 'lens')): o.keyframe_insert(p, frame=f)
        if k.fstop is not None:
            c.dof.focus_distance = max(1e-4, k.focus[i]); c.dof.aperture_fstop = k.fstop[i]; c.dof.keyframe_insert('focus_distance', frame=f); c.dof.keyframe_insert('aperture_fstop', frame=f)
    for a in (cam.animation_data.action, c.animation_data.action):
        for fc in curves(a): [setattr(p, 'interpolation', 'LINEAR') for p in fc.keyframe_points]


def curves(action):
    if hasattr(action, 'fcurves'): return list(action.fcurves)
    return [fc for l in action.layers for s in l.strips for b in s.channelbags for fc in b.fcurves]


def clearance(k, start=1, ignore=(), step=2):
    """Folga mínima (m) até a geometria e travessias entre quadros. Travessia só é válida se declarada."""
    s = bpy.context.scene; dirs = [Vector(v).normalized() for v in np.array(np.meshgrid([-1, 0, 1], [-1, 0, 1], [-1, 0, 1])).T.reshape(-1, 3) if any(v)]; worst = (1e9, 0, ''); hits = []; hide = [(o, o.hide_viewport) for o in ignore]
    for o in ignore: o.hide_viewport = True
    for i in range(0, k.n):
        s.frame_set(start + i); dg = bpy.context.evaluated_depsgraph_get(); p = Vector(k.pos[i])
        if i % step == 0:
            for d in dirs:
                ok, loc, _, _, ob, _ = s.ray_cast(dg, p, d, distance=worst[0])
                if ok and (loc - p).length < worst[0]: worst = ((loc - p).length, i + 1, ob.name)
        if i:
            a = Vector(k.pos[i - 1]); v = p - a
            if v.length > 1e-9:
                ok, _, _, _, ob, _ = s.ray_cast(dg, a, v.normalized(), distance=v.length)
                if ok: hits.append((i + 1, ob.name))
    for o, h in hide: o.hide_viewport = h
    return dict(folga_minima_m=round(worst[0], 4), no_quadro=worst[1], objeto=worst[2], travessias=hits)
