"""Cria um projeto completo (pastas + .blend) a partir de uma spec JSON.

  a3d create_scene.py spec.json --out 3d-projects/meu-projeto
Spec mínima: {"name": "logo-ouro", "subject": {"type": "text", "text": "AURA"}, "material": "gold", "lighting": "metal"}
Campos:
  subject.type  text   -> text, font (caminho .ttf/.otf), extrude, bevel, size (altura em m)
                import -> path (.glb .gltf .fbx .obj .stl .ply .usd* .blend), size (maior dimensão em m, opcional), keep_materials
                builder-> script com  def build(ctx) -> [objetos]   (ctx: A, col, spec, project)
  material, material_scale, lighting, power, hdri, exposure
  stage         sweep (fundo infinito) | pedestal | none;  stage_material (padrão stone/plastic)
  camera        lens, fstop, az, el, margin, move, intensity
  duration (s), fps, resolution, render
Recusa pasta que já contenha um .blend de outra origem. Nunca altera o arquivo importado.
"""
import argparse
import importlib.util
import json
import math
import os
import shutil
import sys

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy
import common as A
from mathutils import Vector

DIRS = ["scripts", "assets/reference", "assets/geometry", "textures", "cache", "config", "renders/preview", "renders/frames", "renders/final", "exports", "logs"]


def smooth_by_angle(ob, deg=35):
    if ob.type == "MESH":
        ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons)); ob.data.set_sharp_from_angle(angle=math.radians(deg))


def subject(spec, col, project, base):
    s = spec["subject"]; kind = s["type"]
    if kind == "text":
        cu = bpy.data.curves.new("SUBJECT_text", "FONT"); cu.body = s["text"]; cu.align_x, cu.align_y = "CENTER", "CENTER"; size = s.get("size", 0.2)
        cu.size = size; cu.extrude = s.get("extrude", 0.18) * size; cu.bevel_depth = s.get("bevel", 0.022) * size; cu.bevel_resolution = 5; cu.resolution_u = 24
        if s.get("font"): cu.font = bpy.data.fonts.load(os.path.join(base, s["font"]))
        ob = A.link(bpy.data.objects.new("SUBJECT_text", cu), col); ob.rotation_euler[0] = math.pi / 2
        return [ob]
    if kind == "import":
        p = os.path.abspath(os.path.join(base, s["path"])); ext = os.path.splitext(p)[1].lower()
        if not os.path.isfile(p): raise SystemExit(f"arquivo não encontrado: {p}")
        dst = f"{project}/assets/reference/{os.path.basename(p)}"
        if not os.path.exists(dst): shutil.copy2(p, dst)
        before = set(bpy.data.objects)
        if ext in (".glb", ".gltf"): bpy.ops.import_scene.gltf(filepath=p)
        elif ext == ".fbx": bpy.ops.import_scene.fbx(filepath=p)
        elif ext == ".obj": bpy.ops.wm.obj_import(filepath=p)
        elif ext == ".stl": bpy.ops.wm.stl_import(filepath=p)
        elif ext == ".ply": bpy.ops.wm.ply_import(filepath=p)
        elif ext.startswith(".usd"): bpy.ops.wm.usd_import(filepath=p)
        elif ext == ".blend":
            with bpy.data.libraries.load(p) as (src, dstb): dstb.objects = src.objects
            for o in dstb.objects:
                if o and o.type not in {"CAMERA", "LIGHT"}: A.link(o, col)
        else: raise SystemExit(f"formato não suportado: {ext}")
        new = [o for o in bpy.data.objects if o not in before and o.name in bpy.context.scene.objects]
        for o in new:
            if o.type in {"CAMERA", "LIGHT"}: bpy.data.objects.remove(o); continue
            for c in list(o.users_collection): c.objects.unlink(o)
            col.objects.link(o)
        new = [o for o in col.objects]; mesh = [o for o in new if o.type in {"MESH", "CURVE", "FONT"}]
        bpy.context.view_layer.update(); lo, hi = A.world_bounds(mesh); root = A.link(bpy.data.objects.new("SUBJECT_root", None), col)
        for o in new:
            if o.parent is None: o.parent = root
        k = s["size"] / max(hi - lo) if s.get("size") else 1.0; root.scale = (k,) * 3; root.location = -(lo + hi) / 2 * k
        return mesh
    if kind == "builder":
        p = os.path.abspath(os.path.join(base, s["script"])); sp = importlib.util.spec_from_file_location("a3d_builder", p); m = importlib.util.module_from_spec(sp); sp.loader.exec_module(m)
        ctx = type("Ctx", (), {"A": A, "col": col, "spec": spec, "project": project})(); obs = m.build(ctx)
        if not obs: raise SystemExit("build(ctx) não retornou objetos")
        return obs
    raise SystemExit(f"subject.type desconhecido: {kind}")


