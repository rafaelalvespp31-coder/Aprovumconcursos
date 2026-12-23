"""Câmera lenta sintetizada x captada: renderiza a 96 qps (verdade), descarta 3 de cada 4 quadros e pede de volta."""
import os, sys, subprocess, tempfile, numpy as np, cv2; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'camera')); from retime import run
r = np.random.default_rng(1); bg = cv2.GaussianBlur(r.integers(40, 215, (400, 700, 3)).astype(np.uint8), (0, 0), 3); bg = cv2.normalize(bg, None, 30, 220, cv2.NORM_MINMAX)
def frame(t, k):                                            # fundo em panorâmica + disco que passa à frente e oculta; k = deslocamento em px por quadro de 24 qps
    M = np.float32([[1, 0, -20 - 24 * t * k * .4], [0, 1, -20]]); im = cv2.warpAffine(bg, M, (480, 270), borderMode=cv2.BORDER_REFLECT); c = (int((40 + 24 * t * k) * 16), 135 * 16); cv2.circle(im, c, 38 * 16, (40, 30, 190), -1, cv2.LINE_AA, 4); cv2.circle(im, c, 18 * 16, (230, 230, 230), 4, cv2.LINE_AA, 4); return im
out = {}
for k in (6, 40):
    T = [frame(i / 96, k) for i in range(37)]; d = tempfile.mkdtemp(); [cv2.imwrite(f'{d}/{i:03d}.png', f) for i, f in enumerate(T[::4])]; subprocess.run(['ffmpeg', '-v', 'error', '-framerate', '24', '-i', f'{d}/%03d.png', '-c:v', 'ffv1', f'{d}/s.mkv'], check=True); res = {}
    for m in ('flow', 'blend', 'hold'):
        F, rep = run(f'{d}/s.mkv', [(0, .25), (9, .25)], 24, m); e = [cv2.PSNR(f, T[i]) for i, f in enumerate(F) if i % 4 and i < 37]; res[m] = round(float(np.mean(e)), 1)
    out[k] = res; print(f'objeto a {k} px/quadro -> PSNR (dB)', res, '|', rep['camera_lenta'])
assert out[6]['flow'] > out[6]['blend'] + 3 and out[6]['flow'] > out[6]['hold'] + 3; print('ok fluxo óptico vence mistura e repetição em movimento moderado')
