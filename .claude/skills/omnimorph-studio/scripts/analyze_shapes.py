#!/usr/bin/env python3
"""Análise geométrica de origem e destino, com ranking de métodos explicado.
  python analyze_shapes.py glyph:S dragao.png --font Inter-Bold.otf [--overlay analise.png]
A leitura é só da SILHUETA. Material, luz, anatomia e significado quem lê é o Claude, olhando a imagem."""
import argparse, json, os, sys
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol

ap = argparse.ArgumentParser()
ap.add_argument("source")
ap.add_argument("target")
ap.add_argument("--font")
ap.add_argument("--overlay")
a = ap.parse_args()


def measure(spec):
    m = ol.load_shape(spec, a.font, 320)
    cs = [c for c in ol.contours(m) if abs(ol.area(c)) > 0.0008 * m.size]
    big = np.sign(ol.area(cs[0]))
    outer = [c for c in cs if np.sign(ol.area(c)) == big]
    st = ol.strands(m)
    ys, xs = np.nonzero(m)
    size = max(np.ptp(xs), np.ptp(ys))
    ln = lambda s: float(np.linalg.norm(np.diff(s["path"], axis=0), axis=1).sum())
    ends = []
    for s in st:
        p = s["path"]
        for e, i in ((p[0], 1), (p[-1], -2)):
            other = [np.linalg.norm(q["path"] - e, axis=1).min() for q in st if q is not s]
            if not s["closed"] and (not other or min(other) > s["half"].mean()):
                ends.append([round(float((e[0] - xs.min()) / size), 2), round(float((e[1] - ys.min()) / size), 2)])
    slender = sum(ln(s) for s in st) / (2 * np.mean(np.concatenate([s["half"] for s in st]))) if st else 0
    pr = sum(np.linalg.norm(c - np.roll(c, 1, 0), axis=1).sum() for c in cs)
    return m, st, {"proporcao_l_a": round(float(np.ptp(xs) / np.ptp(ys)), 2), "componentes": len(outer), "furos": len(cs) - len(outer),
                   "tracos": len(st), "pontas_livres_xy": ends, "esbeltez": round(float(slender), 1),
                   "compacidade": round(float(4 * np.pi * m.sum() / pr ** 2), 2), "area_na_caixa": round(float(m.sum() / (np.ptp(xs) * np.ptp(ys))), 2)}


ma, sa, A = measure(a.source)
mb, sb, B = measure(a.target)
same = ol.iou(ma, mb)
topo = abs(A["componentes"] - B["componentes"]) + abs(A["furos"] - B["furos"])
few = lambda s: s["tracos"] <= 6 and s["esbeltez"] >= 3
score = {
    "contour": (3 * same + 2 * (topo == 0) + 2 * (topo == 0 and same > 0.4) - 0.7 * topo, f"silhuetas {same:.0%} coincidentes, diferença topológica {topo}"),
    "strand": (3.2 * few(A) + 0.8 * (few(B) or len(B["pontas_livres_xy"]) >= 3) + (A["componentes"] == B["componentes"]) - 0.6 * (A["componentes"] > 1),
               f"origem com {A['tracos']} traço(s), destino com {len(B['pontas_livres_xy'])} ponta(s) livre(s): "
               + ("dá para mapear traço em anatomia" if few(A) else "origem é massa, não traço")),
    "volumetric": (1.5 + 1.2 * (topo > 0) + 1.0 * (not few(A)), "campo de distância aceita qualquer topologia; perde detalhe de superfície"),
    "particles": (0.8 + 0.45 * abs(A["componentes"] - B["componentes"]) + 0.8 * (same < 0.35),
                  "só vence quando as peças se multiplicam ou não há estrutura em comum"),
}
rank = sorted(score.items(), key=lambda kv: -kv[1][0])
print(json.dumps({"origem": A, "destino": B, "sobreposicao_iou": round(same, 2),
                  "metodos": [{"metodo": k, "nota": round(v[0], 2), "por_que": v[1]} for k, v in rank],
                  "aviso": "Nota puramente geométrica. mechanical, liquid e environment dependem de material e narrativa: decida em references/morphing-techniques.md."},
                 ensure_ascii=False, indent=1))
if a.overlay:
    W = Image.new("RGB", (ma.shape[1] + mb.shape[1] + 20, max(ma.shape[0], mb.shape[0])), (18, 20, 26))
    x = 0
    for m, st in ((ma, sa), (mb, sb)):
        im = Image.fromarray((m * 95).astype(np.uint8)).convert("RGB")
        d = ImageDraw.Draw(im)
        for i, s in enumerate(st):
            col = [(255, 120, 40), (60, 200, 255), (140, 255, 120), (255, 90, 200), (255, 230, 70)][i % 5]
            d.line([tuple(p) for p in s["path"]], fill=col, width=3)
            d.ellipse([*(s["path"][0] - 5), *(s["path"][0] + 5)], fill=(255, 255, 255))
        W.paste(im, (x, 0))
        x += m.shape[1] + 20
    W.save(a.overlay)
