#!/usr/bin/env python3
"""Auditoria técnica de quadros renderizados (qualquer motor ou vídeo de IA extraído em PNG).
  python audit_frames.py quadros [--source glyph:S --font F.otf] [--target ref.png] [--sheet folha.jpg]
Mede o que dá para medir: continuidade, saltos, congelamento, quadros mortos, assinatura de cross-dissolve,
fidelidade de silhueta e proximidade da borda. Beleza e reconhecimento quem julga é o Claude, olhando a folha."""
import argparse, glob, json, os, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import omnilib as ol

ap = argparse.ArgumentParser()
ap.add_argument("frames")
ap.add_argument("--source")
ap.add_argument("--target")
ap.add_argument("--font")
ap.add_argument("--on-twos", action="store_true", help="animação em 12 desenhos por segundo de propósito")
ap.add_argument("--sheet")
ap.add_argument("--cols", type=int, default=4)
ap.add_argument("--count", type=int, default=16)
a = ap.parse_args()
fs = sorted(glob.glob(os.path.join(a.frames, "*.png")))
if len(fs) < 3:
    sys.exit("menos de 3 quadros PNG em " + a.frames)
im0 = Image.open(fs[0])
twos = a.on_twos and len(fs) > 6
if twos:  # cada desenho dura 2 quadros por estilo: audita os desenhos, não as repetições
    fs = fs[::2]
W = 192
size = (W, max(1, round(W * im0.height / im0.width)))
F, bad = [], []
for f in fs:
    im = Image.open(f)
    if im.size != im0.size:
        bad.append(os.path.basename(f))
    F.append(np.asarray(im.convert("RGB").resize(size, Image.BILINEAR), np.float32) / 255)
F = np.stack(F)
n = len(F)
out, issues = {"desenhos" if twos else "quadros": n, "resolucao": list(im0.size)}, []
if bad:
    issues.append(f"resolução diferente em {bad[:5]}")
nums = [int("".join(c for c in os.path.basename(f) if c.isdigit()) or 0) for f in fs]
gaps = [i for i, j in zip(nums, nums[1:]) if j != i + 1 + twos]
if gaps:
    issues.append(f"sequência com lacunas após {gaps[:5]}: métricas de continuidade não valem")
d = np.abs(np.diff(F, axis=0)).mean((1, 2, 3)) * 100
loc = np.array([np.median(d[max(0, i - 4):i + 5]) for i in range(n - 1)])
spike = [int(i + 1) for i in range(n - 1) if d[i] > 3 * loc[i] + 0.4]
out["movimento_medio_%"], out["movimento_max_%"] = round(float(d.mean()), 2), round(float(d.max()), 2)
out["saltos_nos_quadros"] = spike
if spike:
    issues.append(f"descontinuidade em {spike[:8]}: confira se é corte ou impacto intencional")
