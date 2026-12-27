"""Renderiza um .blend: still, sequência retomável ou estimativa de tempo.

  a3d render_scene.py cena.blend --preset lookdev --frame 1 --out renders/preview/look.png
  a3d render_scene.py cena.blend --preset animation_cpu --animation --out renders/frames/shot01
  a3d render_scene.py cena.blend --preset animation_cpu --animation --estimate

O .blend de entrada nunca é regravado. Sequências pulam quadros já prontos (retomada).
Cada arquivo é conferido no disco; código de saída 1 se faltar algum.
"""
import argparse
import glob
import json
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy
import common as A


def valid(path):
    return os.path.isfile(path) and os.path.getsize(path) > 256


def main():
    ap = argparse.ArgumentParser(prog="render_scene.py")
    ap.add_argument("blend"); ap.add_argument("--preset", default="lookdev")
    ap.add_argument("--keep-settings", action="store_true", help="usa as configurações salvas no .blend")
    ap.add_argument("--frame", type=int); ap.add_argument("--animation", action="store_true")
    ap.add_argument("--start", type=int); ap.add_argument("--end", type=int); ap.add_argument("--step", type=int, default=1)
    ap.add_argument("--res", help="LARGURAxALTURA"); ap.add_argument("--samples", type=int)
    ap.add_argument("--border", help="recorte de teste x0,y0,x1,y1 em 0..1 (origem embaixo à esquerda)")
    ap.add_argument("--camera"); ap.add_argument("--format", default="PNG", choices=["PNG", "OPEN_EXR", "OPEN_EXR_MULTILAYER"])
    ap.add_argument("--clay", action="store_true", help="material cinza em tudo, para julgar a forma")
    ap.add_argument("--no-motion-blur", action="store_true"); ap.add_argument("--no-guiding", action="store_true")
    ap.add_argument("--max-seconds", type=float, help="para antes de iniciar um quadro após este tempo")
    ap.add_argument("--estimate", action="store_true", help="renderiza 3 quadros reduzidos e extrapola")
    ap.add_argument("--out", required=False, default="//render"); a = ap.parse_args(A.cli_args())

    src = os.path.abspath(a.blend)
    if not os.path.isfile(src):
        raise SystemExit(f"arquivo não encontrado: {src}")
    A.ensure_cycles(); bpy.ops.wm.open_mainfile(filepath=src, load_ui=False); A.ensure_cycles()
    sc = bpy.context.scene
    if a.camera:
        if a.camera not in bpy.data.objects:
            raise SystemExit(f"câmera inexistente: {a.camera}")
        sc.camera = bpy.data.objects[a.camera]
    if not sc.camera:
        raise SystemExit("a cena não tem câmera ativa")
    res = tuple(map(int, a.res.lower().split("x"))) if a.res else None
    if a.keep_settings:
        info = {"preset": "do arquivo", "device": A.use_best_device(sc) if sc.render.engine == "CYCLES" else sc.render.engine}
        if res: sc.render.resolution_x, sc.render.resolution_y = res
        if a.samples: sc.cycles.samples = a.samples
    else:
        info = A.apply_render_preset(sc, a.preset, res, a.samples)
    if a.no_motion_blur: sc.render.use_motion_blur = False
    if a.no_guiding and hasattr(sc.cycles, "use_guiding"): sc.cycles.use_guiding = False
    if a.clay:
        m, n, o = A.new_material("CLAY"); n.set(o, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": (.55, .55, .55), "Roughness": .6}).outputs[0])
        sc.view_layers[0].material_override = m
    if a.border:
        r = sc.render; r.border_min_x, r.border_min_y, r.border_max_x, r.border_max_y = map(float, a.border.split(","))
        r.use_border = r.use_crop_to_border = True
    A.image_output(sc, a.format); ext = ".png" if a.format == "PNG" else ".exr"
    f0, f1 = a.start or sc.frame_start, a.end or sc.frame_end
    print("[render]", json.dumps(info), flush=True)

    def shoot(frame, path):
        sc.frame_set(frame); tmp = path + ".part" + ext
        sc.render.filepath = tmp; sc.render.use_file_extension = False
        t = time.time(); bpy.ops.render.render(write_still=True); dt = time.time() - t
        if not valid(tmp):
            raise SystemExit(f"ERRO: o render do quadro {frame} não gerou {tmp}")
        os.replace(tmp, path)                       # nunca deixa um quadro pela metade com nome final
        return dt

    if a.estimate:
        w, h = sc.render.resolution_x, sc.render.resolution_y; import tempfile
        sc.render.resolution_percentage = 34; n = len(range(f0, f1 + 1, a.step)); ts = []
        with tempfile.TemporaryDirectory() as d:
            for i, f in enumerate(dict.fromkeys((f0, (f0 + f1) // 2, f1))):
                ts.append(shoot(f, f"{d}/{i}{ext}"))
        per = sum(ts) / len(ts) / 0.34 ** 2
        print(json.dumps({"segundos_por_quadro_aprox": round(per, 1), "quadros": n, "horas_aprox": round(per * n / 3600, 2),
                          "resolucao": [w, h], "nota": "extrapolação por área; inclui carga da cena, erro típico de 30%"}, ensure_ascii=False)); return

    if not a.animation:
        out = os.path.abspath(a.out); out += "" if out.endswith(ext) else ext
        os.makedirs(os.path.dirname(out), exist_ok=True); f = a.frame if a.frame is not None else sc.frame_current
        dt = shoot(f, out); print(json.dumps({"arquivo": out, "quadro": f, "segundos": round(dt, 1), "bytes": os.path.getsize(out)})); return

    out = os.path.abspath(a.out); os.makedirs(out, exist_ok=True); begin = time.time(); done, times = 0, []
    for p in glob.glob(f"{out}/*.part{ext}"): os.remove(p)
    frames = range(f0, f1 + 1, a.step)
    for f in frames:
        path = f"{out}/{f:04d}{ext}"
        if valid(path): continue
        if a.max_seconds and time.time() - begin + (times[-1] if times else 0) > a.max_seconds:
            print("[render] limite de tempo atingido; rode de novo para retomar", flush=True); break
        times.append(shoot(f, path)); done += 1
        left = sum(not valid(f"{out}/{g:04d}{ext}") for g in frames)
        print(f"[render] quadro {f} em {times[-1]:.1f}s; faltam {left} (~{left*sum(times)/len(times)/60:.0f} min)", flush=True)
    missing = [f for f in frames if not valid(f"{out}/{f:04d}{ext}")]
    rep = {**info, "pasta": out, "renderizados_agora": done, "faltando": missing, "media_s": round(sum(times) / max(len(times), 1), 1)}
    with open(f"{out}/render_report.json", "w", encoding="utf-8") as fh: json.dump(rep, fh, ensure_ascii=False, indent=1)
    print(json.dumps(rep, ensure_ascii=False)); sys.exit(1 if missing else 0)


main()
