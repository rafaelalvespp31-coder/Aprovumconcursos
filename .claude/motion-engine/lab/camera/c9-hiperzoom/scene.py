"""C9 · Hiper zoom de 1.200x em 4K. Uma biblioteca com milhares de livros diferentes termina na palavra "iguais".
É ZOOM: a câmera não sai do lugar, só a focal muda; por isso os níveis se encaixam sem erro de perspectiva.
uso: scene.py --stills 0,5,10 [--percent 25]   |   scene.py (todos os níveis em 4K)"""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; from hyperzoom import plan; import argparse
SLUG = 'c9-hiperzoom'; ap = argparse.ArgumentParser(); ap.add_argument('--stills'); ap.add_argument('--percent', type=int, default=100); ap.add_argument('--spp', type=int); ap.add_argument('--crop', help='x0,y0,x1,y1 em fração do quadro'); ap.add_argument('--plan', action='store_true'); a = ap.parse_args()
W0, W1, D0 = 17.0, .0142, 15.0; DUR, FPS = 7.5, 60; EL = math.radians(5)                    # campo inicial e final (m), distância da câmera
P = plan(W0 / W1, [(0, 0), (.55, .035), (2.0, 1.), (3.4, 1.), (6.35, .0), (7.5, 0)], DUR, (3840, 2160), FPS, .5); P['campo'] = [W0, W1]; w = work(SLUG); os.makedirs(w, exist_ok=True); json.dump(P, open(folder(SLUG) + '/plano.json', 'w')); L = P['niveis']
n = len(P['z']); f0 = 36 * D0 / W0; cam = D0 * np.array([0, -math.cos(EL), math.sin(EL)]); k = Track(SLUG, FPS, np.repeat(cam[None], n, 0), np.zeros((n, 3)), focal=f0 * np.array(P['z']), fstop=f0 * np.array(P['z']) / 60., subject=np.zeros(3), declared=['zoom'], intent='entre milhares de livros diferentes, a palavra que importa é iguais').save(folder(SLUG) + '/track.json')
print(len(L), 'níveis', [round(x, 2) for x in L], 'total', round(W0 / W1))
if a.plan: sys.exit()
import bpy; from blender_scene import reset, world, material, softbox, look_at
s = reset(3840, 2160, 60, 1, samples=24, look='AgX - Medium High Contrast'); s.cycles.max_bounces = 5; s.cycles.adaptive_threshold = .03; s.cycles.denoising_quality = 'HIGH'; s.render.image_settings.color_depth = '16'; r = np.random.default_rng(11)
meta = json.load(open(w + '/tex/meta.json')); mm = .001; F0 = -1.36                                # origem do mundo = centro da palavra: precisão máxima onde o detalhe é mínimo
M = lambda n_, c, ro=.6, **q: material(n_, c, ro, **q)
# ---------- livros: uma malha só, com cor por face; lombada chanfrada, filetes dourados, coleções em sequência
PAL = [np.array(c) for c in ((.20, .030, .022), (.035, .055, .12), (.035, .085, .055), (.28, .15, .055), (.11, .045, .022), (.36, .29, .19), (.055, .05, .055), (.23, .060, .030), (.06, .10, .13), (.42, .36, .27), (.16, .10, .035))]
V, Q, C = [], [], []; nv = 0
def prism(o, ux, uy, x0, x1, d, z0, z1, col, ch=.006, out=0.):
    """Bloco com frente chanfrada. ux = ao longo da prateleira, uy = para dentro da estante."""
    global nv
    b = [(x0, d), (x0, ch - out), (x0 + ch, -out), (x1 - ch, -out), (x1, ch - out), (x1, d)]; pts = [o + ux * p + uy * q + np.array([0, 0, z]) for z in (z0, z1) for p, q in b]; V.extend(pts); Q.extend([(nv + i, nv + i + 1, nv + i + 7, nv + i + 6) for i in range(5)] + [(nv + 6, nv + 7, nv + 8, nv + 9), (nv + 6, nv + 9, nv + 10, nv + 11)]); C.extend([col] * 7); nv += 12
