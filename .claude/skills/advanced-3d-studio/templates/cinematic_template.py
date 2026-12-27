"""Plano cinematográfico com transformação geométrica real (morph) e movimento de câmera.
  a3d scripts/cinematic_template.py --out meu-plano [--move orbit] [--seconds 4] [--lighting cinematic_environment] [--preview]
Gera <out>/plano.blend. Render: a3d render_scene.py <out>/plano.blend --preset animation_cpu --animation --out <out>/renders/frames.
O morph transporta a MESMA malha entre duas formas (esfera de pedra -> concha em espiral); não há fade nem troca de objeto."""
import argparse, math, os
import bpy, numpy as np, common as A, create_scene as C

def forms(nu=360, nv=180):
    """Duas formas com correspondência ponto a ponto (mesma topologia)."""
    u, v = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv), indexing="ij"); th, ph = u * 2 * math.pi, np.clip(v, .002, .998) * math.pi
    a = np.stack([np.sin(ph) * np.cos(th), np.sin(ph) * np.sin(th), np.cos(ph)], -1) * .5
    t = u * 5.2 * math.pi; g = np.exp(.115 * (t - 5.2 * math.pi)); q = 2 * math.pi * v; rb = .30 * g * (1 + .035 * np.sin(t * 9) * np.sin(q / 2) ** 2); R = .42 * g; b = np.stack([(R + rb * np.cos(q)) * np.cos(t), (R + rb * np.cos(q)) * np.sin(t), rb * np.sin(q) * 1.05 - .95 * g + .55], -1); b -= (b.reshape(-1, 3).max(0) + b.reshape(-1, 3).min(0)) / 2
    i, j = np.meshgrid(np.arange(nu - 1), np.arange(nv - 1), indexing="ij"); f = np.stack([i * nv + j, i * nv + j + 1, (i + 1) * nv + j + 1, (i + 1) * nv + j], -1).reshape(-1, 4); return a.reshape(-1, 3), b.reshape(-1, 3), f

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", required=True); ap.add_argument("--move", default="orbit"); ap.add_argument("--seconds", type=float, default=4); ap.add_argument("--lighting", default="cinematic_environment"); ap.add_argument("--res", default="960x540"); ap.add_argument("--samples", type=int, default=32); ap.add_argument("--preview", action="store_true", help="renderiza início, meio e fim"); a = ap.parse_args(A.cli_args())
    sc = A.reset_scene(24); N = round(a.seconds * 24); sc.frame_end = N; va, vb, f = forms(); col = A.collection("SUBJECT"); ob = A.mesh_object("SUBJECT_morph", va, f, col); ob.data.materials.append(A.make_material("ceramic", scale=1)); ob.shape_key_add(name="Basis"); K = 7                                       # formas intermediárias em arco: a superfície se desenrola em vez de encolher em linha reta
    ang = np.linspace(0, 1, len(va)).reshape(360, 180); keys = []
    for k in range(1, K + 1):
        x = np.clip(k / K * 1.6 - .6 * np.repeat(np.linspace(0, 1, 360)[:, None], 180, 1).ravel(), 0, 1); x = (x * x * (3 - 2 * x))[:, None]; p = va * (1 - x) + vb * x; mid = 4 * x * (1 - x); w = mid[:, 0] * .55; c, s = np.cos(w), np.sin(w); p = np.stack([p[:, 0] * c - p[:, 1] * s, p[:, 0] * s + p[:, 1] * c, p[:, 2]], -1) * (1 + .10 * mid); sk = ob.shape_key_add(name=f"m{k}"); sk.data.foreach_set("co", p.astype(np.float32).ravel()); keys.append(sk)
    ease = lambda t: t * t * t * (t * (6 * t - 15) + 10); f0, f1 = round(N * .18), round(N * .82)
    for fr in range(f0, f1 + 1):
        s = ease((fr - f0) / (f1 - f0)) * K
        for k, sk in enumerate(keys, 1): sk.value = max(0, 1 - abs(s - k)); sk.keyframe_insert("value", frame=fr)
    r = .72; m, n, o = A.new_material("SET"); n.set(o, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": (.05, .052, .06), "Roughness": .38}).outputs[0]); floor_ob = C.stage("sweep", (0, 0, 0), r, -.56, m); A.make_light_rig(a.lighting, (0, 0, 0), r, floor=-.56, stage=floor_ob); w, h = map(int, a.res.split("x")); sc.render.resolution_x, sc.render.resolution_y = w, h; rig = A.CameraRig((0, 0, 0), r, lens=60, fstop=5.6); rig.move(a.move, 1, N, el=14)
    A.apply_render_preset(sc, "animation_cpu", (w, h), a.samples); os.makedirs(a.out + "/renders/preview", exist_ok=True); print("salvo", A.save_blend(a.out + "/plano.blend"))
    if a.preview:
        for t, fr in (("inicio", 1), ("meio", N // 2), ("fim", N)): sc.frame_set(fr); sc.render.filepath = os.path.abspath(f"{a.out}/renders/preview/{t}.png"); bpy.ops.render.render(write_still=True); assert os.path.getsize(sc.render.filepath) > 1000; print("render", sc.render.filepath)
main()
