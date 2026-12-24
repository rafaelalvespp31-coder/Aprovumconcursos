"""C2 · Órbita de 360°. O tempo pesa tanto quanto os livros; numa volta completa a balança vira uma só e se abre de novo.
É a CÂMERA que gira: objeto, luz e sombra ficam parados, e as colunas do fundo passam em paralaxe."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; import bpy; from blender_scene import reset, world, material, softbox
SLUG = 'c2-balanca'; END = 144; a = args(END); s = reset(end=END, samples=14, blur=.5, look='AgX - Medium High Contrast')
fps = 24; ph = np.arange(END) / END; C = np.array([0, 0, .335]); az = -70 + 360 * ph; el = 13 - 9 * np.cos(4 * np.pi * (ph - 70 / 360) ); rad = 1.42 - .16 * np.cos(4 * np.pi * (ph - 70 / 360))
pos = orbit(C, rad, az, el)                                          # duas "respirações" por volta: perto e baixo de perfil, alto e afastado de frente
k = Track(SLUG, fps, pos, C, focal=48, fstop=3.2, subject=C, declared=['orbita', 'dolly'], loop=True, intent='de perfil os dois pratos se alinham e viram um: livros e tempo são o mesmo peso').save(folder(SLUG) + '/track.json')
brass = bump(material('latao', (.83, .58, .25), .24, metal=1.), 40, .0006, .12, rough=(.16, .34)); dark = material('ebano', (.02, .013, .01), .3, coat=.5); stone = bump(material('pedra', (.56, .53, .48), .62), 9, .004, .5); glass = material('vidro', (1, 1, 1), .02, transmission=1., ior=1.46); sand = bump(material('areia', (.75, .10, .05), .8), 700, .0008, .8)
lathe('base', [(0, 0), (.115, 0), (.118, .004), (.118, .012), (.108, .018), (.090, .022), (.085, .030), (.050, .040), (.026, .052), (.016, .075), (.0125, .11), (.0118, .30), (.016, .310), (.018, .318), (.012, .328), (.011, .47), (.017, .478), (.019, .487), (.012, .50), (.006, .512), (.0055, .52), (.009, .528), (.0095, .537), (.006, .546), (0, .549)], brass, loc=(0, 0, .02))
lathe('plinto', [(0, 0), (.16, 0), (.163, .003), (.163, .017), (.158, .02), (0, .02)], dark); L = .215; ZB = .50
bm = obj('cube', 'travessao', brass, (0, 0, ZB), (.44, .012, .016), bevel=.003); lathe('fulcro', [(0, -.014), (.017, -.014), (.019, -.011), (.019, .011), (.017, .014), (0, .014)], brass, (0, 0, ZB), (math.pi / 2, 0, 0))
def rod(p, q, r, mat, name='haste'):
    p, q = np.array(p, float), np.array(q, float); v = q - p; from mathutils import Vector; o = obj('cylinder', name, mat, tuple((p + q) / 2), radius=r, depth=float(np.linalg.norm(v)), vertices=12); o.rotation_euler = Vector(v).to_track_quat('Z', 'Y').to_euler(); return o
ZP = .185
for sx in (-1, 1):
    x = sx * L; lathe('gancho', [(0, -.012), (.006, -.012), (.008, 0), (.006, .012), (0, .012)], brass, (x, 0, ZB - .016)); lathe('prato', [(0, 0), (.045, .001), (.078, .008), (.0925, .020), (.0955, .021), (.0955, .0235), (.092, .0235), (.076, .0115), (.044, .0045), (0, .0035)], brass, (x, 0, ZP))
    for i in range(3): g = 2 * math.pi * i / 3 + .5; rod((x, 0, ZB - .026), (x + .093 * math.cos(g), .093 * math.sin(g), ZP + .022), .0011, brass)
z = ZP + .0045                                                        # livros (sem título) num prato, ampulheta no outro: mesma altura, travessão nivelado
paper = bump(material('papel', (.86, .82, .73), .8), 60, .0008, .6, (.2, .2, 14))
for i, (w, h, th, c, g) in enumerate((((.112, .080, .024, (.035, .055, .10), .10)), (.104, .076, .020, (.42, .035, .02), -.16), (.096, .070, .026, (.06, .10, .075), .22))):
    cv = bump(material(f'capa{i}', c, .5, coat=.1), 260, .0004, .5); parts = [obj('cube', 'miolo', paper, (0, 0, th / 2), (w - .006, h - .006, th - .005)), obj('cube', 'capa', cv, (0, 0, .0013), (w, h, .0026), bevel=.0008), obj('cube', 'capa', cv, (0, 0, th - .0013), (w, h, .0026), bevel=.0008), obj('cube', 'lombada', cv, (-w / 2 + .0013, 0, th / 2), (.0032, h, th), bevel=.0012)]
    e = bpy.data.objects.new('livro', None); bpy.context.collection.objects.link(e); e.location = (-L, 0, z); e.rotation_euler = (0, 0, g)
    for o in parts: o.parent = e
    z += th + .0002
hx = L; hz = ZP + .0045
for q in (0, .098): lathe('disco', [(0, 0), (.031, 0), (.033, .002), (.033, .006), (.031, .008), (0, .008)], dark, (hx, 0, hz + q))
for i in range(3): g = 2 * math.pi * i / 3; rod((hx + .028 * math.cos(g), .028 * math.sin(g), hz + .006), (hx + .028 * math.cos(g), .028 * math.sin(g), hz + .100), .0022, brass, 'coluna')
bulb = [(0, .0), (.012, .001), (.020, .008), (.0225, .020), (.018, .033), (.007, .042), (.0024, .045), (.007, .048), (.018, .057), (.0225, .070), (.020, .082), (.012, .089), (0, .090)]; lathe('ampola', [(r, z_ + .008) for r, z_ in bulb], glass, (hx, 0, hz)); lathe('areia baixo', [(0, .0095), (.011, .0098), (.0185, .016), (.0205, .024), (.012, .031), (0, .037)], sand, (hx, 0, hz)); lathe('areia cima', [(0, .0535), (.0055, .0565), (.0165, .0655), (.0195, .071), (.010, .069), (0, .067)], sand, (hx, 0, hz))
top = obj('cylinder', 'mesa', bump(material('nogueira', (.16, .075, .035), .33, coat=.35), 5, .002, .35, (1, 14, 1)), (0, 0, -.03), radius=.62, depth=.06, vertices=160, bevel=.012)
for i in range(14):                                                    # rotunda: colunas e portas alternadas dão paralaxe e provam que é a câmera que anda
    g = 2 * math.pi * i / 14; x, y = 3.3 * math.cos(g), 3.3 * math.sin(g); lathe('coluna', [(0, 0), (.27, 0), (.27, .10), (.22, .14), (.20, .20), (.175, .26), (.165, 1.6), (.150, 3.0), (0, 3.0)], stone, (x, y, -1.1), n=40)
fl = obj('plane', 'piso', bump(material('piso', (.12, .115, .11), .22, coat=.2), 3, .001, .2), (0, 0, -1.1), (16, 16, 1), size=1); wall = lathe('parede', [(5.2, 0), (5.2, 4)], bump(material('parede', (.17, .14, .115), .8), 4, .01, .4), (0, 0, -1.1), n=128)
for i in range(7): g = 2 * math.pi * (i * 2 + .5) / 14; softbox((4.9 * math.cos(g), 4.9 * math.sin(g), .1), (0, 0, .2), .5, 60, (1, .62, .32), size_y=2.2)
world((.35, .45, .65), .06); softbox((-1.3, -1.5, 2.3), (0, 0, .3), .7, 62, (1, .93, .82)); softbox((1.6, 1.5, 1.6), (0, 0, .3), .5, 34, (.72, .84, 1))
if __name__ == '__main__': shoot(SLUG, k, a)