def shelf(o, ux, uy, L_, z, hmax, fine=True):
    x = .012
    while x < L_ - .03:
        if r.random() < .05: x += r.uniform(.02, .10); continue
        t, h, d, c, run = r.uniform(.020, .052), hmax * r.uniform(.66, .95), r.uniform(.15, .20), PAL[r.integers(len(PAL))] * r.uniform(.7, 1.35), int(r.choice([1, 1, 2, 3, 6, 10, 14])); inset = r.uniform(0, .022); g = r.random() < .6; bands = r.uniform(.1, .9, 3) if g else []
        for _ in range(run):
            if x + t > L_ - .008: break
            j = r.uniform(-.004, .006); hh = h + (0 if run > 1 else r.uniform(-.005, .005)); prism(o + uy * (inset + j), ux, uy, x, x + t - .0012, d, z, z + hh, c * r.uniform(.9, 1.1), min(.007, t * .28))
            if fine:
                for b in bands: prism(o + uy * (inset + j), ux, uy, x, x + t - .0012, .004, z + hh * b, z + hh * b + .0035, np.array([1.3, .82, .30]), min(.007, t * .28), .0006)
            x += t
def boxes(name, B, mat, bevel=.0):
    """Muitas caixas numa malha: (cx, cy, cz, sx, sy, sz)."""
    B = np.array(B, float); g = np.array([[x, y, z] for z in (-.5, .5) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))]); v = (B[:, None, :3] + g[None] * B[:, None, 3:]).reshape(-1, 3); f = np.array([(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]); fa = (np.arange(len(B))[:, None, None] * 8 + f[None]).reshape(-1, 4); me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], fa.tolist()); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); me.materials.append(mat)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'
    return o
XW, YB, YF, BAY = 6.2, 7.2, -11.6, 1.16; SH = [.30, .34, .32, .30, .30, .28, .26, .26]; wood = bump(M('nogueira', (.115, .048, .020), .38, coat=.25), 3.2, .0016, .4, (1, 1, 9), rough=(.28, .5)); woodb = []; 
def case(o, ux, uy, L_, z0, rows, fine=True):
    """Estante de vãos: montantes, prateleiras, cornija."""
    nb = max(1, round(L_ / BAY)); bw = L_ / nb; z = z0 + .14; T = sum(rows) + .035 * len(rows); add = lambda a0, a1, d0, d1, zz0, zz1: woodb.append((*(o + ux * (a0 + a1) / 2 + uy * (d0 + d1) / 2)[:2], (zz0 + zz1) / 2, *(np.abs(ux) * abs(a1 - a0) + np.abs(uy) * abs(d1 - d0))[:2], zz1 - zz0))
    for b in range(nb + 1): add(b * bw - .035, b * bw + .035, -.030, .30, z0, z + T + .06)
    add(0, L_, -.045, .30, z0, z0 + .12); add(-.03, L_ + .03, -.085, .30, z + T + .04, z + T + .16); add(-.03, L_ + .03, -.055, .30, z + T + .005, z + T + .045); add(0, L_, .29, .31, z0, z + T)
    for h in rows:
        add(0, L_, -.002, .30, z - .025, z)
        for b in range(nb): shelf(o + ux * (b * bw + .036), ux, uy, bw - .072, z + .0006, h, fine)
        z += h + .035
    return z + .13
X, Y = np.array([1., 0, 0]), np.array([0, 1., 0]); low, up = SH, SH[2:]
for zb, rows in ((F0, low), (F0 + 3.42, up)):
    ztop = case(np.array([-XW, YB, 0.]), X, Y, 2 * XW, zb, rows)
    case(np.array([-XW, YF, 0.]), Y, -X, YB - YF, zb, rows, True); case(np.array([XW, YF, 0.]), Y, X, YB - YF, zb, rows, True)
