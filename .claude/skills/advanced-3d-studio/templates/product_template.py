"""Produto com vidro, líquido e metal (frasco). Mostra a pilha correta de interfaces dielétricas e luz de produto.
  a3d scripts/product_template.py --out meu-produto [--liquid 0.78,0.42,0.10] [--fill 0.72] [--turntable 96] [--res 1280x720]
Gera <out>/produto.blend + prévia. --turntable N cria N quadros de giro de 360 graus (renderize com render_scene.py --animation)."""
import argparse, math, os
import bpy, numpy as np, common as A, create_scene as C
from scipy.interpolate import PchipInterpolator as Pc

def lathe_sq(name, prof, col, n=160, sq=.55, flip=False):
    """Revolução com seção superelíptica: prof = [(raio, z, quanto_quadrado)]."""
    P = np.array(prof, float); t = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T) + 1e-9)]; s = np.linspace(0, t[-1], 220); r, z, q = (Pc(t, P[:, i])(s) for i in range(3)); a = np.linspace(0, 2 * math.pi, n, endpoint=False); e = 2 + 5 * q[:, None] * sq; k = (np.abs(np.cos(a))[None] ** e + np.abs(np.sin(a))[None] ** e) ** (-1 / e)
    v = np.stack([r[:, None] * k * np.cos(a), r[:, None] * k * np.sin(a) * .62 ** np.clip(q[:, None] * 1.0, 0, 1), np.repeat(z[:, None], n, 1)], -1).reshape(-1, 3); m = len(s); i, j = np.meshgrid(np.arange(m - 1), np.arange(n), indexing="ij"); w = (j + 1) % n; f = np.stack([i * n + j, i * n + w, (i + 1) * n + w, (i + 1) * n + j], -1).reshape(-1, 4); f = f[:, ::-1] if flip else f
    return A.mesh_object(name, v, f, col)

def glass(name, ior, rough=.0, tint=(1, 1, 1)):
    m, n, o = A.new_material(name); g = n.add("ShaderNodeBsdfGlass", inputs={"IOR": ior, "Roughness": rough, "Color": tint}); n.set(o, "Surface", g.outputs[0]); return m, n, o

def build(col, a):
    H = .072; body = [(.001, 0, 1), (.026, 0, 1), (.030, .003, 1), (.0305, .010, 1), (.0305, .056, 1), (.029, .061, 1), (.012, .066, 0), (.0085, .068, 0), (.0085, H + .006, 0), (.0072, H + .0075, 0), (.0062, H + .006, 0)]
    inner = [(.0062, H + .006, 0), (.0062, .066, 0), (.010, .063, 0), (.0245, .0575, 1), (.0258, .054, 1), (.0258, .012, 1), (.024, .0085, 1), (.001, .008, 1)]
    out = lathe_sq("GLASS_outer", body, col); inn = lathe_sq("GLASS_inner", inner, col)                       # normais da casca interna apontam para dentro do frasco
    gl, n, o = glass("MAT_glass", 1.52); rn = n.noise(n.add("ShaderNodeTexCoord").outputs["Object"], 90, 4); n.set([x for x in n.t.nodes if x.type == "BSDF_GLASS"][0], "Roughness", n.math("MULTIPLY", n.math("SUBTRACT", rn, .55, clamp=True), .22)); out.data.materials.append(gl)
    zf = .008 + (.054 - .008) * a.fill; mi, n, o = A.new_material("MAT_inner"); geo = n.add("ShaderNodeNewGeometry"); z = n.add("ShaderNodeSeparateXYZ"); n.set(z, 0, n.add("ShaderNodeTexCoord").outputs["Object"]); wet = n.math("LESS_THAN", z.outputs[2], zf); g = n.add("ShaderNodeBsdfGlass", inputs={"Roughness": 0}); n.set(g, "IOR", n.mix(wet, (1.52,) * 3, (1.52 / 1.36,) * 3)); n.set(o, "Surface", g.outputs[0]); inn.data.materials.append(mi)       # molhado: vidro|líquido; seco: vidro|ar
    lq = lathe_sq("LIQUID_top", [(.001, zf, 1), (.0230, zf, 1), (.0252, zf + .00025, 1), (.0257, zf + .0011, 1)], col, flip=True); ls, n, o = glass("MAT_liquid_top", 1.36); lq.data.materials.append(ls); lq["a3d_ignore"] = "aberta"
    vol = lathe_sq("LIQUID_volume", [(.001, .0083, 1), (.0238, .0088, 1), (.0255, .0122, 1), (.0255, zf - .0003, 1), (.001, zf - .0003, 1)], col); mv, n, o = A.new_material("MAT_absorption"); n.set(o, "Surface", n.add("ShaderNodeBsdfTransparent").outputs[0]); n.set(o, "Volume", n.add("ShaderNodeVolumeAbsorption", inputs={"Color": a.liquid, "Density": 55}).outputs[0]); vol.data.materials.append(mv)
    cap = lathe_sq("CAP", [(.001, H + .034, 0), (.0128, H + .034, 0), (.0137, H + .0331, 0), (.0137, H + .0005, 0), (.0132, H, 0), (.0095, H, 0)], col, flip=True); cap.data.materials.append(A.make_material("gold", scale=1)); ring = lathe_sq("COLLAR", [(.0088, H - .0002, 0), (.0118, H - .0002, 0), (.0121, H - .0008, 0), (.0121, H - .0032, 0), (.0118, H - .0038, 0), (.0088, H - .0038, 0)], col, flip=True); ring.data.materials.append(A.make_material("gold", name="MAT_collar", scale=1))
    return [out, inn, lq, vol, cap, ring]

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--out", required=True); ap.add_argument("--liquid", default="0.80,0.42,0.12"); ap.add_argument("--fill", type=float, default=.74); ap.add_argument("--turntable", type=int, default=0); ap.add_argument("--res", default="960x540"); ap.add_argument("--samples", type=int, default=96); ap.add_argument("--no-render", action="store_true"); a = ap.parse_args(A.cli_args()); a.liquid = tuple(map(float, a.liquid.split(",")))
    sc = A.reset_scene(24); obs = build(A.collection("SUBJECT"), a); bpy.context.view_layer.update(); lo, hi = A.world_bounds(obs); c, r = (lo + hi) / 2, (hi - lo).length / 2; m, n, o = A.new_material("SET"); n.set(o, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": (.16, .145, .13), "Roughness": .32}).outputs[0]); floor_ob = C.stage("sweep", c, r, lo[2], m)
    A.make_light_rig("glass_and_liquid", c, r, floor=lo[2], stage=floor_ob); w, h = map(int, a.res.split("x")); sc.render.resolution_x, sc.render.resolution_y = w, h; rig = A.CameraRig(c, r, lens=100, fstop=16); d = rig.fit_box(lo, hi, az=-24, el=7, margin=1.3); rig.key(1, az=-24, el=7, dist=d)
    if a.turntable: sc.frame_end = a.turntable; rig.key(a.turntable + 1, az=336, el=7, dist=d); [setattr(p, "interpolation", "LINEAR") for fc in A.fcurves_of(rig.pivot) for p in fc.keyframe_points]
    A.apply_render_preset(sc, "glass_still", (w, h), a.samples); os.makedirs(a.out + "/renders/preview", exist_ok=True); print("salvo", A.save_blend(a.out + "/produto.blend"))
    if not a.no_render: sc.render.filepath = os.path.abspath(a.out + "/renders/preview/look.png"); bpy.ops.render.render(write_still=True); assert os.path.getsize(sc.render.filepath) > 1000; print("render", sc.render.filepath)
main()
