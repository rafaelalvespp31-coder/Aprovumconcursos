"""Cena geral. Copie para <projeto>/scripts/, troque build_subject() e rode:
  a3d scripts/scene_template.py --out meu-projeto [--res 1280x720] [--samples 64]
Gera <out>/cena.blend e uma prévia em <out>/renders/preview/look.png. Funciona como está (vaso torneado de cerâmica)."""
import argparse, math, os, sys
import bpy, numpy as np, common as A, worldlib as W

def build_subject(col):
    """Devolve a lista de objetos do assunto, apoiados em z = 0, em metros."""
    prof = np.array([(.001, 0), (.062, 0), (.066, .004), (.060, .012), (.098, .085), (.112, .150), (.094, .215), (.050, .262), (.044, .285), (.058, .306), (.061, .312), (.056, .313), (.040, .286), (.046, .258), (.088, .212), (.104, .150), (.090, .088), (.05, .02), (.001, .014)])
    t = np.r_[0, np.cumsum(np.hypot(*np.diff(prof, axis=0).T))]; from scipy.interpolate import PchipInterpolator as Pc
    s = np.linspace(0, t[-1], 260); r, z = Pc(t, prof[:, 0])(s), Pc(t, prof[:, 1])(s); n = 192; a = np.linspace(0, 2 * math.pi, n, endpoint=False); wob = 1 + .004 * np.sin(3 * a + 1)[None] + .0022 * np.sin(s * 900)[:, None]       # irregularidade do torno
    v = np.stack([r[:, None] * np.cos(a) * wob, r[:, None] * np.sin(a) * wob, np.repeat(z[:, None], n, 1)], -1).reshape(-1, 3); i, j = np.meshgrid(np.arange(len(s) - 1), np.arange(n), indexing="ij"); k = (j + 1) % n; f = np.stack([i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j], -1).reshape(-1, 4)
    ob = A.mesh_object("SUBJECT_vase", v, f, col); ob.data.materials.append(A.make_material("ceramic", scale=.3)); return [ob]

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", required=True); ap.add_argument("--res", default="960x540"); ap.add_argument("--samples", type=int, default=64); ap.add_argument("--lighting", default="commercial_product"); ap.add_argument("--no-render", action="store_true"); a = ap.parse_args(A.cli_args())
    sc = A.reset_scene(24); obs = build_subject(A.collection("SUBJECT")); bpy.context.view_layer.update(); lo, hi = A.world_bounds(obs); c = (lo + hi) / 2; r = (hi - lo).length / 2
    import create_scene as C; m, n, o = A.new_material("SET"); n.set(o, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": (.115, .105, .095), "Roughness": .5}).outputs[0]); floor_ob = C.stage("sweep", c, r, lo[2], m)
    A.make_light_rig(a.lighting, c, r, floor=lo[2], stage=floor_ob); rig = A.CameraRig(c, r, lens=85, fstop=8); w, h = map(int, a.res.split("x")); sc.render.resolution_x, sc.render.resolution_y = w, h; rig.key(1, az=-28, el=12, dist=rig.fit_box(lo, hi, az=-28, el=12))
    A.apply_render_preset(sc, "lookdev", (w, h), a.samples); os.makedirs(a.out + "/renders/preview", exist_ok=True); print("salvo", A.save_blend(a.out + "/cena.blend"))
    if not a.no_render: sc.render.filepath = os.path.abspath(a.out + "/renders/preview/look.png"); bpy.ops.render.render(write_still=True); assert os.path.getsize(sc.render.filepath) > 1000; print("render", sc.render.filepath)
main()