me = bpy.data.meshes.new('livros'); me.from_pydata([tuple(v) for v in V], [], Q); at = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER'); cc = np.ones((len(me.loops), 4), np.float32); cc[:, :3] = np.repeat(np.array(C, np.float32), 4, 0); at.data.foreach_set('color', cc.ravel()); ob = bpy.data.objects.new('livros', me); bpy.context.collection.objects.link(ob); bk = M('capa', (.2, .1, .1), .52, coat=.10); nt = bk.node_tree; va = nt.nodes.new('ShaderNodeVertexColor'); va.layer_name = 'Col'; nt.links.new(va.outputs['Color'], bsdf(bk).inputs['Base Color']); bump(bk, 420, .0005, .35); me.materials.append(bk); print('livros', len(Q) // 7, 'blocos')
boxes('madeira', woodb, wood, .004)
# ---------- galeria, piso, forro com claraboia, passadeira
brass = M('latao', (.80, .54, .22), .26, metal=1.); zg = F0 + 3.36; floor = bump(M('assoalho', (.20, .092, .040), .22, coat=.4), 2.4, .0008, .3, (12, 1, 1), rough=(.12, .30)); plaster = M('estuque', (.62, .56, .46), .8); G = [(-XW + .42, (YB + YF) / 2, zg - .05, .95, YB - YF, .10), (XW - .42, (YB + YF) / 2, zg - .05, .95, YB - YF, .10), (0, YB - .42, zg - .05, 2 * XW, .95, .10)]; boxes('galeria', G, wood, .006)
R = [(sx * (XW - .92), (YB - .9 + YF) / 2, zg + h, .045, YB - .9 - YF, .035) for sx in (-1, 1) for h in (.95, .10)] + [(0, YB - .92, zg + h, 2 * (XW - .92), .045, .035) for h in (.95, .10)]; ys = np.arange(YF, YB - .9, .145); xs = np.arange(-XW + .92, XW - .9, .145); R += [(sx * (XW - .92), y, zg + .52, .014, .014, .84) for sx in (-1, 1) for y in ys] + [(x, YB - .92, zg + .52, .014, .014, .84) for x in xs]; boxes('guarda-corpo', R, brass)
obj('plane', 'piso', floor, (0, -4, F0), (2 * XW + 1, 30, 1)); red = bump(M('passadeira', (.16, .006, .006), 1.), 900, .0012, .6); obj('cube', 'passadeira', red, (0, -6.6, F0 + .006), (1.7, 12.6, .012)); boxes('friso', [(sx * .76, -6.6, F0 + .0135, .035, 12.6, .003) for sx in (-1, 1)], M('friso', (.55, .36, .12), .8))
ZT = 6.35 + F0 + .55; sky = M('claraboia', (.80, .89, 1.), .5, emission=3.4); obj('cube', 'ceu', sky, (0, -2.4, ZT + .55), (4.4, 17.6, .02)); beams = [(0, y, ZT + .12, 4.9, .11, .26) for y in np.arange(-11, 6.6, 1.1)] + [(x, -2.2, ZT + .12, .07, 19, .20) for x in (-1.1, 0, 1.1)] + [(sx * 2.42, -2.2, ZT + .10, .24, 19, .50) for sx in (-1, 1)]; boxes('caixilho', beams, M('ferro', (.30, .27, .22), .5)); boxes('forro', [(sx * 4.6, -2.2, ZT + .05, 4.3, 19.4, .10) for sx in (-1, 1)] + [(0, YB - .2, ZT + .05, 5, 1.5, .10)], plaster); boxes('viga', [(sx * 4.5, y, ZT - .12, 4.0, .22, .26) for sx in (-1, 1) for y in np.arange(-10.8, 7, 2.32)], plaster, .02)
# ---------- mesas de leitura com luminárias
glow = M('cupula', (.02, .16, .07), .16, coat=1.); lampm = M('lampada', (1, .70, .36), .5, emission=26); T_ = []; TL = []
for sx in (-1, 1):
    for y in (-8.6, -5.4, -2.2, 3.6):
        T_ += [(sx * 3.35, y, F0 + .75, 2.3, 1.05, .045), (sx * 3.35, y, F0 + .69, 2.14, .90, .08)] + [(sx * 3.35 + dx, y + dy, F0 + .35, .075, .075, .70) for dx in (-1.02, 1.02) for dy in (-.4, .4)]
        for dx in (-.55, .55):
            q = sx * 3.35 + dx; TL += [(q, y, F0 + .785, .17, .11, .022), (q, y, F0 + .93, .014, .014, .28)]; c = obj('cylinder', 'cupula', glow, (q, y - .02, F0 + 1.10), rot=(0, math.pi / 2, 0), scale=(.62, 1, 1), radius=.085, depth=.30, vertices=40); lb = obj('cylinder', 'tubo', lampm, (q, y - .02, F0 + 1.046), rot=(0, math.pi / 2, 0), radius=.011, depth=.24, vertices=16)
        for _ in range(3): T_[0:0]; z = F0 + .7725; bx, by = sx * 3.35 + r.uniform(-.8, .8), y + r.uniform(-.25, .25); [obj('cube', 'pilha', M('capa solta', tuple(PAL[r.integers(len(PAL))]), .5), (bx, by, z + .02 + i * .04), (.17, .24, .037), rot=(0, 0, r.uniform(-.3, .3)), bevel=.003) for i in range(r.integers(1, 4))]
        li = bpy.data.lights.new('mesa', 'AREA'); li.shape = 'RECTANGLE'; li.size, li.size_y, li.energy, li.color = 1.5, .3, 26, (1, .72, .42); lo = bpy.data.objects.new('mesa', li); bpy.context.collection.objects.link(lo); lo.location = (sx * 3.35, y, F0 + 1.02)
