"""Renderiza no master (Cycles) uma trajetória a3d-path/1 gravada ou criada no viewer interativo.

  a3d render_path.py mundo.blend trajetoria.json --out renders/frames/voo [--fps 24] [--preset animation_cpu] [--res 960x540] [--samples 32] [--step 1] [--frame N]
  a3d render_path.py mundo.blend trajetoria.json --save voo.blend         só grava uma cópia com a câmera
O .blend de entrada nunca é alterado. A curva é a mesma do navegador (Hermite ponderada pelo tempo).
"""
import argparse, json, os, sys
sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy, numpy as np, common as A
from mathutils import Matrix, Vector


def curve(K):
    """Espelho de Director.curve em engine-b/viewer/director.js."""
    n = len(K); V = {k: np.array([q[k] for q in K], float) for k in ("pos", "look")}; t = np.array([q["t"] for q in K], float); D = {}
    for k, P in V.items():
        m = np.zeros_like(P)
        for i in range(1, n - 1):
            v = (P[i + 1] - P[i - 1]) / (t[i + 1] - t[i - 1]); lim = 1.6 * min(np.linalg.norm(P[i + 1] - P[i]) / max(1e-3, t[i + 1] - t[i]), np.linalg.norm(P[i] - P[i - 1]) / max(1e-3, t[i] - t[i - 1])); l = np.linalg.norm(v); m[i] = v * lim / l if l > lim and l > 0 else v
        D[k] = m
    def at(x):
        x = min(max(x, t[0]), t[-1]); i = min(max(int(np.searchsorted(t, x, "right")) - 1, 0), n - 2); h = t[i + 1] - t[i]; u = (x - t[i]) / h; H = (2 * u**3 - 3 * u**2 + 1, u**3 - 2 * u**2 + u, -2 * u**3 + 3 * u**2, u**3 - u**2)
        r = {k: H[0] * V[k][i] + H[1] * h * D[k][i] + H[2] * V[k][i + 1] + H[3] * h * D[k][i + 1] for k in V}; s = u * u * (3 - 2 * u); r["fov"] = K[i].get("fov", 46) * (1 - s) + K[i + 1].get("fov", 46) * s; return r
    return at


def main():
    ap = argparse.ArgumentParser(prog="render_path.py"); ap.add_argument("blend"); ap.add_argument("path"); ap.add_argument("--out"); ap.add_argument("--save"); ap.add_argument("--fps", type=int, default=24); ap.add_argument("--preset", default="animation_cpu"); ap.add_argument("--res", default="960x540"); ap.add_argument("--samples", type=int); ap.add_argument("--step", type=int, default=1); ap.add_argument("--frame", type=int); a = ap.parse_args(A.cli_args())
    if not (a.out or a.save): ap.error("informe --out ou --save")
    j = json.load(open(a.path)); K = sorted(j.get("keys", []), key=lambda k: k["t"])
    if j.get("format") != "a3d-path/1" or len(K) < 2: raise SystemExit("trajetória inválida: esperado a3d-path/1 com 2 pontos ou mais")
    A.ensure_cycles(); bpy.ops.wm.open_mainfile(filepath=os.path.abspath(a.blend), load_ui=False); sc = bpy.context.scene; w, h = map(int, a.res.split("x")); A.apply_render_preset(sc, a.preset, (w, h), a.samples); A.image_output(sc, "PNG"); sc.render.use_file_extension = False; sc.timeline_markers.clear(); sc.render.fps = a.fps
    cd = bpy.data.cameras.new("CAM_path"); cam = A.link(bpy.data.objects.new("CAM_path", cd)); cam.rotation_mode = "QUATERNION"; cd.sensor_fit, cd.clip_start, cd.clip_end = "VERTICAL", .05, 8000; sc.camera = cam; f = curve(K); N = max(2, round((K[-1]["t"] - K[0]["t"]) * a.fps) + 1); sc.frame_start, sc.frame_end = 1, N; z = lambda p: Vector((p[0], -p[2], p[1])); last = None
    for i in range(N):
        s = f(K[0]["t"] + i / a.fps); p, l = z(s["pos"]), z(s["look"]); q = (l - p).to_track_quat("-Z", "Y")
        if last is not None and q.dot(last) < 0: q.negate()                  # evita giro de 360 graus entre quadros
        last = q; cam.location, cam.rotation_quaternion = p, q; cd.angle_y = np.radians(s["fov"]); [cam.keyframe_insert(c, frame=i + 1) for c in ("location", "rotation_quaternion")]; cd.keyframe_insert("lens", frame=i + 1)
    print(f"[path] {len(K)} pontos, {N} quadros a {a.fps} fps", flush=True)
    if a.save: print("[path] salvo", A.save_blend(a.save, pack=False))
    if not a.out: return
    os.makedirs(a.out, exist_ok=True); miss = []
    for i in ([a.frame] if a.frame else range(1, N + 1, a.step)):
        o = os.path.join(os.path.abspath(a.out), f"{i:04d}.png")
        if os.path.exists(o) and os.path.getsize(o) > 256: continue
        sc.frame_set(i); sc.render.filepath = o[:-4] + ".tmp.png"; bpy.ops.render.render(write_still=True)
        if os.path.exists(sc.render.filepath): os.replace(sc.render.filepath, o); print("[path] quadro", i, flush=True)
        else: miss.append(i)
    if miss: raise SystemExit(f"faltaram quadros: {miss}")
main()
