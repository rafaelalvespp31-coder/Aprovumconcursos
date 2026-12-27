"""Checagem obrigatória em cinco vistas: geral, close-up, lateral, traseira e câmera em movimento.

  a3d inspect_views.py cena.blend --out renders/preview/views [--collection BRAIN] [--samples 24] [--res 640x360] [--only traseira,close]
Cria câmeras temporárias (o .blend não é alterado) e salva um PNG por vista. Abra TODOS antes de aprovar:
o objeto precisa sustentar volume, material e detalhe em cada ângulo.
"""
import argparse
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy
import common as A

ap = argparse.ArgumentParser(prog="inspect_views.py"); ap.add_argument("blend"); ap.add_argument("--out", required=True)
ap.add_argument("--collection", help="coleção do assunto; padrão: SUBJECT, ou tudo que não é cenário"); ap.add_argument("--preset", default="lookdev")
ap.add_argument("--samples", type=int, default=24); ap.add_argument("--res", default="640x360"); ap.add_argument("--only"); ap.add_argument("--az", type=float, default=-12)
ap.add_argument("--margin", type=float, default=1.35); ap.add_argument("--close", type=float, default=0.42, help="distância do close em fração da geral"); a = ap.parse_args(A.cli_args())
src = os.path.abspath(a.blend)
if not os.path.isfile(src): raise SystemExit(f"arquivo não encontrado: {src}")
A.ensure_cycles(); bpy.ops.wm.open_mainfile(filepath=src, load_ui=False); A.ensure_cycles(); sc = bpy.context.scene
A.apply_render_preset(sc, a.preset, tuple(map(int, a.res.split("x"))), a.samples); A.image_output(sc, "PNG", "8"); sc.render.use_motion_blur = False
name = a.collection or ("SUBJECT" if "SUBJECT" in bpy.data.collections else None)
if name and name not in bpy.data.collections: raise SystemExit(f"coleção inexistente: {name}")
pool = bpy.data.collections[name].all_objects if name else [o for o in sc.objects if not o.name.startswith(("SET_", "LGT_", "ATMOSPHERE"))]
objs = [o for o in pool if o.type in {"MESH", "CURVE", "FONT", "META"} and not o.hide_render]
if not objs: raise SystemExit("nenhum objeto para inspecionar")
main_cam, f0, f1 = sc.camera, sc.frame_start, sc.frame_end; mid = (f0 + f1) // 2; sc.frame_set(mid)
lo, hi = A.world_bounds(objs); ctr = (lo + hi) / 2; r = (hi - lo).length / 2
rig = A.CameraRig(ctr, r, 85, 16, name="CAM_inspect"); rig.data.dof.use_dof = False; d = rig.fit_box(lo, hi, a.az, 8, a.margin)
views = {"geral": (a.az, 8, d), "close": (a.az + 14, 14, max(d * a.close, r * 1.08)), "lateral": (a.az + 90, 6, d), "traseira": (a.az + 180, 10, d)}
os.makedirs(a.out, exist_ok=True); done = []
def shoot(tag):
    p = os.path.abspath(f"{a.out}/{tag}.png"); sc.render.filepath = p; t = time.time(); bpy.ops.render.render(write_still=True)
    if not os.path.isfile(p) or os.path.getsize(p) < 256: raise SystemExit(f"ERRO: vista {tag} não foi gerada")
    done.append({"vista": tag, "arquivo": p, "segundos": round(time.time() - t, 1)}); print(json.dumps(done[-1]), flush=True)
only = a.only.split(",") if a.only else None
for k, (az, el, dist) in views.items():
    if only and k not in only: continue
    rig.pivot.rotation_euler = (1.5707963 - el * 0.0174533, 0, az * 0.0174533); rig.cam.location = (0, 0, dist); shoot(k)
if main_cam and f1 > f0 and (not only or "movimento" in only):
    sc.camera = main_cam
    for i, f in enumerate((f0 + (f1 - f0) // 4, mid, f0 + 3 * (f1 - f0) // 4)): sc.frame_set(f); shoot(f"movimento_{i+1}")
print("Abra cada arquivo e registre o veredito por vista em logs/ ou no relatório do projeto.")
