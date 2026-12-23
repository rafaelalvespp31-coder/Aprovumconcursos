"""C8 · Impacto. O golpe do carimbo: a câmera despenca junto, o tempo quase para no contato e a palavra só aparece quando ele sobe.
Aproximação = dolly rápido + zoom seco sobrepostos (dois canais, medidos em separado). Tremor = resposta amortecida ao golpe, não ruído.
Câmera lenta RENDERIZADA: a cena é avaliada em frações de quadro; nada é interpolado."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; import bpy; from blender_scene import reset, world, material, softbox; from PIL import Image, ImageDraw, ImageFont
SLUG = 'c8-carimbo'; END = 116; a = args(END); s = reset(end=END, samples=16, blur=.5, look='AgX - High Contrast'); fps = 24; t = np.arange(END) / fps
RATE = [(0, 1), (1.02, 1), (1.20, .045), (2.55, .045), (3.0, 1.0), (4.83, 1.0)]; tau = lambda x: speed(RATE, np.atleast_1d(x))[0]; T = tau(t); HIT = float(tau(1.32)[0]); tc = 1.32       # HIT: instante do contato no relógio da cena
# ---- câmera
C = np.array([0, 0, .004]); fall = ramp(t, .72, 1.42); up = ramp(t, 2.75, 4.35); d = loglerp(.44, .175, fall) * loglerp(1, 1.42, up); az = lerp(-58, -96, quintic((t - .3) / 1.15)) + 13 * ramp(t, 1.2, 3.1) - 7 * up; el = lerp(30, 9, fall) + 53 * up
pos = orbit(C, d * (1 - .05 * ramp(t, 0, .9)), az, el); sh = shake(t, tc, .0021, 8.5, 6.5, seed=3); tgt = C + np.c_[0 * t, 0 * t, lerp(.050, .012, fall) * (1 - up)]
k = Track(SLUG, fps, pos + sh, tgt + sh * .35, focal=loglerp(42, 58, ramp(t, 1.22, 1.40)) * loglerp(1, .86, up), fstop=lerp(5.6, 4.2, fall) * 2.2, subject=tgt + unit(pos - tgt) * (.012 * fall * (1 - up))[:, None], time=T, declared=['dolly', 'zoom', 'orbita', 'lateral'], events=[(.72, 1.42, 'queda'), (tc - .06, tc + .75, 'golpe'), (2.98, 3.30, 'o carimbo sobe: movimento do objeto, não da câmera')], cut_in=False,
          slow_motion='renderizada', intent='o instante que decide tudo dura um piscar de olhos; aqui dura um segundo e meio').save(folder(SLUG) + '/track.json')
# ---- texturas
B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'; w = work(SLUG); r = np.random.default_rng(7); im = Image.new('RGB', (2000, 1500), (240, 237, 230)); g = ImageDraw.Draw(im); g.text((150, 120), 'RESULTADO FINAL', font=ImageFont.truetype(B, 74), fill=(38, 38, 42)); g.line((150, 230, 1850, 230), fill=(38, 38, 42), width=6)
for i in range(15): y = 300 + i * 76; g.rectangle((150, y, 150 + r.integers(520, 900), y + 24), fill=(176, 174, 170)); g.rectangle((1500, y, 1500 + r.integers(140, 330), y + 24), fill=(196, 194, 190))
im.save(w + '/doc.png'); st = Image.new('L', (1680, 640), 0); g = ImageDraw.Draw(st); g.rounded_rectangle((20, 20, 1660, 620), 46, outline=255, width=30); g.rounded_rectangle((72, 72, 1608, 568), 26, outline=255, width=9); g.text((840, 316), 'APROVADO', font=ImageFont.truetype(B, 236), fill=255, anchor='mm')
from scipy.ndimage import gaussian_filter as gf
n1 = gf(r.standard_normal((640, 1680)), 1.6); n2 = gf(r.standard_normal((640, 1680)), 26); n1 /= n1.std(); n2 /= n2.std(); A = np.asarray(st, float) / 255 * np.clip(1.25 + .55 * n1 * .6 + .35 * n2, 0, 1); Image.fromarray(np.uint8(np.dstack([np.full(A.shape, 150), np.full(A.shape, 8), np.full(A.shape, 8), A * 252]))).save(w + '/marca.png')
# ---- cena
desk = bump(material('mesa', (.055, .035, .026), .38, coat=.25), 14, .0006, .4, (1, 14, 1)); obj('plane', 'mesa', desk, (0, 0, -.0012), (3, 3, 1)); GX, GY = 150, 112
V = np.array([((i / GX - .5) * .30, (j / GY - .5) * .225, 0) for j in range(GY + 1) for i in range(GX + 1)]); Q = [(j * (GX + 1) + i, j * (GX + 1) + i + 1, (j + 1) * (GX + 1) + i + 1, (j + 1) * (GX + 1) + i) for j in range(GY) for i in range(GX)]; me = bpy.data.meshes.new('doc'); me.from_pydata(V.tolist(), [], Q); uv = me.uv_layers.new()
for l in me.loops: v = V[l.vertex_index]; uv.data[l.index].uv = (v[0] / .30 + .5, v[1] / .225 + .5)
me.materials.append(bump(image_mat('doc', w + '/doc.png', .7), 700, .00007, .5)); [setattr(p, 'use_smooth', True) for p in me.polygons]; doc = bpy.data.objects.new('doc', me); bpy.context.collection.objects.link(doc); doc.location = (.012, -.022, 0); doc.rotation_euler[2] = .05
mk = image_mat('marca', w + '/marca.png', .45); nt = mk.node_tree; ti = next(n for n in nt.nodes if n.type == 'TEX_IMAGE'); nt.links.new(ti.outputs[1], bsdf(mk).inputs['Alpha']); SW, SH, G = .084, .032, -.10; mark = obj('plane', 'marca', mk, (0, 0, .00012), (SW * .985, SH * .985, 1), rot=(0, 0, G)); mark.visible_shadow = False
wood = bump(material('cabo', (.13, .046, .020), .28, coat=.6), 45, .0004, .35, (1, 1, .06)); brass = material('virola', (.85, .62, .30), .2, metal=1.); rub = bump(material('borracha', (.24, .012, .010), .55), 900, .0002, .5)
E = bpy.data.objects.new('carimbo', None); bpy.context.collection.objects.link(E); parts = [obj('cube', 'borracha', rub, (0, 0, .002), (SW, SH, .004), bevel=.0007), obj('cube', 'bloco', wood, (0, 0, .0125), (SW + .006, SH + .006, .017), bevel=.0028, seg=5), lathe('virola', [(.0135, .021), (.0142, .0215), (.0142, .027), (.012, .0282)], brass),
    lathe('cabo', [(.0115, .027), (.0095, .034), (.0085, .042), (.0092, .052), (.0135, .064), (.0178, .074), (.0192, .083), (.0178, .092), (.0125, .0985), (.005, .1012), (0, .1015)], wood)]
for o in parts: o.parent = E
E.rotation_euler[2] = G; pen = obj('cylinder', 'lapis', material('lapis', (.72, .40, .05), .35, coat=.4), (-.088, .046, .0040), rot=(math.pi / 2, 0, .6), radius=.0037, depth=.10, vertices=6); pen0 = np.array(pen.location)
clipm = material('clipe', (.70, .71, .74), .2, metal=1.); clips = []
for i, (x, y, g_) in enumerate(((.074, .040, .4), (.092, .018, 1.7), (.083, -.030, 2.6), (-.075, -.040, .9))):
    cu = bpy.data.curves.new('clipe', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .0005; cu.bevel_resolution = 3; sp = cu.splines.new('NURBS'); W = [(0, 0), (0, .017), (.0042, .020), (.0075, .017), (.0075, -.004), (.0045, -.007), (.0015, -.004), (.0015, .012), (.0038, .0145), (.006, .012), (.006, .001)]; sp.points.add(len(W) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for p, (u_, v_) in zip(sp.points, W): p.co = (u_ - .004, v_ - .006, 0, 1)
    o = bpy.data.objects.new('clipe', cu); cu.materials.append(clipm); bpy.context.collection.objects.link(o); o.location = (x, y, .0008); o.rotation_euler[2] = g_; clips.append((o, np.array([x, y, .0008]), g_, r.uniform(.28, .46), r.uniform(-9, 9), r.uniform(-7, 7)))
# poeira e tinta: balística com arrasto, x(t) = v/k (1 - e^-kt)
dust = material('po', (.95, .92, .86), .9); inkm = material('gota', (.45, .008, .006), .15, coat=.5); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1); base = bpy.context.object; base.data.materials.append(dust); base.location = (0, 0, -9); ink = base.data.copy(); ink.materials.clear(); ink.materials.append(inkm); PT = []
for i in range(420):
    wet = i % 6 == 0; e = r.uniform(0, 2 * np.pi); ex, ey = np.cos(e), np.sin(e); q = min(SW / 2 / max(abs(ex), 1e-6), SH / 2 / max(abs(ey), 1e-6)); p0 = np.array([ex * q, ey * q, .0008]); vv = np.r_[np.array([ex * .8, ey * 1.25]) * r.uniform(.25, 2.3) + r.normal(0, .12, 2), r.uniform(.05, 1.35) ** 1.2]; c, z = np.cos(G), np.sin(G); R = np.array([[c, -z, 0], [z, c, 0], [0, 0, 1]])
    o = bpy.data.objects.new('gota' if wet else 'po', ink if wet else base.data); bpy.context.collection.objects.link(o); sz = r.uniform(.00012, .00034) if wet else r.lognormal(-8.75, .45); PT.append((o, R @ p0, R @ vv, 5. if wet else r.uniform(8, 22), min(sz, .0006), 9.81 if wet else 3.))
def height(x):                                                        # altura da borracha no relógio da cena
    x = np.asarray(x, float); hold = .100 + .012 * ramp(x, .45, .95); f = np.clip((x - (HIT - .17)) / .17, 0, 1); h = hold * (1 - f ** 2.6); lift = np.clip(x - (HIT + .30), 0, None); return np.where(x < HIT, h, .5 * 3.4 * np.minimum(lift, .55) ** 2 + 1.2 * np.maximum(0, lift - .55))
for i in range(END + 1):                                              # chaves por quadro no relógio da cena: o desfoque também desacelera
    x = float(tau(i / fps)[0]); q = max(0, x - HIT); f = i + 1; h = float(height(x)); E.location = (0, 0, h + .0002 - .0006 * np.exp(-((x - HIT - .02) / .02) ** 2) * (h < .001)); E.rotation_euler[0] = .10 * min(1, h / .05); E.keyframe_insert('location', frame=f); E.keyframe_insert('rotation_euler', frame=f)
    for o, p, g_, v, wx, wy in clips: z = v * q - 4.905 * q * q; a_ = z > 0; tt = q if a_ else 0; fl = 2 * v / 9.81; o.location = p + [.02 * min(q, fl), .015 * min(q, fl), max(0, z)]; o.rotation_euler = (wx * tt * (1 - q / fl) if a_ else 0, wy * tt * (1 - q / fl) if a_ else 0, g_ + .8 * min(q, fl)); o.keyframe_insert('location', frame=f); o.keyframe_insert('rotation_euler', frame=f)
    z = .30 * q - 4.905 * q * q; pen.location = pen0 + [0, 0, max(0, z)]; pen.keyframe_insert('location', frame=f)
    for o, p, v, kk, sz, gr in PT:
        e = (1 - np.exp(-kk * q)) / kk; zz = p[2] + v[2] * e - gr * (q - e) / kk; o.location = (p[0] + v[0] * e, p[1] + v[1] * e, max(.0002, zz)); vis = sz * min(1, q / .0012) * (1 if gr > 5 or q < .5 else max(0, 1 - (q - .5) / .5)); o.scale = (vis,) * 3; o.keyframe_insert('location', frame=f); o.keyframe_insert('scale', frame=f)
def before(f):                                                        # a folha ondula a partir do contato; a marca nasce sob a borracha
    q = max(0, float(tau((f - 1) / fps)[0]) - HIT); X = V.copy(); x, y = X[:, 0] + .012, X[:, 1] - .022; c, z = np.cos(-G), np.sin(-G); u_, v_ = x * c - y * z, x * z + y * c; rr = np.hypot(np.maximum(0, abs(u_) - SW / 2), np.maximum(0, abs(v_) - SH / 2)); fr = q * 1.6
    X[:, 2] = .0034 * np.exp(-((rr - fr) / .011) ** 2) * np.exp(-q * 9) * (rr > 0) * min(1, q / .004) * np.minimum(1, rr / .006); me.vertices.foreach_set('co', X.ravel()); me.update(); mark.hide_render = q <= 0
world((.5, .6, .8), .07); softbox((-.34, .30, .30), (0, 0, .02), .16, 8.5, (1, .90, .76)); softbox((.42, .16, .16), (0, 0, .03), .22, 3.4, (.62, .76, 1)); softbox((.02, -.38, .52), (0, 0, 0), .26, 1.5, (1, .97, .93))
if __name__ == '__main__': shoot(SLUG, k, a, before=before)
