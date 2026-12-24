"""Atalhos para cenas do Blender via `bpy` (Cycles em CPU; não há GPU no container)."""
import bpy, math, os, time
from mathutils import Vector


def reset(w=1280, h=720, fps=24, end=96, samples=24, look='AgX - Medium High Contrast', blur=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'
    s.cycles.samples = samples; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = 0.05
    s.cycles.use_denoising = True; s.cycles.denoising_quality = 'BALANCED'; s.cycles.max_bounces = 6; s.cycles.caustics_reflective = False
    s.cycles.caustics_refractive = False
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, h, 100
    s.render.fps = fps; s.frame_start = 1; s.frame_end = end; s.render.use_persistent_data = True
    s.render.use_motion_blur = blur > 0; s.render.motion_blur_shutter = blur or .5
    s.view_settings.view_transform = 'AgX'
    try: s.view_settings.look = look
    except TypeError: pass
    w_ = bpy.data.worlds.new('W'); s.world = w_
    return s


def world(color=(0, 0, 0), strength=1.0):
    w = bpy.context.scene.world; w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (*color, 1); bg.inputs[1].default_value = strength


def material(name, color=(.8, .8, .8), rough=.5, metal=0., transmission=0., ior=1.45, coat=0., sheen=0., emission=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); i = b.inputs
    i['Base Color'].default_value = (*color, 1); i['Roughness'].default_value = rough
    i['Metallic'].default_value = metal; i['IOR'].default_value = ior
    i['Transmission Weight'].default_value = transmission; i['Coat Weight'].default_value = coat
    i['Sheen Weight'].default_value = sheen
    if emission: i['Emission Color'].default_value = (*color, 1); i['Emission Strength'].default_value = emission
    return m


def look_at(o, target):
    o.rotation_euler = (Vector(target) - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()


def softbox(loc, target, size=2., power=300, color=(1, 1, 1), size_y=None):
    l = bpy.data.lights.new('softbox', 'AREA'); l.energy = power; l.color = color
    l.shape = 'RECTANGLE'; l.size = size; l.size_y = size_y or size
    o = bpy.data.objects.new('softbox', l); bpy.context.collection.objects.link(o)
    o.location = loc; look_at(o, target); return o


def camera(lens=50, fstop=None):
    c = bpy.data.cameras.new('cam'); c.lens = lens
    if fstop: c.dof.use_dof = True; c.dof.aperture_fstop = fstop
    o = bpy.data.objects.new('cam', c); bpy.context.collection.objects.link(o)
    bpy.context.scene.camera = o; return o


def key_camera(cam, pose, frames, focus=None):
    """pose(f) -> (posição, alvo, lente, roll); grava uma chave por quadro (interpolação linear entre quadros)."""
    prev = None
    for f in frames:
        p, t, lens, roll = pose(f)
        cam.location = p
        q = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y')
        e = q.to_euler('XYZ', prev) if prev else q.to_euler()
        prev = e.copy(); cam.rotation_euler = e
        if roll: cam.rotation_euler.rotate_axis('Z', roll)
        cam.data.lens = lens
        if cam.data.dof.use_dof: cam.data.dof.focus_distance = (Vector(focus(f) if focus else t) - Vector(p)).length; cam.data.dof.keyframe_insert('focus_distance', frame=f)
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f); cam.data.keyframe_insert('lens', frame=f)


def render(outdir, frames, before=None):
    """Renderiza os quadros que ainda não existem (retomável). before(f) atualiza a cena."""
    s = bpy.context.scene; os.makedirs(outdir, exist_ok=True); t0 = time.time(); n = 0
    s.render.image_settings.file_format = 'PNG'
    for f in frames:
        path = os.path.join(outdir, f'f{f:04d}.png')
        if os.path.exists(path): continue
        s.frame_set(f)
        if before: before(f)
        s.render.filepath = path; bpy.ops.render.render(write_still=True); n += 1
    if n: print(f'RENDER {n} quadros, {(time.time()-t0)/n:.1f} s/quadro', flush=True)


def smooth(x): x = min(1, max(0, x)); return x * x * x * (x * (6 * x - 15) + 10)
def lerp(a, b, t): return tuple(p + (q - p) * t for p, q in zip(a, b)) if hasattr(a, '__len__') else a + (b - a) * t