if n > 6 and not gaps:  # cintilação: um quadro difere da média dos vizinhos embora os vizinhos concordem entre si
    B = np.stack([np.asarray(Image.fromarray((f * 255).astype(np.uint8)).convert("L").resize((16, 9), Image.BOX), np.float32) for f in F]) / 2.55
    res, mv = np.abs(B[1:-1] - (B[:-2] + B[2:]) / 2), np.abs(B[2:] - B[:-2])
    bad_ = (res > 0.8) & (mv < 0.6 * res)
    w = min(12, len(bad_))  # objeto que cruza a tela marca o bloco uma vez; cintilação insiste
    rep = np.stack([bad_[i:i + w].sum(0) for i in range(len(bad_) - w + 1)]).max(0) >= max(3, w // 4)
    out["cintilacao_%_da_tela"] = round(100 * float(rep.mean()), 1)
    if rep.mean() > 0.03 and not twos:  # traço que respira é o estilo da animação em dois
        issues.append(f"cintilação em {100 * rep.mean():.0f}% da tela; piores quadros {[int(i) + 1 for i in np.argsort(-bad_.mean((1, 2)))[:5]]}: mais amostras, brilho pequeno demais, ou objeto muito rápido cruzando (confira)")
    acc = np.abs(np.diff(d))
    out["ritmo_irregular"] = round(float(np.median(acc) / max(np.median(d), 1e-6)), 2)  # perto de 0 é fluido; acima de 0,5 o movimento engasga
    if out["ritmo_irregular"] > 0.5 and d.mean() > 0.2:
        issues.append("o movimento alterna quadro rápido e quadro lento: taxa convertida, quadros repetidos ou interpolação ruim (se é animação em dois por estilo, use --on-twos)")
act = np.nonzero(d > max(0.05, 0.1 * d.max()))[0]
if len(act):
    run = best = where = 0
    for i in range(act[0], act[-1] + 1):
        run = run + 1 if d[i] < 0.01 else 0
        if run > best:
            best, where = run, i
    if best >= 4:
        issues.append(f"{best} quadros congelados no meio da ação, até o quadro {where}")
std = F.std((1, 2, 3))
dead = [int(i) for i in np.nonzero(std < 0.01)[0]]
if dead:
    issues.append(f"quadros sem conteúdo: {dead[:8]}")
# cross-dissolve: o quadro do meio é combinação linear do primeiro e do último
x, y = F[0].ravel() - F[0].mean(), F[-1].ravel() - F[-1].mean()
if np.corrcoef(x, y)[0, 1] < 0.9:
    hits = 0
    for i in range(1, n - 1):
        z = F[i].ravel() - F[i].mean()
        w, *_ = np.linalg.lstsq(np.stack([x, y], 1), z, rcond=None)
        r2 = 1 - ((z - w[0] * x - w[1] * y) ** 2).sum() / max((z ** 2).sum(), 1e-9)
        hits += r2 > 0.97 and min(w) > 0.12
    out["quadros_com_assinatura_de_dissolve"] = int(hits)
    if hits >= 3:
        issues.append(f"{hits} quadros são mera mistura de origem e destino: é cross-dissolve, não transformação")


def sil(i):
    """Sujeito = o que difere do fundo estimado pelas colunas laterais, linha a linha."""
    g = np.asarray(Image.open(fs[i]).convert("RGB").resize((480, round(480 * im0.height / im0.width))), float)
    bg = np.linspace(0, 1, 480)[None, :, None] * g[:, -8:].mean(1, keepdims=True) + (1 - np.linspace(0, 1, 480)[None, :, None]) * g[:, :8].mean(1, keepdims=True)
    e = np.abs(g - bg).sum(-1)
    return e > max(30, ol.otsu(np.clip(e / e.max() * 255, 0, 255)) / 255 * e.max() * 0.8)


for key, spec, i in (("origem", a.source, 0), ("destino", a.target, -1)):
    if spec:
        side = np.asarray(Image.open(fs[i]).convert("RGB").resize((64, 64)), float)[:, [0, 1, 62, 63]]
        if side.std((0, 1)).max() > 6:  # chão, horizonte ou luz no fundo: a extração automática mentiria
            out[f"iou_{key}"] = "não medido: fundo não uniforme, compare a olho"
            continue
        v = ol.iou(sil(i), ol.load_shape(spec, a.font))
        out[f"iou_{key}"] = round(v, 3)
        if v < 0.8:
            issues.append(f"{key}: silhueta coincide {v:.0%} com a referência (sombra e perspectiva também reduzem o valor; confira a olho)")
if a.sheet:
    idx = np.unique(np.linspace(0, n - 1, a.count).round().astype(int))
    tw = 480
    th = round(tw * im0.height / im0.width)
    rows = -(-len(idx) // a.cols)
    S = Image.new("RGB", (a.cols * (tw + 4), rows * (th + 4)), (40, 40, 40))
    for k, i in enumerate(idx):
        S.paste(Image.open(fs[i]).convert("RGB").resize((tw, th), Image.LANCZOS), ((k % a.cols) * (tw + 4), (k // a.cols) * (th + 4)))
    S.save(a.sheet, quality=90)
    out["folha"] = {"arquivo": a.sheet, "quadros": [int(i) for i in idx]}
out["pendencias"] = issues
print(json.dumps(out, ensure_ascii=False, indent=1))
sys.exit(bool(issues))
