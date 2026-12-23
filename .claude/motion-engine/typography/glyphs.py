"""Texto -> máscara ou contorno vetorial, a partir de arquivos de fonte (woff2/ttf/otf)."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def mask(text, font, w, h, size=None, width=.8, center=(.5, .5), tracking=0.):
    """Máscara float 0-1 de `text` centrada; sem `size`, ajusta à fração `width` da largura. tracking em em."""
    def adv(f): return sum(f.getlength(c) for c in text) + tracking * f.size * (len(text) - 1)
    if size is None: size = int(200 * width * w / adv(ImageFont.truetype(font, 200)))
    f = ImageFont.truetype(font, size); im = Image.new('L', (w, h)); d = ImageDraw.Draw(im)
    box = f.getbbox(text); x = center[0] * w - adv(f) / 2; y = center[1] * h - (box[1] + box[3]) / 2
    for c in text: d.text((x, y), c, font=f, fill=255); x += f.getlength(c) + tracking * size
    return np.asarray(im, np.float32) / 255


def woff2_to_ttf(src, dst):
    """O Blender e o Pillow leem ttf; fontes do app estão em woff2 (requer brotli)."""
    from fontTools.ttLib import TTFont
    f = TTFont(src); f.flavor = None; f.save(dst); return dst


def outlines(text, font, steps=12):
    """Lista de contornos fechados (N,2) em unidades de em, com avanço aplicado."""
    from fontTools.ttLib import TTFont
    from fontTools.pens.recordingPen import DecomposingRecordingPen
    f = TTFont(font); gs = f.getGlyphSet(); cm = f.getBestCmap(); upm = f['head'].unitsPerEm; out = []; x0 = 0
    for ch in text:
        g = gs[cm[ord(ch)]]; pen = DecomposingRecordingPen(gs); g.draw(pen); cur = []
        for op, a in pen.value:
            if op == 'moveTo': cur = [a[0]]
            elif op == 'lineTo': cur.append(a[0])
            elif op == 'curveTo':
                p0, (p1, p2, p3) = cur[-1], a
                cur += [tuple((1-t)**3*p0[i]+3*(1-t)**2*t*p1[i]+3*(1-t)*t*t*p2[i]+t**3*p3[i] for i in (0, 1)) for t in np.linspace(0, 1, steps + 1)[1:]]
            elif op == 'qCurveTo':
                pts = list(a); p0 = cur[-1]
                for k in range(len(pts) - 1):
                    c = pts[k]; e = pts[k + 1] if k == len(pts) - 2 else tuple((c[i] + pts[k + 1][i]) / 2 for i in (0, 1))
                    cur += [tuple((1-t)**2*p0[i]+2*(1-t)*t*c[i]+t*t*e[i] for i in (0, 1)) for t in np.linspace(0, 1, steps + 1)[1:]]; p0 = e
            elif op in ('closePath', 'endPath') and cur: out.append((np.array(cur + [cur[0]], float) + [x0, 0]) / upm); cur = []
        x0 += g.width
    return out
