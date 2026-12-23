#!/usr/bin/env python3
"""Speed ramp em vídeo PRONTO (filmagem ou render). Reduz a velocidade usando quadros reais e, quando faltam, fluxo óptico.
uso: retime.py entrada.mp4 saida.mp4 --curve "0:1,1.0:1,1.4:0.25,2.4:0.25,2.8:1" [--fps 24] [--mode auto|flow|blend|hold]
A curva é instante_de_saida:velocidade. Informa quanto do resultado é REAL e quanto é SINTETIZADO, e o erro do fluxo."""
import argparse, json, os, sys
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rig import speed

def flows(a, b, dis):
    g = [cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) for x in (a, b)]; return dis.calc(g[0], g[1], None), dis.calc(g[1], g[0], None)
def warp(im, fl, s, grid): s = np.float32(s); return cv2.remap(im, grid[0] + s * fl[..., 0], grid[1] + s * fl[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
def between(a, b, u, F, grid):
    """Quadro em a+u: leva os dois vizinhos até o instante e ignora, em cada ponto, o lado onde o fluxo de ida e o de volta discordam (oclusão)."""
    f, g = F; e1 = np.linalg.norm(f + warp(g, f, 1, grid), axis=2); e2 = np.linalg.norm(g + warp(f, g, 1, grid), axis=2)
    A = warp(a, f, -u, grid).astype(np.float32); B = warp(b, g, -(1 - u), grid).astype(np.float32); w1 = (1 - u) * np.exp(-warp(e1, f, -u, grid) / 1.5) + 1e-4; w2 = u * np.exp(-warp(e2, g, -(1 - u), grid) / 1.5) + 1e-4
    bad = float(((e1 > 2) & (e2 > 2)).mean()); return np.uint8(np.clip((A * w1[..., None] + B * w2[..., None]) / (w1 + w2)[..., None], 0, 255)), bad

def run(src, curve, fps_out, mode='auto', limit=.12):
    c = cv2.VideoCapture(src); fi = c.get(cv2.CAP_PROP_FPS); R = []
    while True:
        ok, x = c.read()
        if not ok: break
        R.append(x)
    n = len(R); h, w = R[0].shape[:2]; grid = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)); dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); dis.setUseSpatialPropagation(True)
    t = np.arange(int(600 * fps_out)) / fps_out; s = speed(curve, t)[0] * fi; s = s[s <= n - 1]; out = []; st = dict(reais=0, fluxo=0, mistura=0, repetidos=0); cache = {}; worst = 0
    for x in s:
        i = int(np.floor(x)); u = x - i
        if u < .04 or i + 1 >= n: out.append(R[i]); st['reais'] += 1; continue
        if u > .96: out.append(R[i + 1]); st['reais'] += 1; continue
        if mode == 'hold': out.append(R[int(round(x))]); st['repetidos'] += 1; continue
        if mode != 'blend':
            if i not in cache: cache = {i: flows(R[i], R[i + 1], dis)}
            im, bad = between(R[i], R[i + 1], u, cache[i], grid); worst = max(worst, bad)
            if mode == 'flow' or bad < limit: out.append(im); st['fluxo'] += 1; continue
        out.append(cv2.addWeighted(R[i], 1 - u, R[i + 1], u, 0)); st['mistura'] += 1
    v = [b for _, b in curve]; rep = dict(quadros=len(out), **st, sintetizado_pct=round(100 * (1 - st['reais'] / len(out)), 1), taxa_original=fi, menor_velocidade=min(v), quadros_reais_por_segundo_no_trecho_lento=round(fi * min(v), 1), pior_area_sem_fluxo_confiavel_pct=round(worst * 100, 1))
    rep['camera_lenta'] = 'real: a fonte tem quadros suficientes' if fi * min(v) >= fps_out * .96 else 'sintetizada por fluxo óptico, não captada em alta taxa'; return out, rep

if __name__ == '__main__':
    import subprocess; p = argparse.ArgumentParser(); p.add_argument('src'); p.add_argument('out'); p.add_argument('--curve', required=True); p.add_argument('--fps', type=float, default=24); p.add_argument('--mode', default='auto'); a = p.parse_args()
    F, rep = run(a.src, [tuple(map(float, x.split(':'))) for x in a.curve.split(',')], a.fps, a.mode); h, w = F[0].shape[:2]
    e = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{w}x{h}', '-r', str(a.fps), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', a.out], stdin=subprocess.PIPE)
    [e.stdin.write(f.tobytes()) for f in F]; e.stdin.close(); e.wait(); print(json.dumps(rep, ensure_ascii=False))