boxes('parede', [(sx * (XW + .40), (YB + YF) / 2, F0 + 3.6, .12, YB - YF + 2, 7.4) for sx in (-1, 1)] + [(0, YB + .40, F0 + 3.6, 2 * XW + 1, .12, 7.4)], bump(M('parede', (.150, .115, .075), .8), 6, .002, .3)); boxes('friso-galeria', [(sx * (XW - .02), (YB + YF) / 2, F0 + 3.13, .10, YB - YF, .42) for sx in (-1, 1)] + [(0, YB - .02, F0 + 3.13, 2 * XW, .10, .42)] + [(sx * (XW + .02), (YB + YF) / 2, ZT - .02, .5, YB - YF, .22) for sx in (-1, 1)] + [(0, YB + .02, ZT - .02, 2 * XW, .5, .22)], wood, .01)
boxes('mesas', T_, wood, .005); boxes('hastes', TL, brass, .002)
# ---------- estante de leitura e o livro aberto, perpendicular quase exato ao eixo
from mathutils import Matrix, Vector; TILT = math.radians(76); X0 = -(160 - meta['WX']) * mm                 # a página esquerda começa na lombada, à direita da palavra
RX = Matrix.Rotation(TILT, 4, 'X')
def bulge(u): return .0135 * (1 - np.exp(-u / .013)) * (1 - .40 * (u / .16) ** 1.6)                          # perfil da folha a partir da lombada (m)
uw = (160 - meta['WX']) * mm; hz = bulge(uw); slope = (bulge(uw + 1e-5) - bulge(uw - 1e-5)) / 2e-5
def sheet(side, mat, lift=0., cols=160, rows=8):
    u = .16 * np.linspace(0, 1, cols + 1) ** 1.5; sg = -1 if side == 'left' else 1; arc = np.r_[0, np.cumsum(np.hypot(np.diff(u), np.diff(bulge(u))))]; arc = arc / arc[-1]; v = np.linspace(0, 1, rows + 1); vs = [(uw + sg * uu, (meta['WY'] * mm - vv * .235), bulge(uu) - hz + lift) for vv in v for uu in u]; fs = [(j * (cols + 1) + i, j * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i + 1, (j + 1) * (cols + 1) + i) for j in range(rows) for i in range(cols)]
    if sg < 0: fs = [f for f in fs]
    else: fs = [f[::-1] for f in fs]
    me = bpy.data.meshes.new(side); me.from_pydata(vs, [], fs); uv = me.uv_layers.new(name='mm'); idx = np.array([l.vertex_index for l in me.loops]); ii, jj = idx % (cols + 1), idx // (cols + 1); px = (1 - u[ii] / .16) if sg < 0 else u[ii] / .16; uv.data.foreach_set('uv', np.c_[px * 160, v[jj] * 235].ravel()); o = bpy.data.objects.new('pagina ' + side, me); bpy.context.collection.objects.link(o); o.matrix_world = RX; me.materials.append(mat); [setattr(p, 'use_smooth', True) for p in me.polygons]; return o
