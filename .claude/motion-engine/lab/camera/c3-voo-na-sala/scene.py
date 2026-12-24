"""C3 · FPV. Um drone virtual entra na sala de prova vazia, procura entre as carteiras e freia diante da única que espera alguém.
Voo coordenado: a inclinação sai da aceleração lateral, não de uma curva desenhada à mão."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; import bpy; from blender_scene import reset, world, material, softbox
from scipy.ndimage import gaussian_filter1d
SLUG = 'c3-voo-na-sala'; END = 156; a = args(END); s = reset(end=END, samples=16, blur=.5, look='AgX - Medium High Contrast'); s.cycles.max_bounces = 4; fps = 24; t = np.arange(END) / fps
# sala 11 x 17 m; carteiras em 6 colunas (passo 1,5) x 9 filas (passo 1,45). A escolhida: coluna 3, fila 7
CX = lambda c: -3.75 + 1.5 * c; RY = lambda r: 1.6 + 1.45 * r; HC, HR = 3, 7; HX, HY = CX(HC), RY(HR)
WAY = [(-2.4, -6.2, 2.1), (-2.55, -3.0, 1.75), (-2.95, -.2, 1.25), (-3.0, 1.9, .62), (-2.98, 4.0, .60), (-2.45, 5.9, 1.12), (-.7, 7.0, 1.42), (1.25, 7.7, 1.25), (2.7, 9.6, 1.35), (2.75, 12.2, 1.9), (1.5, 14.1, 2.0), (.93, 13.3, 1.58), (.80, 12.72, 1.30)]
P = Path(WAY); L = P.length; u = progress([(0, 5.), (.9, 9.), (1.35, 8.8), (2.05, 4.9), (2.45, 4.9), (3.0, 7.2), (3.6, 7.8), (4.5, 6.), (5.6, 1.1), (6.46, .0)], t); pos = P.at(u)
v = np.gradient(gaussian_filter1d(pos, 4, axis=0, mode='nearest'), 1 / fps, axis=0); ahead = P.at(np.clip(u + 2.6 / L, 0, 1)); desk = np.array([HX, HY + .02, .74])
hold = ramp(t, 2.9, 4.5); far = pos + unit(ahead - pos + 1e-6 * v) * 2.6; far[:, 2] -= .12; goal = lerp(far, np.broadcast_to(desk, far.shape), hold)   # olha para onde vai; no fim, trava no assunto
goal = np.where(hold[:, None] > 0, goal, far); goal = pos + unit(gaussian_filter1d(unit(goal - pos), 4.5, axis=0, mode='nearest')) * np.linalg.norm(goal - pos, axis=1)[:, None]
roll = bank(pos, fps, gain=.8, limit=32) * (1 - ramp(t, 4.6, 5.8))
k = Track(SLUG, fps, pos, goal, focal=lerp(17, 24, ramp(t, 4.3, 6.1)), roll=roll, subject=desk, focus=np.maximum(.8, np.linalg.norm(goal - pos, axis=1)), fstop=4., declared=['dolly', 'orbita', 'lateral', 'panoramica', 'roll', 'zoom'], cut_in=True,
          intent='54 carteiras iguais, uma com o seu nome no lugar: o voo procura e, quando acha, para').save(folder(SLUG) + '/track.json')
M = lambda n, c, r=.6, **q: material(n, c, r, **q); lam = bump(M('laminado', (.62, .60, .55), .38), 60, .0004, .3); plast = M('plastico', (.07, .10, .16), .42); steel = M('tubo', (.28, .29, .31), .3, metal=1.)
redm = M('vermelho', (.62, .02, .012), .4, coat=.2)
def tube(p, q, r, m):
    from mathutils import Vector; p, q = np.array(p, float), np.array(q, float); w = q - p; o = obj('cylinder', 'tubo', m, tuple((p + q) / 2), radius=r, depth=float(np.linalg.norm(w)), vertices=10); o.rotation_euler = Vector(w).to_track_quat('Z', 'Y').to_euler(); return o
def desk_mesh(top, seat):                                              # uma malha só, instanciada 54 vezes
    o = [obj('cube', 'tampo', top, (0, 0, .735), (.60, .44, .024), bevel=.008), obj('cube', 'assento', seat, (0, -.52, .44), (.40, .38, .02), bevel=.009), obj('cube', 'encosto', seat, (0, -.74, .72), (.38, .02, .20), rot=(-.12, 0, 0), bevel=.009)]
    for sx in (-1, 1): o += [tube((sx * .26, -.17, 0), (sx * .26, -.17, .725), .012, steel), tube((sx * .26, .17, 0), (sx * .26, .17, .725), .012, steel), tube((sx * .26, -.17, .10), (sx * .26, .17, .10), .009, steel), tube((sx * .17, -.35, 0), (sx * .17, -.35, .43), .011, steel), tube((sx * .17, -.69, 0), (sx * .17, -.755, .80), .011, steel)]
    bpy.ops.object.select_all(action='DESELECT')
    for x in o:
        bpy.context.view_layer.objects.active = x; x.select_set(True); [bpy.ops.object.modifier_apply(modifier=m.name) for m in list(x.modifiers)]
    bpy.context.view_layer.objects.active = o[0]; bpy.ops.object.join(); bpy.ops.object.transform_apply(location=True); return o[0]
grey, hero = desk_mesh(lam, plast), desk_mesh(lam, redm); r = np.random.default_rng(5)
for c in range(6):
    for q in range(9):
        o = hero if (c, q) == (HC, HR) else grey.copy()
        if o is not hero: bpy.context.collection.objects.link(o)
        g = (0, 0, 0) if o is hero else r.normal(0, 1, 3) * (.03, .03, .035); o.location = (CX(c) + g[0], RY(q) + g[1], 0); o.rotation_euler = (0, 0, g[2]); o.name = 'carteira'
grey.location = (0, 0, -50)
sys.path.insert(0, os.path.join(HERE, 'c1-caneta')); import importlib.util
pp = work(SLUG) + '/prova.png'; from PIL import Image, ImageDraw, ImageFont
im = Image.new('RGB', (840, 1180), (246, 244, 239)); g = ImageDraw.Draw(im); g.rectangle((60, 60, 780, 150), outline=(200, 40, 30), width=6)
for l in range(20):
    for j in range(5): x, y = 180 + j * 110, 220 + l * 44; g.ellipse((x - 15, y - 15, x + 15, y + 15), outline=(200, 60, 45), width=4)
im.save(pp); sh = obj('plane', 'prova', image_mat('prova', pp, .7), (HX - .04, HY - .01, .7485), (.21, .295, 1)); pen = obj('cylinder', 'caneta', M('caneta', (.01, .01, .012), .25, coat=.4), (HX + .13, HY - .02, .752), rot=(math.pi / 2, 0, .25), radius=.0045, depth=.145)
# arquitetura: fundos com porta aberta, janelas altas à esquerda, pilares à direita, quadro
wall = bump(M('parede', (.66, .63, .57), .85), 3, .004, .3); floor = bump(M('piso', (.30, .27, .235), .20, coat=.25), 2.2, .0012, .3, rough=(.14, .32)); wood = bump(M('porta', (.22, .10, .05), .4, coat=.2), 5, .002, .4, (10, 1, 1))
obj('cube', 'piso', floor, (0, 5, -.05), (12, 24, .1)); obj('cube', 'teto', M('teto', (.78, .77, .74), .9), (0, 5, 3.65), (12, 24, .1))
for x0, x1 in ((-6, -3.55), (-1.45, 6)): obj('cube', 'fundo', wall, ((x0 + x1) / 2, -1.6, 1.8), (x1 - x0, .28, 3.6))
obj('cube', 'verga', wall, (-2.5, -1.6, 3.15), (2.1, .28, .9)); [obj('cube', 'batente', wood, (x, -1.6, 1.36), (.09, .34, 2.72), bevel=.01) for x in (-3.52, -1.48)]; obj('cube', 'batente', wood, (-2.5, -1.6, 2.70), (2.1, .34, .09), bevel=.01); obj('cube', 'folha', wood, (-3.50, -2.62, 1.33), (.05, 1.95, 2.62), bevel=.006)
[obj('cube', 'corredor', wall, (x, -5.2, 1.8), (.2, 7, 3.6)) for x in (-5.9, 1.2)]
obj('cube', 'frente', wall, (0, 15.9, 1.8), (12, .2, 3.6)); obj('cube', 'quadro', bump(M('lousa', (.022, .065, .05), .5), 30, .001, .3), (0, 15.77, 1.75), (5.4, .05, 1.35)); [obj('cube', 'moldura', wood, (0, 15.76, z), (5.55, .08, .07), bevel=.01) for z in (1.05, 2.46)]
obj('cube', 'direita', wall, (5.5, 7, 1.8), (.2, 18, 3.6))
for i in range(4):
    y = 1.0 + i * 4.3; obj('cube', 'pilar', wall, (5.2, y, 1.8), (.45, .45, 3.6), bevel=.02)
obj('cube', 'peitoril', wall, (-5.5, 7.1, .5), (.25, 17.1, 1.0)); obj('cube', 'verga', wall, (-5.5, 7.1, 3.35), (.25, 17.1, .55))
for i in range(6): y = -.2 + i * 3.05; obj('cube', 'montante', wall, (-5.5, max(y, -1.1), 1.95), (.22, .55, 2.4)); obj('cube', 'caixilho', steel, (-5.5, y + 1.52, 2.0), (.05, .05, 2.1)); obj('cube', 'caixilho', steel, (-5.5, y + 1.52, 2.05), (.05, 2.6, .05))
world((.62, .76, 1), 1.0); sun = bpy.data.lights.new('sol', 'SUN'); sun.energy = 7.5; sun.angle = .012; sun.color = (1, .86, .66); so = bpy.data.objects.new('sol', sun); bpy.context.collection.objects.link(so); from mathutils import Vector; so.rotation_euler = Vector((1, .34, -.52)).to_track_quat('-Z', 'Y').to_euler()
for i in range(5): softbox((-5.25, 1.3 + i * 3.05, 2.05), (0, 1.3 + i * 3.05, .7), 2.3, 85, (.86, .93, 1), size_y=2.0)
softbox((1.5, 7, 3.55), (1.5, 7, 0), 5, 70, (1, .96, .9), size_y=12); softbox((-2.4, -5, 3.4), (-2.4, -4, 0), 2.5, 60, (1, .8, .6)); softbox((HX + .3, HY + 1.0, 3.2), (HX, HY, .7), .5, 60, (1, .95, .85))
if __name__ == '__main__': shoot(SLUG, k, a)
