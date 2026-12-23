#!/usr/bin/env python3
"""Engenharia reversa mensurável de um vídeo de referência.
uso: reference.py ref.mp4 [--out dir]
Mede: planos e cortes, movimento global de câmera por plano, paleta, luminância, ritmo, ataques de áudio e
sincronia corte-som. Não interpreta conceito nem tipografia: isso é leitura visual da folha de quadros."""
import argparse, json, os, subprocess, numpy as np, cv2
from PIL import Image, ImageDraw
p = argparse.ArgumentParser(); p.add_argument('video'); p.add_argument('--out', default='.'); a = p.parse_args(); os.makedirs(a.out, exist_ok=True)
c = cv2.VideoCapture(a.video); fps = c.get(5); W, H = int(c.get(3)), int(c.get(4)); w = 384; h = round(w*H/W/2)*2; F = []
while True:
    ok, f = c.read()
    if not ok: break
    F.append(cv2.resize(f, (w, h), interpolation=cv2.INTER_AREA))
n = len(F); G = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in F]
def hist(f): x = cv2.calcHist([cv2.cvtColor(f, cv2.COLOR_BGR2HSV)], [0, 1, 2], None, [12, 6, 8], [0, 180, 0, 256, 0, 256]); return cv2.normalize(x, x, 1, 0, cv2.NORM_L1)
hs = [hist(f) for f in F]; dh = np.array([0]+[cv2.compareHist(hs[i-1], hs[i], cv2.HISTCMP_BHATTACHARYYA) for i in range(1, n)]); dp = np.array([0]+[float(cv2.absdiff(G[i-1], G[i]).mean()) for i in range(1, n)])
cuts = [i for i in range(1, n) if dh[i] > .28 and dh[i] > 3*np.median(dh[max(0, i-6):i+7])+.05 and dp[i] > 3*np.median(dp[max(0, i-6):i+7])]
def cam(i, j):
    """Movimento global por quadro (similaridade robusta sobre pontos rastreados). dx>0: a imagem anda para a direita."""
    R = []; st = max(1, round(fps/12))
    for k in range(i, j-st, st):
        q = cv2.goodFeaturesToTrack(G[k], 220, .01, 8)
        if q is None or len(q) < 12: continue
        r, s, _ = cv2.calcOpticalFlowPyrLK(G[k], G[k+st], q, None); s = s.ravel() == 1
        if s.sum() < 12: continue
        M, inl = cv2.estimateAffinePartial2D(q[s], r[s], ransacReprojThreshold=1.5)
        if M is None: continue
        z = np.hypot(M[0, 0], M[1, 0]); ctr = M@[w/2, h/2, 1]-[w/2, h/2]; R.append([ctr[0]/w/st*fps, ctr[1]/h/st*fps, (z-1)/st*fps, np.degrees(np.arctan2(M[1, 0], M[0, 0]))/st*fps, inl.mean()])
    if not R: return dict(tipo='sem textura rastreável')
    R = np.array(R); m = np.median(R, 0); t = []
    if abs(m[2]) > .03: t.append('aproximação' if m[2] > 0 else 'afastamento')
    if abs(m[0]) > .03: t.append('câmera para a '+('esquerda' if m[0] > 0 else 'direita'))
    if abs(m[1]) > .03: t.append('câmera para '+('cima' if m[1] > 0 else 'baixo'))
    if abs(m[3]) > 3: t.append('rotação')
    return dict(tipo=' + '.join(t) or 'fixa ou muito lenta', larguras_por_s=round(m[0], 3), alturas_por_s=round(m[1], 3), zoom_por_s=round(m[2], 3), graus_por_s=round(m[3], 1), coerencia=round(float(R[:, 4].mean()), 2))
def palette(fs, k=5):
    X = np.float32(np.concatenate([cv2.cvtColor(f, cv2.COLOR_BGR2LAB).reshape(-1, 3)[::23] for f in fs])); cv2.setRNGSeed(1); _, l, C = cv2.kmeans(X, k, None, (3, 20, .5), 2, cv2.KMEANS_PP_CENTERS); o = np.bincount(l.ravel(), minlength=k)/len(l); rgb = cv2.cvtColor(np.uint8(C)[None], cv2.COLOR_LAB2RGB)[0]; return [('#%02x%02x%02x' % tuple(int(v) for v in rgb[i]), round(float(o[i]), 2)) for i in np.argsort(-o)]
B = [0]+cuts+[n]; shots = []
for i, j in zip(B, B[1:]): shots.append(dict(inicio=round(i/fps, 2), fim=round(j/fps, 2), duracao=round((j-i)/fps, 2), camera=cam(i, j), paleta=palette(F[i:j:max(1, (j-i)//5)]), luminancia_media=round(float(np.mean([g.mean() for g in G[i:j]]))/255, 2), movimento_medio=round(float(dp[i+1:j].mean()) if j-i > 1 else 0, 2)))
rep = dict(arquivo=os.path.basename(a.video), formato=f'{W}x{H} @ {fps:.2f}', duracao=round(n/fps, 2), planos=shots, cortes_s=[round(x/fps, 2) for x in cuts], plano_medio_s=round(n/fps/len(shots), 2))
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', a.video, '-ac', '1', '-ar', '22050', '-f', 's16le', '-'], capture_output=True).stdout
if len(raw) > 22050:
    x = np.frombuffer(raw, '<i2')/32768; hop = 256; S = np.abs(np.array([np.fft.rfft(x[k:k+1024]*np.hanning(1024)) for k in range(0, len(x)-1024, hop)])); fl = np.r_[0, np.maximum(0, np.diff(np.log1p(20*S), axis=0)).sum(1)]
    on = [i for i in range(3, len(fl)-3) if fl[i] == fl[i-3:i+4].max() and fl[i] > np.median(fl[max(0, i-40):i+40])+1.6*fl.std()]; t = [round(i*hop/22050, 2) for i in on]
    near = [min((abs(k/fps-y) for y in t), default=9) for k in cuts]; rep['audio'] = dict(ataques=len(t), ataques_s=t[:80], ataques_por_s=round(len(t)/(n/fps), 2), cortes_no_som_pct=round(100*float(np.mean([d < .08 for d in near])), 0) if cuts else None)
else: rep['audio'] = None
rep['limites'] = 'Movimento medido em 2D: dolly e zoom óptico não se distinguem só por esta medida; confira a paralaxe nos quadros. Dissoluções longas não são detectadas como corte.'
nm = os.path.splitext(os.path.basename(a.video))[0]; json.dump(rep, open(f'{a.out}/{nm}.reference.json', 'w'), ensure_ascii=False, indent=1)
im = Image.new('RGB', (4*(w//2+4)+96, len(shots)*(h//2+4)), (40, 40, 40)); d = ImageDraw.Draw(im)           # um plano por linha: início, 1/3, 2/3, fim
for r, (i, j) in enumerate(zip(B, B[1:])):
    d.text((6, r*(h//2+4)+6), f'{r+1}  {i/fps:.2f}s', fill='white')
    for q, k in enumerate(np.linspace(i, j-1, 4).astype(int)): im.paste(Image.fromarray(F[k][:, :, ::-1]).resize((w//2, h//2)), (96+q*(w//2+4), r*(h//2+4)))
im.save(f'{a.out}/{nm}.shots.jpg', quality=88); print(json.dumps({k: v for k, v in rep.items() if k != 'planos'}, ensure_ascii=False)); [print(s['inicio'], s['fim'], s['camera'], s['paleta'][:3]) for s in shots]
