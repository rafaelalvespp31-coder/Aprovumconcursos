"""Placa sintética "filmada" com câmera na mão (Cycles). Grava também a verdade de campo, usada SÓ para medir o erro do rastreamento."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import bpy, math, json, numpy as np; from mathutils import Vector; from PIL import Image, ImageDraw, ImageFont, ImageFilter; from blender_scene import *
END = 120; W, H = 1280, 720; PX, PY = 2000, 1414; SW, SH = 4.2, 4.2*PY/PX
TEXT = ("Art. 5º", ["Todos são iguais perante a lei, sem distinção de qualquer", "natureza, garantindo-se aos brasileiros e aos estrangeiros", "residentes no País a inviolabilidade do direito à vida,", "à liberdade, à igualdade, à segurança e à propriedade,", "nos termos seguintes:"])
KEYS = ['vida', 'liberdade', 'igualdade', 'segurança', 'propriedade']
def paper(folder):
    """Desenha a folha impressa e devolve as caixas (px) das cinco palavras."""
    serif = '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'; bold = serif.replace('Regular', 'Bold')
    r = np.random.default_rng(3); g = r.normal(0, 1, (PY, PX)); im = Image.fromarray(np.uint8(np.clip(238+2.2*g, 0, 255))).filter(ImageFilter.GaussianBlur(.8)).convert('RGB'); d = ImageDraw.Draw(im); f = ImageFont.truetype(serif, 68); fb = ImageFont.truetype(bold, 104); box = {}
    d.text((150, 130), 'CONSTITUIÇÃO DA REPÚBLICA FEDERATIVA DO BRASIL DE 1988', font=ImageFont.truetype(serif, 36), fill=(70, 66, 62)); d.line((150, 200, PX-150, 200), fill=(90, 86, 82), width=3)
    d.text((150, 270), TEXT[0], font=fb, fill=(22, 20, 20))
    for i, l in enumerate(TEXT[1]):
        y = 450+i*128; d.text((150, y), l, font=f, fill=(26, 24, 24))
        for k in KEYS:
            j = l.find('à '+k) if k != 'vida' else l.find('à vida')
            if j >= 0: x0 = 150+f.getlength(l[:j+2]); box[k] = [x0, y, x0+f.getlength(k), y+80]
    d.text((PX-420, PY-120), 'Título II, Cap. I', font=ImageFont.truetype(serif, 34), fill=(90, 86, 82)); im.save(folder+'/paper.png'); json.dump(box, open(folder+'/words.json', 'w'), ensure_ascii=False)
if __name__ == '__main__':
    a = args(END); s = reset(w=W, h=H, end=END, samples=14, look='AgX - Medium High Contrast'); w = work('08'); paper(w)
    bpy.ops.mesh.primitive_plane_add(size=1); p = bpy.context.object; p.scale = (SW, SH, 1); p.location.z = .004; m = material('folha', rough=.8); t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(w+'/paper.png'); m.node_tree.links.new(t.outputs[0], next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']); p.data.materials.append(m)
    # mesa de madeira procedural
    wood = material('madeira', (.2, .1, .05), .38, coat=.15); n = wood.node_tree; b = next(x for x in n.nodes if x.type == 'BSDF_PRINCIPLED'); wv = n.nodes.new('ShaderNodeTexNoise'); mp = n.nodes.new('ShaderNodeMapping'); tc = n.nodes.new('ShaderNodeTexCoord'); cr = n.nodes.new('ShaderNodeValToRGB')
    mp.inputs['Scale'].default_value = (1.2, 22, 1); wv.inputs['Scale'].default_value = 1.6; wv.inputs['Detail'].default_value = 9; cr.color_ramp.elements[0].position = .35; cr.color_ramp.elements[1].position = .68; cr.color_ramp.elements[0].color = (.045, .02, .01, 1); cr.color_ramp.elements[1].color = (.20, .095, .042, 1)
    n.links.new(tc.outputs['Object'], mp.inputs[0]); n.links.new(mp.outputs[0], wv.inputs[0]); n.links.new(wv.outputs[0], cr.inputs[0]); n.links.new(cr.outputs[0], b.inputs['Base Color']); bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.data.materials.append(wood)
    # caneta sobre a mesa e livro: âncoras de escala, fora da folha
    blk = material('caneta', (.01, .01, .012), .2, coat=.5); red = material('livro', (.35, .01, .01), .5); bpy.ops.mesh.primitive_cylinder_add(radius=.055, depth=1.9, vertices=48, location=(2.75, -.5, .06), rotation=(math.pi/2, 0, .28)); bpy.context.object.data.materials.append(blk); bpy.ops.object.shade_auto_smooth()
    bpy.ops.mesh.primitive_cube_add(size=1, location=(-2.9, 2.5, .25), rotation=(0, 0, .2)); o = bpy.context.object; o.scale = (2.6, 1.7, .5); o.data.materials.append(red)
    world((.6, .7, .9), .16); softbox((-4, 5, 4.5), (0, 0, 0), 1.4, 620, (1, .9, .76)); softbox((4, -3, 5), (0, 0, 0), 3, 90, (.8, .88, 1)); cam = camera(35, 7)
    hh = lambda t, k: (math.sin(t*1.31+k*7.1)+.6*math.sin(t*2.73+k*3.7)+.3*math.sin(t*5.17+k*1.9))/1.9
    def pose(f):
        t = f/24; u = smooth((f-1)/118); q = Vector((lerp(-1.5, 1.15, u), lerp(-3.7, -3.3, u), lerp(3.5, 2.5, u)))+Vector((hh(t, 1), hh(t, 2), hh(t, 3)))*.045; return q, Vector((lerp(-.15, .12, u), lerp(-.05, -.22, u), 0))+Vector((hh(t, 4), hh(t, 5), 0))*.03, 35, .012*hh(t, 6)
    key_camera(cam, pose, range(1, END+1), focus=lambda f: (0, -.2, 0))
    from bpy_extras.object_utils import world_to_camera_view as wc
    gt = []
    for f in range(1, END+1): s.frame_set(f); gt.append([[float(v.x*W), float((1-v.y)*H)] for v in (wc(s, cam, Vector((x*SW/2, y*SH/2, .004))) for x, y in ((-1, 1), (1, 1), (1, -1), (-1, -1)))])
    json.dump(gt, open(w+'/truth.json', 'w')); go('08', a)
