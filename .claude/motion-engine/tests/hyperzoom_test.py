"""Prova do hiper zoom contra a verdade: um desenho matemático com detalhe em todas as escalas é avaliado direto no zoom de cada quadro
e comparado com a montagem por níveis e com o zoom digital comum (uma imagem só)."""
import os, sys, tempfile, numpy as np, cv2; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'camera')); from hyperzoom import *
W, H = 480, 270; T = 200.; d = tempfile.mkdtemp()
def truth(w, ss=3, rot=0., cx=0., cy=0., W=W, H=H):                       # w = largura do campo em unidades da cena
    X, Y = np.meshgrid((np.arange(W * ss) + .5) / ss - W / 2, (np.arange(H * ss) + .5) / ss - H / 2); q = w / W; X, Y = q * (X * np.cos(rot) - Y * np.sin(rot)) + cx, q * (X * np.sin(rot) + Y * np.cos(rot)) + cy; o = np.full(X.shape, .5)
    for i in range(16): f = 6 * 1.9 ** i; k = np.clip((W * .45 / w) / f, 0, 1); k = k * k * (3 - 2 * k); o += .075 * k * (np.sin(f * X * 1.3 + i * 1.7 + .6 * np.sin(f * Y * .31 + i)) * np.sin(f * Y * 1.1 + i * 2.3 + .5 * np.sin(f * X * .27)))
    return cv2.resize(np.clip(o, 0, 1), (W, H), interpolation=cv2.INTER_AREA)
psnr = lambda a, b: 10 * np.log10(1 / np.mean((a - b)[8:-8, 8:-8] ** 2))
P = plan(T, [(0, 0), (.8, 1), (1.6, 1), (3., 0)], 3.5, (W, H), 30, .5); L = P['niveis']; files = []
for k, z in enumerate(L): f = f'{d}/{k:03d}.png'; cv2.imwrite(f, (np.repeat(srgb(truth(1 / z))[..., None], 3, 2) * 65535).astype(np.uint16)); files.append(f)
S = Stack(P, files); r, g = S.junctions(); assert max(x['desvio_px_saida'] for x in r) < .3 and max(x['cor_pct'] for x in r) < 1.5, r
zs = [L[3] * 1.1, L[len(L) // 2] * .93, T * .55, T]; one = cv2.imread(files[0], -1)[..., 0] / 65535; res = []
for z in zs:
    a = S.at(z)[0][..., 0]; t = truth(1 / z); M = similarity(1, (W - 1) / 2, (H - 1) / 2) @ similarity(1 / z) @ similarity(1, -(W - 1) / 2, -(H - 1) / 2); n = cv2.warpAffine(lin(one), M[:2], (W, H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP); res.append((z, psnr(a, t), psnr(n, t)))
for z, a, n in res: print(f'  zoom {z:6.1f}x  níveis {a:5.1f} dB  zoom digital {n:5.1f} dB')
assert min(a for _, a, _ in res) > 30 and all(a > n + 8 for _, a, n in res)
rep = compose(P, files, d + '/o.mp4', workers=2); assert rep['quadros_amolecidos'] == 0 and rep['ampliacao_visivel_max'] <= 1.25, rep
px = abs(np.gradient(np.log(P['z']))) * W / 2; K = [round(float(l.split(',')[0]) * 30) for l in subprocess.run(['ffprobe', '-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time,flags', '-of', 'csv=p=0', d + '/o.mp4'], capture_output=True, text=True).stdout.split() if 'K' in l]
assert K == keyframes(px, 30) and len(K) > 2 and all(px[k] >= 1 for k in K[1:]), K; print('  quadros-chave só em movimento:', K, 'parada a partir do quadro', int(np.where(px >= 1)[0][-1]) + 1)
# fotos "reais": níveis tortos e fora de centro; o encaixe tem de ser descoberto
Q = [(1, .0, 0, 0), (.42, .05, .11, -.06), (.18, -.04, .16, -.08), (.08, .03, .15, -.065)]; ph = []
for k, (w, ro, cx, cy) in enumerate(Q): f = f'{d}/p{k:03d}.png'; cv2.imwrite(f, (np.repeat(srgb(truth(w, 2, ro, cx, cy, 960, 540))[..., None], 3, 2) * 255).astype(np.uint8)); ph.append(f)
M, rr = align(ph); e = [abs(x['passo'] / (Q[k][0] / Q[k + 1][0]) - 1) for k, x in enumerate(rr)]; assert max(e) < .004 and max(x['erro_px'] for x in rr) < 1, rr; print('  encaixe de fotos: erro de escala máx', f'{max(e) * 100:.2f}%', 'desvio', [x['erro_px'] for x in rr], 'px')
print(f'ok hiper zoom: {len(L)} níveis para {T:.0f}x, sem quadro amolecido')