def stage(kind, center, r, floor, mat):
    if kind == "none": return
    col = A.collection("SET")
    if kind == "sweep":
        w, d, h, c, n = 40 * r, 14 * r, 18 * r, 5 * r, 24            # chão -> curva -> parede
        prof = [(-30 * r, 0)] + [(d - c + c * math.sin(a), c - c * math.cos(a)) for a in [i / n * math.pi / 2 for i in range(n + 1)]] + [(d, h)]
        v = [(x, y, z) for y, z in prof for x in (-w, w)]; f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(prof) - 1)]
        ob = A.mesh_object("SET_sweep", v, f, col)
    else:
        import bmesh
        bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=192, radius1=1.35 * r, radius2=1.35 * r, depth=1.2 * r)
        me = bpy.data.meshes.new("SET_pedestal"); bm.to_mesh(me); bm.free(); ob = A.link(bpy.data.objects.new("SET_pedestal", me), col); ob.location.z = -0.6 * r
        smooth_by_angle(ob); b = ob.modifiers.new("Bevel", "BEVEL"); b.width, b.segments, b.limit_method = 0.012 * r, 4, "ANGLE"
    ob.location += Vector((center[0], center[1], floor)); ob.data.materials.append(mat); return ob


def main():
    ap = argparse.ArgumentParser(prog="create_scene.py"); ap.add_argument("spec"); ap.add_argument("--out", required=True); a = ap.parse_args(A.cli_args())
    with open(a.spec, encoding="utf-8") as fh: spec = json.load(fh)
    for k in ("name", "subject"):
        if k not in spec: raise SystemExit(f"spec sem o campo obrigatório: {k}")
    project = os.path.abspath(a.out); base = os.path.dirname(os.path.abspath(a.spec))
    for d in DIRS: os.makedirs(f"{project}/{d}", exist_ok=True)
    fps = spec.get("fps", 24); sc = A.reset_scene(fps); sc.frame_start, sc.frame_end = 1, max(1, round(spec.get("duration", 0) * fps))
    info = A.apply_render_preset(sc, spec.get("render", "lookdev"), spec.get("resolution"))
    col = A.collection("SUBJECT"); objs = subject(spec, col, project, base)
    if spec.get("material") and not spec["subject"].get("keep_materials"):
        m = A.make_material(spec["material"], scale=spec.get("material_scale", 1.0))
        for o in objs:
            if o.type in {"MESH", "CURVE", "FONT"} and (spec["subject"]["type"] != "builder" or not o.data.materials):
                o.data.materials.clear(); o.data.materials.append(m)
    bpy.context.view_layer.update(); lo, hi = A.world_bounds(objs); ctr = (lo + hi) / 2; r = (hi - lo).length / 2
    st = spec.get("stage", "sweep")
    if st != "none":
        if spec.get("stage_material") or st == "pedestal":
            sm = A.make_material(spec.get("stage_material", "stone"), "MAT_stage")
        else:                                                        # papel de estúdio: liso, sem textura que dispute atenção
            sm, n, o = A.new_material("MAT_stage"); g = spec.get("stage_color", [0.03, 0.031, 0.035])
            n.set(o, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": g, "Roughness": 0.42, "IOR": 1.45}).outputs[0])
        floor_ob = stage(st, ctr, r, lo.z, sm)
    hdri = os.path.join(base, spec["hdri"]) if spec.get("hdri") else None
    A.make_light_rig(spec.get("lighting", "commercial_product"), ctr, r, spec.get("power", 1.0), hdri, floor=None if st == "none" else lo.z, stage=None if st == "none" else floor_ob); sc.view_settings.exposure = spec.get("exposure", 0.0)
    c = spec.get("camera", {}); rig = A.CameraRig(ctr, r, c.get("lens", 85), c.get("fstop", 11)); az, el = c.get("az", -18), c.get("el", 10)
    rig.focus.location = ctr + A.polar((0, 0, 0), min(r, 0.5 * min(hi - lo)), az, el); dist = rig.fit_box(lo, hi, az, el, c.get("margin", 1.3))
    if sc.frame_end > 1: rig.move(c.get("move", "dolly_in"), 1, sc.frame_end, c.get("intensity", 1.0), az=az, el=el, dist=dist)
    else: rig.key(1, az=az, el=el, dist=dist)
    sc.frame_set(1)
    with open(f"{project}/config/spec.json", "w", encoding="utf-8") as fh: json.dump(spec, fh, ensure_ascii=False, indent=1)
    out = A.save_blend(f"{project}/{spec['name']}.blend"); print(json.dumps({"blend": out, "raio_assunto_m": round(r, 4), **info}, ensure_ascii=False))


if __name__ == "__main__":
    main()
