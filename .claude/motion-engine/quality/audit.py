#!/usr/bin/env python3
"""Auditoria objetiva de um vídeo renderizado. Mede; não dá nota.
uso: audit.py video.mp4 [--out dir] [--loop] [--sheet 12]
Gera <nome>.audit.json e <nome>.sheet.jpg (folha de contato)."""
import argparse, json, os, re, subprocess
import numpy as np
from PIL import Image

p = argparse.ArgumentParser(); p.add_argument('video'); p.add_argument('--out', default=None)
p.add_argument('--loop', action='store_true', help='confere também a emenda fim->início'); p.add_argument('--sheet', type=int, default=12)
a = p.parse_args(); v = a.video; out = a.out or os.path.dirname(v) or '.'; os.makedirs(out, exist_ok=True)
name = os.path.splitext(os.path.basename(v))[0]
info = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', v]))
vs = next(s for s in info['streams'] if s['codec_type'] == 'video'); au = next((s for s in info['streams'] if s['codec_type'] == 'audio'), None)
W, H = vs['width'], vs['height']; fps = eval(vs['avg_frame_rate'], {}); dur = float(vs.get('duration', info['format']['duration']))
w = 320; h = round(320 * H / W / 2) * 2
raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', v, '-vf', f'scale={w}:{h}', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
F = np.frombuffer(raw, np.uint8).reshape(-1, h, w, 3); n = len(F)
G = (F @ np.array([.2126, .7152, .0722])).astype(np.float32)
diff = np.abs(np.diff(G, axis=0)).mean((1, 2)); issues = []; r = {}
def runs(mask, mn):
    o = []; s = None
    for i, m in enumerate(list(mask) + [False]):
        if m and s is None: s = i
        if not m and s is not None:
            if i - s >= mn: o.append([round(s / fps, 2), round(i / fps, 2)])
            s = None
    return o
r['formato'] = dict(largura=W, altura=H, fps=fps, duracao=round(dur, 3), quadros=n, codec=vs['codec_name'], pix_fmt=vs['pix_fmt'], mb=round(int(info['format']['size']) / 1e6, 2))
if vs['pix_fmt'] != 'yuv420p': issues.append(f"pix_fmt {vs['pix_fmt']}: não toca em todos os players")
r['quadros_pretos'] = runs(G.mean((1, 2)) < 4, 3); r['congelado'] = runs(diff < .02, int(fps * .5))
# Salto: diferença muito acima da vizinhança (corte não planejado, objeto que surge)
j = [i + 1 for i in range(len(diff)) if diff[i] > 6 and diff[i] > 3.5 * np.median(diff[max(0, i - 5):i + 6])]
r['saltos_s'] = [round(i / fps, 2) for i in j]
if a.loop:
    seam = float(np.abs(G[0] - G[-1]).mean()); ref = float(np.median(diff)); r['emenda_loop'] = dict(diferenca=round(seam, 2), mediana_entre_quadros=round(ref, 2))
    if seam > 2.5 * ref + 1: issues.append('emenda do loop visível')
# Flashes: inversões de luminância >=10% em >=25% da área; limite WCAG 2.3.1 = 3 por segundo (aproximação)
L = (G / 255) ** 2.2; B = L[:, :h // 8 * 8, :w // 8 * 8].reshape(n, h // 8, 8, w // 8, 8).mean((2, 4)); ref = B[0].copy(); sgn = np.zeros_like(ref); ev = []
for i in range(1, n):
    d = B[i] - ref; hit = (np.abs(d) >= .1) & (np.minimum(B[i], ref) < .8); flip = hit & (np.sign(d) != sgn)
    ev.append(flip.mean()); sgn[hit] = np.sign(d[hit]); ref[hit] = B[i][hit]
ev = np.array(ev) >= .25; k = int(fps); worst = max((ev[i:i + k].sum() for i in range(max(1, len(ev) - k + 1))), default=0)
r['flashes_por_s_max'] = float(worst / 2)
if worst / 2 > 3: issues.append('risco fotossensível: mais de 3 flashes por segundo')
r['movimento'] = dict(media=round(float(diff.mean()), 2), pico=round(float(diff.max()), 2), pico_em_s=round((int(diff.argmax()) + 1) / fps, 2),
                      curva_por_meio_segundo=[round(float(x.mean()), 1) for x in np.array_split(diff, max(1, round(dur * 2)))])
r['exposicao'] = dict(preto_estourado_pct=round(float((G < 2).mean() * 100), 1), branco_estourado_pct=round(float((G > 253).mean() * 100), 1))
if au:
    e = subprocess.run(['ffmpeg', '-hide_banner', '-i', v, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; s = e[e.rindex('Summary:'):]
    g = lambda pat: float(re.search(pat, s).group(1)); lu, tp = g(r'I:\s+(-?[\d.]+|-inf) LUFS'), g(r'Peak:\s+(-?[\d.]+|-inf) dBFS')
    x = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', v, '-ac', '1', '-ar', '16000', '-f', 's16le', '-']), '<i2') / 32768
    m = int(16000 / fps); q = x[:len(x) // m * m].reshape(-1, m); rms = np.sqrt((q ** 2).mean(1) + 1e-12)
    on = np.maximum(0, np.diff(np.log(rms + 1e-4))); idx = [int(i) for i in np.argsort(on)[::-1][:5]]
    r['audio'] = dict(lufs=lu, pico_real_dbfs=tp, duracao=round(len(x) / 16000, 3), ataques_s=sorted(round((i + 1) / fps, 2) for i in idx), silencio_pct=round(float((rms < 1e-3).mean() * 100), 1))
    if tp > -.5: issues.append(f'pico real {tp} dBFS: risco de distorção')
    if not -24 < lu < -12: issues.append(f'loudness {lu} LUFS fora da faixa')
    if abs(len(x) / 16000 - dur) > .15: issues.append('áudio e vídeo com durações diferentes')
else: r['audio'] = None; issues.append('sem trilha de áudio')
for key, txt in (('quadros_pretos', 'trecho preto'), ('congelado', 'imagem congelada'), ('saltos_s', 'salto entre quadros')):
    if r[key]: issues.append(f'{txt}: {r[key]} (confira se é intencional)')
r['pontos_a_conferir'] = issues
json.dump(r, open(f'{out}/{name}.audit.json', 'w'), ensure_ascii=False, indent=1)
# Folha de contato em resolução legível
sel = np.linspace(0, n - 1, a.sheet).round().astype(int); cols = 3 if H > W * .9 and False else (6 if H > W else 4); tw = 240 if H > W else 440; th = round(tw * H / W)
expr = '+'.join(f'eq(n\\,{i})' for i in sel)
raw = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', v, '-vf', f"select='{expr}',scale={tw}:{th}", '-fps_mode', 'passthrough', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'])
T = np.frombuffer(raw, np.uint8).reshape(-1, th, tw, 3); rows = -(-len(T) // cols); S = Image.new('RGB', (cols * (tw + 4), rows * (th + 4)), (90, 90, 90))
for i, f in enumerate(T): S.paste(Image.fromarray(f), (i % cols * (tw + 4), i // cols * (th + 4)))
S.save(f'{out}/{name}.sheet.jpg', quality=88)
print(json.dumps(r, ensure_ascii=False))
