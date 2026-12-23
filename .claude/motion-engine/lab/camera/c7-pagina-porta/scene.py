"""C7 · Transição por movimento. A página que vira É a porta que abre: mesma dobradiça, mesmo giro, e a câmera atravessa sem corte.
O corredor existe de verdade dentro do livro, em miniatura (escala 1:12). Nada é fundido nem trocado."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; import bpy; from blender_scene import reset, world, material, softbox; from PIL import Image, ImageDraw, ImageFont
SLUG = 'c7-pagina-porta'; END = 132; a = args(END); s = reset(end=END, samples=16, blur=.5, look='AgX - Medium High Contrast'); s.cycles.max_bounces = 7; fps = 24; t = np.arange(END) / fps
PW, PH, TH = .150, .215, .030; CX, CZ = PW / 2 + .001, PH / 2; q = 1 / 12        # página, espessura do bloco; q = escala do interior
D0, D1 = .62, -1.02; u = progress([(0, 0), (.7, .10), (2.1, .55), (3.2, 1.), (5.46, 0)], t); y = -(D0 + (D1 - D0) * u)          # a câmera anda em +y e entra na folha
side = 1 - quintic((-y) / .0001 * 0 + u / .40); pos = np.stack([CX - .115 * side, y, lerp(.205, .118, quintic(u / .42))], -1); door = np.array([CX, .02, .112]); deep = np.array([CX, 1.32, .098])
tg = lerp(lerp(np.array([-.005, .02, .118]), door, quintic(u / .34)), deep, quintic((u - .16) / .34))
k = Track(SLUG, fps, pos, tg, focal=lerp(42, 26, quintic((u - .10) / .42)), fstop=np.maximum(2.8, 2.8 * (.40 / np.clip(np.linalg.norm(np.where(u[:, None] < .3, door, deep) - pos, axis=1), .05, 1)) ** 1.0) * lerp(1.6, 5., quintic((u - .2) / .3)), subject=tg, focus=np.linalg.norm(tg - pos, axis=1),
          declared=['dolly', 'zoom'], intent='estudar abre a porta: a página do art. 37 gira na lombada como porta na dobradiça e dá no corredor da repartição').save(folder(SLUG) + '/track.json')
SER = '/usr/share/fonts/truetype/liberation/LiberationSerif-%s.ttf'; F = lambda n, w='Regular': ImageFont.truetype(SER % w, n)
def page(path, title, body, num, lines=()):
    W, H = 1500, 2150; im = Image.new('RGB', (W, H), (240, 233, 216)); g = ImageDraw.Draw(im); g.text((W / 2, 170), 'CONSTITUIÇÃO FEDERAL', font=F(40), fill=(110, 100, 88), anchor='mm'); g.line((170, 215, W - 170, 215), fill=(150, 138, 120), width=2); y_ = 330
    for tx, f, c, gap in title: g.text((W / 2, y_), tx, font=f, fill=c, anchor='mm'); y_ += gap
    f = F(56)
    for para in body:
        row = ''
        for w in para.split():
            if f.getlength(row + ' ' + w) > W - 340: g.text((170, y_), row, font=f, fill=(34, 30, 28)); y_ += 82; row = w
            else: row = (row + ' ' + w).strip()
        g.text((170, y_), row, font=f, fill=(34, 30, 28)); y_ += 82 + 42
    g.text((W / 2, H - 130), num, font=F(40), fill=(110, 100, 88), anchor='mm'); im.save(path)
w = work(SLUG); RED = (168, 28, 20)
page(w + '/r.png', [('CAPÍTULO VII', F(52, 'Bold'), (34, 30, 28), 80), ('DA ADMINISTRAÇÃO PÚBLICA', F(60, 'Bold'), RED, 150)], ['Art. 37. A administração pública direta e indireta de qualquer dos Poderes da União, dos Estados, do Distrito Federal e dos Municípios obedecerá aos princípios de legalidade, impessoalidade, moralidade, publicidade e eficiência e, também, ao seguinte:'], '37')
page(w + '/l.png', [('', F(52), (34, 30, 28), 430), ('TÍTULO III', F(64, 'Bold'), (34, 30, 28), 110), ('DA ORGANIZAÇÃO', F(76, 'Bold'), RED, 96), ('DO ESTADO', F(76, 'Bold'), RED, 100)], [], '36')
tex = lambda n, f, **z: image_mat(n, w + '/' + f, .75, **z); paper = bump(material('papel', (.86, .80, .67), .8), 500, .0003, .3); edge = bump(material('corte', (.80, .73, .58), .85), 90, .0008, .8, (.3, 26, .3)); cover = bump(material('capa', (.05, .075, .13), .5, coat=.15), 700, .0003, .5)
# ---- livro em pé, aberto, com um vão recortado no miolo direito (o batente da porta)
OW, OH, OB = .112, .172, .012; x0, x1 = CX - OW / 2, CX + OW / 2; z0, z1 = OB, OB + OH
for n, l, sc in (('miolo esq', (-PW / 2 - .001, TH / 2, PH / 2), (PW, TH, PH)), ('miolo dir', ((.001 + x0) / 2, TH / 2, PH / 2), (x0 - .001, TH, PH)), ('miolo dir', ((x1 + PW) / 2, TH / 2, PH / 2), (PW - x1, TH, PH)), ('miolo dir', (CX, TH / 2, OB / 2), (OW, TH, OB)), ('miolo dir', (CX, TH / 2, (z1 + PH) / 2), (OW, TH, PH - z1))): obj('cube', n, edge, l, sc)
obj('cube', 'capa', cover, (-PW / 2 - .003, TH + .0015, PH / 2), (PW + .010, .003, PH + .008), bevel=.001)
for n, l, sc in (('capa', ((x0 - .004) / 2, TH + .0015, PH / 2), (x0 + .004, .003, PH + .008)), ('capa', ((x1 + PW + .006) / 2, TH + .0015, PH / 2), (PW + .006 - x1, .003, PH + .008)), ('capa', (CX, TH + .0015, (z1 + PH + .004) / 2), (OW, .003, PH + .004 - z1)), ('capa', (CX, TH + .0015, (z0 - .004) / 2), (OW, .003, z0 + .004))): obj('cube', n, cover, l, sc)
def sheet(name, mats, nx=48, nz=8):
    V = [(i / nx * PW, 0, j / nz * PH) for j in range(nz + 1) for i in range(nx + 1)]; Q = [(j * (nx + 1) + i, j * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i + 1, (j + 1) * (nx + 1) + i) for j in range(nz) for i in range(nx)]; me = bpy.data.meshes.new(name); me.from_pydata(V, [], Q); uv = me.uv_layers.new()
    for l in me.loops: v = V[l.vertex_index]; uv.data[l.index].uv = (v[0] / PW, v[2] / PH)
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); [me.materials.append(m) for m in mats]; [setattr(p, 'use_smooth', True) for p in me.polygons]; return o, np.array(V)
two = image_mat('pagina', w + '/r.png', .75); nt = two.node_tree; geo = nt.nodes.new('ShaderNodeNewGeometry'); mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; ti = next(n for n in nt.nodes if n.type == 'TEX_IMAGE'); nt.links.new(geo.outputs['Backfacing'], mix.inputs[0]); nt.links.new(ti.outputs[0], mix.inputs[6]); mix.inputs[7].default_value = (.80, .73, .58, 1); nt.links.new(mix.outputs[2], bsdf(two).inputs['Base Color'])
leaf, V0 = sheet('folha', [two]); lft, VL = sheet('esquerda', [tex('esq', 'l.png')]); VLL = VL.copy(); VLL[:, 0] = VL[:, 0] - PW - .001; VLL[:, 1] = -.0006; lft.data.vertices.foreach_set('co', VLL.ravel())
T0, T1 = 1.35, 3.05                                                    # abertura: começa quando a câmera já se comprometeu com a porta
def curl(tt):
    """Folha presa na lombada: cada faixa vertical gira um pouco depois da anterior (papel) e termina plana (porta)."""
    e = quintic((tt - T0) / (T1 - T0)); xs = V0[:, 0]; n = 48; th = np.pi * .985 * e; lag = 1.05 * np.sin(np.pi * e) ** 1.2; ds = PW / n; ang = th - lag * (np.arange(n) + .5) / n; X = np.r_[0, np.cumsum(np.cos(ang) * ds)]; Y = np.r_[0, np.cumsum(np.sin(ang) * ds)]; i = np.round(xs / ds).astype(int); return np.c_[X[i] + .001, -Y[i] - .0010 - .0004 * e, V0[:, 2]]
leaf.data.vertices.foreach_set('co', curl(0).ravel()); leaf.shape_key_add(name='0')
for f in range(1, END + 2):                                            # uma chave de forma por quadro: o desfoque da página é real
    if f / fps < T0 - .1 or (f - 2) / fps > T1 + .1: continue
    sk = leaf.shape_key_add(name=str(f)); sk.data.foreach_set('co', curl((f - 1) / fps).ravel())
    for g, v in ((f - 1, 0), (f, 1), (f + 1, 0)): sk.value = v; sk.keyframe_insert('value', frame=g)
last = leaf.data.shape_keys.key_blocks[-1]; last.value = 1; last.keyframe_insert('value', frame=END + 2)
import blender_rig as br
for fc in br.curves(leaf.data.shape_keys.animation_data.action):
    kp = fc.keyframe_points; [setattr(p, 'interpolation', 'LINEAR') for p in kp]
    if fc.data_path == last.path_from_id('value'):
        for p in kp:
            if p.co.x >= int(last.name): p.co.y = 1
# ---- interior 1:12, da soleira para dentro
ANTES = set(bpy.data.objects); L = 1.55; wl = bump(material('parede int', (.80, .74, .63), .8), 200, .0002, .3); wn = bump(material('rodape', (.17, .075, .035), .35, coat=.3), 60, .0004, .4, (1, 1, 12)); y0 = TH + .003; W2, H2 = .134, .194
ck = material('piso int', rough=.16, coat=.4); n = ck.node_tree; tc, mp, ch = n.nodes.new('ShaderNodeTexCoord'), n.nodes.new('ShaderNodeMapping'), n.nodes.new('ShaderNodeTexChecker'); ch.inputs['Scale'].default_value = 1; mp.inputs['Scale'].default_value = (1 / .0292, 1 / .0292, 1); mp.inputs['Location'].default_value = (.5, .1, .3); ch.inputs[1].default_value = (.70, .66, .58, 1); ch.inputs[2].default_value = (.035, .03, .028, 1); n.links.new(tc.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], ch.inputs[0]); n.links.new(ch.outputs[0], bsdf(ck).inputs['Base Color'])
f = obj('plane', 'piso', ck, (CX, y0 + L / 2, OB), (W2, L, 1)); obj('cube', 'teto', wl, (CX, y0 + L / 2, OB + H2 + .002), (W2, L, .004)); [obj('cube', 'parede', wl, (CX - W2 / 2 - .002, y0 + L / 2, OB + H2 / 2), (.004, L, H2))]
for i in range(6):                                                     # lado direito: janelões que riscam o piso de sol
    yy = y0 + .05 + i * .25; obj('cube', 'montante', wl, (CX + W2 / 2 + .003, yy, OB + H2 / 2), (.007, .115, H2)); obj('cube', 'peitoril', wl, (CX + W2 / 2 + .003, yy + .125, OB + .025), (.006, .14, .05)); obj('cube', 'verga', wl, (CX + W2 / 2 + .003, yy + .125, OB + H2 - .012), (.006, .14, .024)); obj('cube', 'caixilho', wn, (CX + W2 / 2 + .003, yy + .125, OB + .12), (.003, .003, .15))
    obj('cube', 'pilastra', wl, (CX - W2 / 2 + .003, yy, OB + H2 / 2), (.007, .024, H2), bevel=.0008); obj('cube', 'pilastra', wl, (CX + W2 / 2 - .003, yy, OB + H2 / 2), (.007, .024, H2), bevel=.0008)
    if i < 5: obj('cube', 'porta', wn, (CX - W2 / 2 + .001, yy + .125, OB + .08), (.004, .078, .16), bevel=.0006); lathe('macaneta', [(0, 0), (.0022, .0004), (.0026, .0018), (0, .003)], material('latao', (.85, .6, .28), .2, metal=1.), (CX - W2 / 2 + .003, yy + .155, OB + .078), (0, math.pi / 2, 0), n=24)
[obj('cube', 'rodape', wn, (CX + sx * (W2 / 2 - .001), y0 + L / 2, OB + .006), (.004, L, .012)) for sx in (-1, 1)]; obj('cube', 'fim', wl, (CX, y0 + L, OB + H2 / 2), (W2 + .02, .004, H2)); obj('cube', 'montante', wl, (CX + W2 / 2 + .003, y0 + 1.523, OB + H2 / 2), (.0072, .076, H2 - .0004))
yd = 1.36; obj('cube', 'mesa', wn, (CX, yd, OB + .062), (.105, .046, .004), bevel=.0008); obj('cube', 'mesa', wn, (CX, yd - .012, OB + .030), (.098, .003, .060)); obj('cube', 'papeis', paper, (CX - .025, yd, OB + .066), (.018, .024, .004)); rm = material('verm', (.62, .02, .012), .4, coat=.2); obj('cube', 'encosto', rm, (CX, yd + .040, OB + .080), (.040, .006, .052), bevel=.002); obj('cube', 'assento', rm, (CX, yd + .026, OB + .040), (.040, .036, .006), bevel=.002); obj('cube', 'janela fim', material('luz fim', (1, .93, .80), .5, emission=3.2), (CX, y0 + L - .003, OB + .135), (.085, .002, .105)); [obj('cube', 'caix', wn, (CX + dx, y0 + L - .005, OB + .135 + dz), (ww, .003 + .0006 * (hh > ww), hh)) for dx, dz, ww, hh in ((0, 0, .003, .105), (-.0435, 0, .004, .112), (.0435, 0, .004, .112), (0, .054, .09, .004), (0, -.054, .09, .004), (0, .015, .085, .0025))]
ceu = obj('plane', 'ceu', material('ceu', (.80, .88, 1), .5, emission=2.6), (.1475, y0 + L / 2 + .02, OB + H2 / 2), (H2, L, 1), rot=(0, math.pi / 2, 0)); ceu.visible_shadow = False
sun = bpy.data.lights.new('sol', 'SUN'); sun.energy = 9; sun.angle = .01; sun.color = (1, .84, .62); so = bpy.data.objects.new('sol', sun); bpy.context.collection.objects.link(so); from mathutils import Vector; so.rotation_euler = Vector((-1, .28, -.80)).to_track_quat('-Z', 'Y').to_euler()
dentro = bpy.data.collections.new('dentro'); [dentro.objects.link(o) for o in set(bpy.data.objects) - ANTES if o.type == 'MESH']; so.light_linking.receiver_collection = dentro      # o sol do corredor não ilumina a escrivaninha
softbox((CX, y0 + .7, OB + H2 - .003), (CX, y0 + .7, 0), .12, .30, (1, .93, .8), size_y=1.3)
# ---- escrivaninha à noite, fora do livro
top = bump(material('mesa', (.12, .055, .028), .35, coat=.3), 12, .001, .4, (1, 14, 1)); obj('cube', 'escrivaninha', top, (0, .10, -.0165), (1.8, 1.0, .025)); obj('cube', 'anteparo', material('anteparo', (.012, .013, .016), .7), (-.52, .55, .5), (.004, .004, 1.0))
wal = material('fundo', (.030, .036, .050), .9); obj('cube', 'fundo e', wal, (-1.0, .62, .6), (2.0, .01, 1.6)); obj('cube', 'fundo d', wal, (1.152, .62, .6), (2.0, .01, 1.6)); obj('cube', 'fundo c', wal, (CX, .632, .818), (.30, .01, 1.2))
obj('cylinder', 'caneca', material('caneca', (.45, .02, .012), .35, coat=.3), (.29, -.02, .045), radius=.038, depth=.09, bevel=.003); lathe('lapis', [(0, 0), (.0035, .012), (.0035, .17), (0, .17)], material('lapis', (.70, .40, .06), .4, coat=.3), (-.30, -.14, .0005), (math.pi / 2, 0, -1.1), n=6)
world((.25, .33, .5), .05); softbox((-.55, -.55, .62), (0, 0, .1), .16, 9.5, (1, .76, .48)); softbox((.6, -.6, .5), (.05, 0, .1), .4, 1.6, (.5, .62, 1))
if __name__ == '__main__': shoot(SLUG, k, a)
