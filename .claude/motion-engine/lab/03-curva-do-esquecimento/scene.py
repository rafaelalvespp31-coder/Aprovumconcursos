"""Tipografia procedural: a palavra é uma cultura de reação-difusão (Gray-Scott). Esquecer = subir a taxa de
morte; revisar = baixá-la. O gráfico não é ilustração: é a área viva da palavra, medida na simulação."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import subprocess, json, numpy as np, numba as nb, cv2; from PIL import Image, ImageDraw, ImageFont; from glyphs import mask, woff2_to_ttf
W, H, FPS, DUR = 1280, 720, 24, 8.6; G = 2; w, h = W//G, H//G; out = work('03'); STEPS = 32
ttf = out+'/bc.ttf'; os.path.exists(ttf) or woff2_to_ttf(FONTS+'/BarlowCondensed-SemiBold.woff2', ttf); INTER = subprocess.check_output(['fc-match', '-f', '%{file}', 'Inter Display:weight=210']).decode()
M = mask('LEMBRAR', INTER, w, h, width=.84, center=(.5, .43), tracking=.0); inside = M > .5
@nb.njit(parallel=True, fastmath=True)
def step(U, V, F, K, n):
    h, w = U.shape
    for _ in range(n):
        U2 = np.empty_like(U); V2 = np.empty_like(V)
        for i in nb.prange(h):
            a = i-1 if i else h-1; b = i+1 if i < h-1 else 0
            for j in range(w):
                c = j-1 if j else w-1; d = j+1 if j < w-1 else 0; u = U[i, j]; v = V[i, j]
                lu = .2*(U[a, j]+U[b, j]+U[i, c]+U[i, d])+.05*(U[a, c]+U[a, d]+U[b, c]+U[b, d])-u; lv = .2*(V[a, j]+V[b, j]+V[i, c]+V[i, d])+.05*(V[a, c]+V[a, d]+V[b, c]+V[b, d])-v; r = u*v*v
                U2[i, j] = u+.62*lu-r+F[i, j]*(1-u); V2[i, j] = v+.31*lv+r-(F[i, j]+K[i, j])*v
        U, V = U2, V2
    return U, V
REV = [2.2, 4.4, 6.7]; HALF = [.62, 1.5, 3.4]                                 # constantes de tempo: cada revisão deixa a perda mais lenta
def target(t):
    """Retenção pretendida: exp(-t/S), a forma clássica da curva do esquecimento; a revisão a devolve a 1."""
    k = sum(t >= x for x in REV); b = ([0]+REV)[k]
    if k == 3: return 1.
    u = t-b-(.3 if k == 0 else .85); return 1. if u < 0 else float(np.exp(-u/HALF[k]))
def dk(t, live): return float(np.clip(.02*(live-target(t)), -.0008, .010))         # malha fechada; ganho escolhido por varredura (maior oscila)
r = np.random.default_rng(1); U = np.ones((h, w), np.float32); V = np.zeros((h, w), np.float32); nz = cv2.GaussianBlur(r.random((h, w)).astype(np.float32), (0, 0), 1.6); nz = nz > np.quantile(nz, .55); V[inside & nz] = .5; U[inside & nz] = .4
F = np.full((h, w), .037, np.float32); kill = lambda d: np.where(inside, .0600+d, .078).astype(np.float32); U, V = step(U, V, F, kill(0), 2600); full = (V[inside] > .16).mean()
bg = np.array([233, 226, 211], np.float32); ink = np.array([18, 44, 52], np.float32); red = (190, 52, 28); n = int(DUR*FPS); log = []; live = 1.; f1 = ImageFont.truetype(ttf, 30)
yy, xx = np.mgrid[0:H, 0:W]; vig = 1-.16*(((xx/W-.5)**2+(yy/H-.5)**2)*2)[..., None]; grain = r.normal(0, 1.2, (H, W, 1)).astype(np.float32)
stills = args(n); only = set(stills.frames) if stills.stills else None; ff = None if only else subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '15', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', out+'/video.mp4'], stdin=subprocess.PIPE)
X0, X1, Y0, Y1 = 128, 1152, 640, 530; fuse = 0.
for i in range(n):
    t = i/FPS; 
    for _ in range(8): U, V = step(U, V, F, kill(dk(t, live)), STEPS//8); live = float((V[inside] > .16).mean()/full)
    live = float((V[inside] > .16).mean()/full); fuse = max(0, min(1, (t-REV[2]-.55)/1.0)); fuse = fuse*fuse*(3-2*fuse)
    # na última revisão as fibras engrossam até soldar a letra: a memória fica
    A = cv2.resize(V, (W, H), interpolation=cv2.INTER_CUBIC); th = .17; e = np.clip((A-th)/.035+.5, 0, 1)
    if fuse: B = cv2.GaussianBlur(A, (0, 0), 1+5*fuse); mm = cv2.resize(M, (W, H), interpolation=cv2.INTER_CUBIC); s_ = np.clip((mm-.5)*6+.5, 0, 1); e = np.maximum(e, s_*np.clip((B-.19*(1-fuse))/.04, 0, 1)*fuse)
    lit = np.clip(cv2.Sobel(cv2.GaussianBlur(A, (0, 0), 1.6), cv2.CV_32F, 1, 1), -.05, .05)[..., None]*900*(1-fuse)      # relevo de cultura em placa
    shadow = cv2.GaussianBlur(np.roll(e, (5, 4), (0, 1)), (0, 0), 5)[..., None]*.16; im = bg*vig*(1-shadow); im = im*(1-e[..., None])+(ink+lit)*e[..., None]; im = np.uint8(np.clip(im+grain, 0, 255))
    log.append(live if not fuse else live+(1-live)*fuse); P = Image.fromarray(im); d = ImageDraw.Draw(P); px = lambda k: X0+(X1-X0)*k/(n-1); py = lambda v: Y0+(Y1-Y0)*min(1.05, v)
    d.line((X0, Y0, X1, Y0), fill=(150, 146, 134), width=1)
    for k, tr in enumerate(REV):
        if t >= tr: x = px(tr*FPS); d.line((x, Y0, x, Y1-8), fill=red, width=2); d.text((x-4, Y0+10), f'revisão {k+1}', font=f1, fill=red)
    if i > 1: d.line([(px(k), py(v)) for k, v in enumerate(log)], fill=tuple(int(c) for c in ink), width=4, joint='curve')
    x, y = px(i), py(log[-1]); d.ellipse((x-7, y-7, x+7, y+7), fill=red)
    if only and i+1 in only: os.makedirs(out+'/preview', exist_ok=True); P.save(f'{out}/preview/f{i+1:04d}.png')
    if ff: ff.stdin.write(P.tobytes())
if ff: ff.stdin.close(); ff.wait()
json.dump(log, open(out+'/live.json', 'w')); print('retenção mínima antes de cada revisão:', [round(min(log[int((p if p else 0)*FPS):int(q*FPS)+1]), 2) for p, q in zip([0]+REV, REV)], 'final', round(log[-1], 2))