def page_mat(side):
    m = M('papel ' + side, (.8, .77, .7), .82); nt = m.node_tree; nd = nt.nodes; uv = nd.new('ShaderNodeUVMap'); uv.uv_map = 'mm'; sep = nd.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0], sep.inputs[0])
    def tx(path, x, y, ww, hh, data=False):                            # textura posicionada em milímetros da página
        mp = nd.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / ww, -1 / hh, 1); mp.inputs['Location'].default_value = (-x / ww, 1 + y / hh, 0); t = nd.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(path); t.extension = 'EXTEND'; t.interpolation = 'Cubic' if data else 'Linear'; nt.links.new(uv.outputs[0], mp.inputs[0]); nt.links.new(mp.outputs[0], t.inputs[0])
        if data: t.image.colorspace_settings.name = 'Non-Color'
        return t.outputs[0]
    def math_(op, a_, b_=None):
        q = nd.new('ShaderNodeMath'); q.operation = op; [nt.links.new(v_, q.inputs[i]) if hasattr(v_, 'links') else setattr(q.inputs[i], 'default_value', v_) for i, v_ in enumerate((a_, b_)) if v_ is not None]; return q.outputs[0]
    def inside(x, y, ww, hh, fe):                                      # 1 dentro do recorte, com borda suave de `fe` mm
        dx = math_('SUBTRACT', ww / 2, math_('ABSOLUTE', math_('SUBTRACT', sep.outputs[0], x + ww / 2))); dy = math_('SUBTRACT', hh / 2, math_('ABSOLUTE', math_('SUBTRACT', sep.outputs[1], y + hh / 2))); q = math_('DIVIDE', math_('MINIMUM', dx, dy), fe); return math_('MINIMUM', math_('MAXIMUM', q, 0.), 1.)
    def mix(f, A, B): q = nd.new('ShaderNodeMix'); q.data_type = 'RGBA'; nt.links.new(f, q.inputs[0]); nt.links.new(A, q.inputs[6]); nt.links.new(B, q.inputs[7]); return q.outputs[2]
    col = tx(f'{w}/tex/{side}.png', 0, 0, 160, 235)
    if side == 'left':
        ml, mw = inside(*meta['line'], 6.), inside(*meta['word'], 1.2); col = mix(mw, mix(ml, col, tx(w + '/tex/line.png', *meta['line'])), tx(w + '/tex/word.png', *meta['word']))
        for path, rect, f in (('line_h', 'line', math_('MULTIPLY', ml, math_('SUBTRACT', 1., mw))), ('word_h', 'word', mw)): b = nd.new('ShaderNodeBump'); b.inputs['Distance'].default_value = 32e-6; nt.links.new(math_('MULTIPLY', f, .85), b.inputs['Strength']); nt.links.new(tx(f'{w}/tex/{path}.png', *meta[rect], data=True), b.inputs['Height']); prev = next((l.from_socket for l in nt.links if l.to_socket == bsdf(m).inputs['Normal']), None); prev and nt.links.new(prev, b.inputs['Normal']); nt.links.new(b.outputs[0], bsdf(m).inputs['Normal'])
    nt.links.new(col, bsdf(m).inputs['Base Color']); bsdf(m).inputs['Specular IOR Level'].default_value = .22; return m
