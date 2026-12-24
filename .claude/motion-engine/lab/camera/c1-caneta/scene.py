"""C1 · Aproximação extrema. Da caneta exigida no edital à esfera de 0,7 mm que escreve. Só DOLLY: a focal não muda e nada é ampliado."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *; import bpy; from blender_scene import reset, world, material, softbox; from PIL import Image, ImageDraw, ImageFont
SLUG = 'c1-caneta'; END = 120; a = args(END); s = reset(end=END, samples=20, blur=.5, look='AgX - Medium High Contrast'); s.cycles.max_bounces = 10; s.cycles.transmission_bounces = 10
# ---- plano de câmera (metros; a esfera está na origem, a caneta se estende em +x)
fps = 24; t = np.arange(END) / fps; R = .00035; rate = [(0, 0), (.9, .10), (2.2, 1.), (3.1, .85), (4.75, 0)]; u = progress(rate, t)
d = loglerp(.40, .0046, u)                                            # 87x mais perto, em log: a aproximação parece constante
az = np.radians(lerp(-62, -128, quintic(u))); el = np.radians(lerp(52, 17, quintic(u * 1.05))); pos = d[:, None] * np.stack([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)], -1)
mid = np.array([.050, 0, 0]); w = 1 - quintic(u / .62); subj = mid * w[:, None]      # começa olhando o corpo, termina na esfera
k = Track(SLUG, fps, pos, subj, focal=60, fstop=60e-3 / (.030 * d), subject=subj, declared=['dolly', 'orbita', 'panoramica', 'lateral'], intent='o edital exige uma caneta; a prova inteira passa por uma esfera de 0,7 mm').save(folder(SLUG) + '/track.json')
# ---- objetos
H = .0052; metal = bump(material('latao', (.86, .70, .42), .22, metal=1.), 2600, .00002, .7, (.02, .02, 1)); steel = bump(material('esfera', (.62, .63, .66), .16, metal=1.), 5200, .000009, .6, detail=10, rough=(.08, .38)); ink = material('tinta', (.004, .004, .006), .12, coat=.6)
clear = material('acrilico', (.97, .985, 1), .03, transmission=1., ior=1.49); tube = material('tubo', (.92, .94, .95), .2, transmission=.7, ior=1.4); black = material('tampa', (.008, .008, .01), .28, coat=.3)
rx = (0, math.pi / 2, 0)                                              # eixo da caneta = +x
bpy.ops.mesh.primitive_uv_sphere_add(radius=R, segments=128, ring_count=64); ball = bpy.context.object; ball.data.materials.append(steel); bpy.ops.object.shade_smooth()
nt = steel.node_tree; tc, nz, rp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeTexNoise'), nt.nodes.new('ShaderNodeValToRGB')       # tinta que sobrou da última letra
nz.inputs['Scale'].default_value = 3400; nz.inputs['Detail'].default_value = 8; nz.inputs['Distortion'].default_value = 1.2; rp.color_ramp.elements[0].position = .53; rp.color_ramp.elements[1].position = .56; nt.links.new(tc.outputs['Object'], nz.inputs[0]); nt.links.new(nz.outputs[0], rp.inputs[0])
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs[6].default_value = (.62, .63, .66, 1); mx.inputs[7].default_value = (.004, .004, .007, 1); nt.links.new(rp.outputs[0], mx.inputs[0]); nt.links.new(mx.outputs[2], bsdf(steel).inputs['Base Color'])
inv = nt.nodes.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; nt.links.new(rp.outputs[0], inv.inputs[1]); nt.links.new(inv.outputs[0], bsdf(steel).inputs['Metallic'])
lathe('bico', [(.00026, .00018), (.00031, .00007), (.000352, .00006), (.00040, .00012), (.00046, .0004), (.00056, .0011), (.00075, .0022), (.00078, .0023), (.00078, .0026), (.00115, .0040), (.00118, .0060), (.00150, .0061), (.00152, .0080)], metal, rot=rx, n=160)
lathe('filme', [(.00034, .000085), (.000356, .00004), (.000362, .00005), (.000357, .000075)], ink, rot=rx, n=160)   # anel de tinta entre esfera e soquete
lathe('cone', [(.00155, .0072), (.0021, .0080), (.0034, .0150), (.0038, .0200), (.0038, .0215)], black, rot=rx)
bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=.0045, depth=.118, location=(.080, 0, 0), rotation=(0, math.pi / 2, 0)); b = bpy.context.object; b.data.materials.append(clear); m = b.modifiers.new('b', 'BEVEL'); m.width = .0006; m.segments = 4; bpy.ops.object.shade_auto_smooth()
lathe('furo', [(.0028, .0212), (.0028, .1385)], clear, rot=rx); lathe('refil', [(0, .008), (.0013, .008), (.0013, .124), (0, .124)], ink, rot=rx); lathe('refil2', [(.0017, .0165), (.0017, .131)], tube, rot=rx)
lathe('tampinha', [(0, .1375), (.0043, .1375), (.0045, .138), (.0045, .1455), (.0039, .1465), (0, .1466)], black, rot=rx)
# folha: cartão-resposta impresso em textura; fibras por relevo procedural
def sheet(path, W=2600, HH=1800):
    im = Image.new('RGB', (W, HH), (243, 241, 236)); g = ImageDraw.Draw(im); f = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 30); red = (196, 58, 44); r = np.random.default_rng(4)
    for c in range(4):
        for l in range(16):
            x0, y = 130 + c * 610, 90 + l * 106; g.text((x0, y), f'{c * 16 + l + 1:02d}', font=f, fill=red, anchor='lm')
            for j in range(5):
                x = x0 + 110 + j * 84; g.ellipse((x - 31, y - 31, x + 31, y + 31), outline=red, width=5); g.text((x, y), 'ABCDE'[j], font=f, fill=red, anchor='mm')
            j = int(r.integers(0, 5)); x = x0 + 110 + j * 84
            if c * 16 + l < 21: g.ellipse((x - 30, y - 30, x + 30, y + 30), fill=(20, 20, 26))
    im.save(path)
p = work(SLUG) + '/sheet.png'; sheet(p); pm = bump(image_mat('folha', p, .75), 900, .00006, .55, (1, .35, 1)); f = obj('plane', 'folha', pm, (.055, .01, -H), (.26, .18, 1), size=1); f.rotation_euler[2] = .12
desk = bump(material('mesa', (.10, .055, .03), .42, coat=.2), 60, .0006, .5, (.15, 3, 1)); obj('plane', 'mesa', desk, (0, 0, -H - .0006), (3, 3, 1), size=1)
world((.55, .62, .75), .10); softbox((-.28, .30, .34), (0, 0, 0), .22, 9, (1, .93, .84)); softbox((.25, -.45, .30), (.05, 0, 0), .30, 3.2, (.8, .88, 1)); softbox((-.05, .05, .5), (.05, 0, 0), .10, 2.2)
softbox((-.030, -.012, .022), (0, 0, 0), .016, .010, (1, .97, .92))    # luz de bico: refletida na esfera, dá a forma no plano final
if __name__ == '__main__': shoot(SLUG, k, a)
