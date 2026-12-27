"""Exporta e confere: BLEND, GLB, FBX, OBJ, USD, STL e vídeo MP4/ProRes.

  a3d export_assets.py cena.blend --formats glb,fbx,blend --collection HERO --out exports/ [--max-tris 500000]
  a3d export_assets.py --video renders/frames/shot01 --fps 24 --out renders/final/shot01.mp4 [--codec h264|h265|prores]
Cada modelo é reimportado e contado; cada vídeo passa pelo ffprobe. Não sobrescreve sem --overwrite.
Shaders procedurais, vidro aninhado, drivers e volumes NÃO sobrevivem em GLB/FBX/OBJ: asse texturas ou entregue o .blend.
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy
import common as A


def guard(path, over):
    if os.path.exists(path) and not over:
        raise SystemExit(f"recusado: {path} já existe (use --overwrite)")
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)


def video(a):
    ff = shutil.which("ffmpeg")
    if not ff: raise SystemExit("FFmpeg ausente: entregue a sequência de imagens")
    src = os.path.abspath(a.video); num = {}
    for f in glob.glob(src + "/*"):
        m = re.search(r"^(.*?)(\d+)\.(png|exr|jpg)$", os.path.basename(f), re.I)
        if m and ".part" not in f: num[int(m[2])] = (m[1], len(m[2]), m[3])
    if not num: raise SystemExit("nenhuma imagem numerada")
    ks = sorted(num); miss = sorted(set(range(ks[0], ks[-1] + 1)) - set(ks))
    if miss: raise SystemExit(f"ERRO: faltam quadros {miss[:10]}; termine o render antes de montar o vídeo")
    pre, w, ext = num[ks[0]]
    if os.path.isdir(a.out) or not os.path.splitext(a.out)[1]:                 # pasta: nome vem da sequência
        os.makedirs(a.out, exist_ok=True); a.out = os.path.join(a.out, os.path.basename(os.path.abspath(a.video)) + (".mov" if a.codec == "prores" else ".mp4"))
    guard(a.out, a.overwrite)
    if ext.lower() == "exr": print("[aviso] EXR é linear: componha/converta para PNG com view transform antes; o resultado direto terá cor errada")
    enc = {"h264": ["-c:v", "libx264", "-crf", str(a.crf), "-preset", "slow", "-pix_fmt", "yuv420p"],
           "h265": ["-c:v", "libx265", "-crf", str(a.crf + 2), "-preset", "slow", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1"],
           "prores": ["-c:v", "prores_ks", "-profile:v", "3", "-pix_fmt", "yuv422p10le"]}[a.codec]
    vf = ["scale=trunc(iw/2)*2:trunc(ih/2)*2"]
    if a.height: vf = [f"scale=-2:{a.height}:flags=lanczos"]
    vf.append("scale=out_color_matrix=bt709:out_range=tv")
    cmd = [ff, "-y", "-v", "error", "-framerate", str(a.fps), "-start_number", str(ks[0]), "-i", f"{src}/{pre}%0{w}d.{ext}", "-vf", ",".join(vf), *enc,
           "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", *(["-movflags", "+faststart"] if a.codec != "prores" else []), a.out]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode: raise SystemExit("ERRO do FFmpeg:\n" + r.stderr[-1500:])
    p = subprocess.run(["ffprobe", "-v", "error", "-count_frames", "-select_streams", "v:0", "-show_entries", "stream=codec_name,width,height,nb_read_frames,r_frame_rate,pix_fmt", "-of", "json", a.out], capture_output=True, text=True)
    st = json.loads(p.stdout)["streams"][0]; ok = int(st["nb_read_frames"]) == len(ks)
    print(json.dumps({"arquivo": os.path.abspath(a.out), "bytes": os.path.getsize(a.out), "conferencia": st, "quadros_ok": ok}, ensure_ascii=False)); sys.exit(0 if ok else 1)


def tri_count(objs):
    dg = bpy.context.evaluated_depsgraph_get(); n = 0
    for o in objs:
        if o.type in {"MESH", "CURVE", "FONT", "SURFACE", "META"}:
            e = o.evaluated_get(dg); m = e.to_mesh(); m.calc_loop_triangles(); n += len(m.loop_triangles); e.to_mesh_clear()
    return n


def bake_modifiers(objs):
    """O exportador glTF só aplica modificadores se NENHUM objeto tiver shape keys. Aqui eles são aplicados
    por objeto, em memória; ficam de fora os que têm shape keys ou armadura, que precisam continuar animáveis."""
    dg = bpy.context.evaluated_depsgraph_get(); todo, cache = [], {}
    for o in objs:
        if o.type != "MESH" or not o.modifiers or o.data.shape_keys or any(m.type == "ARMATURE" for m in o.modifiers): continue
        key = o.data.name if [m.name for m in o.modifiers] == ["a3d_decimate"] else o.name     # cópias iguais seguem compartilhando a malha
        if key not in cache: cache[key] = bpy.data.meshes.new_from_object(o.evaluated_get(dg), preserve_all_data_layers=True, depsgraph=dg)
        todo.append((o, cache[key]))
    for o, me in todo: o.modifiers.clear(); o.data = me
    bpy.context.view_layer.update()


def models(a):
    src = os.path.abspath(a.blend); os.makedirs(a.out, exist_ok=True); stem = os.path.splitext(os.path.basename(src))[0]; res, fail = [], False
    for fmt in a.formats.split(","):
        out = os.path.join(os.path.abspath(a.out), f"{stem}.{ {'usd': 'usdc'}.get(fmt, fmt) }")
        if fmt == "blend" and os.path.abspath(out) == src: out = out.replace(".blend", "_packed.blend")
        guard(out, a.overwrite); A.ensure_cycles(); bpy.ops.wm.open_mainfile(filepath=src, load_ui=False); sc = bpy.context.scene
        if fmt == "blend":
            bpy.ops.file.pack_all(); bpy.ops.wm.save_as_mainfile(filepath=out, copy=True, compress=True)
            res.append({"arquivo": out, "bytes": os.path.getsize(out)}); continue
        if a.collection:
            if a.collection not in bpy.data.collections: raise SystemExit(f"coleção inexistente: {a.collection}. Há: {[c.name for c in bpy.data.collections]}")
            objs = list(bpy.data.collections[a.collection].all_objects)
        else: objs = [o for o in sc.objects if o.type in {"MESH", "CURVE", "FONT", "ARMATURE", "EMPTY"} and not o.hide_render]
        for o in sc.objects: o.select_set(False)
        for o in objs: o.hide_viewport = False; o.hide_set(False); o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        for o in objs:                                             # exportadores usam a avaliação de viewport
            for m in o.modifiers:
                if m.type == "SUBSURF": m.levels = m.render_levels
        bpy.context.view_layer.update(); before = tri_count(objs)
        if a.max_tris and before > a.max_tris:
            for o in list(objs):                                   # malhas de cópia em memória; o .blend original fica intacto
                if o.type in {"CURVE", "FONT"}:
                    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.ops.object.convert(target="MESH")
                if o.type == "MESH" and not o.data.shape_keys:
                    d = o.modifiers.new("a3d_decimate", "DECIMATE"); d.ratio = a.max_tris / before
            for o in objs: o.select_set(True)
            bpy.context.view_layer.update()
        keyed = any(o.type == "MESH" and o.data.shape_keys for o in objs)
        if fmt == "glb" and keyed: bake_modifiers(objs)
        want = tri_count(objs); kw = dict(filepath=out)
        if fmt == "glb": bpy.ops.export_scene.gltf(**kw, export_format="GLB", use_selection=True, export_apply=not keyed, export_yup=True)
        elif fmt == "fbx": bpy.ops.export_scene.fbx(**kw, use_selection=True, use_mesh_modifiers=True, path_mode="COPY", embed_textures=True, bake_anim=a.anim, object_types={"MESH", "ARMATURE", "EMPTY", "OTHER"})
        elif fmt == "obj": bpy.ops.wm.obj_export(**kw, export_selected_objects=True, apply_modifiers=True)
        elif fmt == "usd": bpy.ops.wm.usd_export(**kw, selected_objects_only=True)
        elif fmt == "stl": bpy.ops.wm.stl_export(**kw, export_selected_objects=True)
        else: raise SystemExit(f"formato não suportado: {fmt}")
        if not os.path.exists(out) or os.path.getsize(out) < 100: raise SystemExit(f"ERRO: {fmt} não gerou arquivo")
        A.reset_scene()                                            # confere reimportando do zero
        {"glb": lambda: bpy.ops.import_scene.gltf(filepath=out), "fbx": lambda: bpy.ops.import_scene.fbx(filepath=out), "obj": lambda: bpy.ops.wm.obj_import(filepath=out),
         "usd": lambda: bpy.ops.wm.usd_import(filepath=out), "stl": lambda: bpy.ops.wm.stl_import(filepath=out)}[fmt]()
        bpy.context.view_layer.update(); got = tri_count(bpy.context.scene.objects); ok = want and abs(got - want) <= want * 0.02; fail |= not ok
        res.append({"arquivo": out, "bytes": os.path.getsize(out), "triangulos_origem": before, "triangulos_exportados": want, "triangulos_relidos": got, "ok": bool(ok)})
    for r in res: print(json.dumps(r, ensure_ascii=False))
    sys.exit(1 if fail else 0)


ap = argparse.ArgumentParser(prog="export_assets.py"); ap.add_argument("blend", nargs="?"); ap.add_argument("--formats", default="glb,blend"); ap.add_argument("--collection")
ap.add_argument("--max-tris", type=int); ap.add_argument("--video"); ap.add_argument("--fps", type=float, default=24); ap.add_argument("--codec", default="h264", choices=["h264", "h265", "prores"])
ap.add_argument("--crf", type=int, default=15); ap.add_argument("--height", type=int, help="reamostra (Lanczos); não cria detalhe"); ap.add_argument("--anim", action="store_true", help="FBX: assa a animação quadro a quadro (lento em malha densa)"); ap.add_argument("--out", required=True); ap.add_argument("--overwrite", action="store_true")
args = ap.parse_args(A.cli_args())
if args.video: video(args)
elif args.blend: models(args)
else: ap.error("informe um .blend ou --video")