sheet('left', page_mat('left')); sheet('right', page_mat('right')); edge = M('corte', (.62, .57, .47), .85)
for i in range(1, 9): [sheet(sd, edge, -.0016 * i) for sd in ('left', 'right')]                                # miolo: folhas abaixo da aberta
def local(kind, name, mat, loc, scale, **q): o = obj(kind, name, mat, loc, scale, **q); o.matrix_world = RX @ o.matrix_world; return o
cy = (meta['WY'] - 117.5) * mm; lect = bump(M('nogueira fosca', (.085, .034, .014), .55), 14, .0006, .4, (1, 9, 1), rough=(.45, .65)); cov = M('couro', (.085, .006, .005), .6); bump(cov, 500, .0004, .5); local('cube', 'capa', cov, (uw, cy, -hz - .0125), (.336, .247, .004), bevel=.0015); local('cube', 'tabua', lect, (uw, cy - .01, -hz - .030), (.44, .33, .024), bevel=.004); local('cube', 'apoio', lect, (uw, cy - .137, -hz - .010), (.44, .018, .050), bevel=.004); local('cube', 'fita', M('fita', (.55, .02, .016), .5, sheen=.5), (uw + .004, cy - .118, -hz + .0135), (.007, .06, .0006), rot=(0, 0, .05))
base = RX @ Vector((uw, cy - .03, -hz - .045)); boxes('coluna', [(base.x, base.y + .03, (base.z + F0) / 2, .085, .085, base.z - F0), (base.x, base.y + .03, F0 + .03, .44, .40, .06), (base.x, base.y + .03, F0 + .08, .30, .28, .05), (base.x, base.y + .03, base.z - .03, .16, .12, .09)], lect, .008)
# ---------- luz: claraboia fria, luminárias quentes, um facho no livro; raspante de verdade para o papel ter relevo
softbox((0, -2.4, ZT - .05), (0, -2.4, 0), 4.2, 420, (.86, .93, 1), size_y=17); softbox((-1.5, -.45, .9), (0, 0, 0), .11, 58, (1, .80, .56)); softbox((2.4, -3.2, 2.2), (0, 0, 0), 1.2, 11, (1, .90, .78)); world((.02, .022, .03), 1.)
for y in (-9.6, -4.8, 0., 4.8):
    for sx in (-1, 1): softbox((sx * 3.2, y, 2.9 + F0), (sx * 6.2, y, 1.0 + F0), 1.2, 34, (1, .80, .55)); softbox((sx * 3.4, y, ZT - .3), (sx * 6.2, y, zg + 1.4), 1.2, 30, (1, .84, .62))
softbox((0, 3.6, ZT - .6), (0, YB, F0 + 2.0), 3.5, 90, (1, .84, .62), size_y=1.)
[setattr(o, 'visible_glossy', False) for o in bpy.data.objects if o.type == 'LIGHT']           # refletor não aparece espelhado no piso nem no verniz
co = bpy.data.cameras.new('cam'); co.sensor_width = 36; c = bpy.data.objects.new('cam', co); bpy.context.collection.objects.link(c); s.camera = c; co.clip_start, co.clip_end = .02, 100; co.dof.use_dof = True; axis = Vector((0, -math.cos(EL), math.sin(EL)))
out = os.path.join(w, 'preview' if a.stills else 'niveis'); os.makedirs(out, exist_ok=True); s.render.resolution_percentage = a.percent; import time
if a.crop: q = [float(v) for v in a.crop.split(',')]; s.render.use_border = s.render.use_crop_to_border = True; s.render.border_min_x, s.render.border_max_x, s.render.border_min_y, s.render.border_max_y = q[0], q[2], 1 - q[3], 1 - q[1]
for i in ([int(x) for x in a.stills.split(',')] if a.stills else range(len(L) - 1, -1, -1)):
    fw = W0 / L[i]; D = min(D0, max(300 * fw, .5)); p = f'{out}/{i:03d}.png'                 # abaixo de 5 cm de campo a câmera se aproxima no mesmo eixo: só por precisão numérica (perspectiva < 1 px)
    if os.path.exists(p) and not a.stills: continue
    c.location = axis * D; look_at(c, (0, 0, 0)); co.lens = 36 * D / fw; co.dof.focus_distance = D; co.dof.aperture_fstop = co.lens / 1000 / (.0040 * D); s.cycles.samples = a.spp or (40 if i in (0, len(L) - 1) else 22 if i in (1, len(L) - 2) else 14); s.render.filepath = p; t0 = time.time(); bpy.ops.render.render(write_still=True); print('NIVEL', i, f'campo {fw:.4f} m focal {co.lens:.0f} mm f/{co.dof.aperture_fstop:.1f}', round(time.time() - t0, 1), 's', flush=True)
