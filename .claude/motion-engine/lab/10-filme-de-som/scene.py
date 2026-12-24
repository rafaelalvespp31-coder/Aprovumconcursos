"""Filme de osciloscópio: o canal esquerdo é o eixo X e o direito é o Y. Não há animação separada do áudio:
o vídeo é desenhado lendo o WAV. Quem ouvir o arquivo num osciloscópio em modo XY verá o mesmo filme."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import subprocess, numpy as np, cv2, wave; from synth import write_wav, SR; from PIL import Image
W, H, FPS, DUR, N = 1280, 720, 30, 11.2, 2048; out = work('10'); wav = out+'/film.wav'
def rs(*lines):
    """Une polilinhas em um único traço fechado com N pontos por comprimento de arco (o retorno passa pelo mesmo caminho)."""
    P = np.vstack([np.asarray(l, float) for l in lines]); P = np.vstack([P, P[0]]); L = np.r_[0, np.cumsum(np.hypot(*np.diff(P[:, :2], axis=0).T)+1e-9)]; u = np.linspace(0, L[-1], N, endpoint=False); return np.c_[[np.interp(u, L, P[:, i]) for i in range(P.shape[1])]].T
q = lambda a, b, n=60: np.linspace(a, b, n)
def ecg(t):
    x = q(-1.5, 1.5, 900); y = np.zeros(900); c = -1.5+((t*1.6) % 3.0)
    for k in (-1.5, 0, 1.5): y += .62*np.exp(-((x-c-k)/.03)**2)-.24*np.exp(-((x-c-k-.09)/.035)**2)-.12*np.exp(-((x-c-k+.09)/.03)**2)+.12*np.exp(-((x-c-k-.33)/.07)**2)
    p = np.c_[x, y, 0*x]; return rs(p, p[::-1])
def book(t):
    a = .5+.5*np.sin(t*2.2-1.3); u = q(0, 1, 40); top = lambda s, z: np.c_[s*u, .13*np.sin(u*np.pi)*.9+.02, 0*u+z]; pg = lambda s: np.vstack([top(s, .55), top(s, -.55)[::-1]])
    ang = np.pi*a; f = np.c_[np.cos(ang)*u, np.sin(ang)*u*.9+.13*np.sin(u*np.pi), 0*u]; flip = np.vstack([f+[0, 0, .55], (f+[0, 0, -.55])[::-1]]); P = np.vstack([pg(1), pg(-1), flip]); b, c = .55, .42+.1*np.sin(t)
    R = np.array([[np.cos(c), 0, np.sin(c)], [0, 1, 0], [-np.sin(c), 0, np.cos(c)]]); X = np.array([[1, 0, 0], [0, np.cos(b), -np.sin(b)], [0, np.sin(b), np.cos(b)]]); return rs((P-[0, .25, 0])@R.T@X.T)
def clock(t):
    a = q(np.pi/2, -3*np.pi/2, 400); r = .78*np.ones(400)
    for k in range(12): r -= .09*np.exp(-(((a-np.pi/2+k*np.pi/6))/.012)**2)
    c = np.c_[r*np.cos(a), r*np.sin(a)]; h = lambda an, l: np.array([[0, 0], [l*np.sin(an), l*np.cos(an)], [0, 0]]); m = t*5.2; st = np.array([[0, .69], [0, 0]]); d = np.vstack([c, h(m, .56), h(m/12+1, .36), [[0, .69]]]); return rs(np.c_[d, 0*d[:, 0]])
def mount(t):
    ph = np.array([[-1.45, -.6], [-.95, -.05], [-.78, -.2], [-.2, .52], [-.02, .3], [.12, .42], [.62, -.18], [.8, -.05], [1.45, -.6]]); fl = q(0, 1, 40); wv = .035*np.sin(fl*7-t*9)*fl
    flag = np.vstack([[[-.2, .52], [-.2, .95]], np.c_[-.2+.34*fl, .95+wv], np.c_[-.2+.34*fl, .75+wv][::-1], [[-.2, .52]]]); i = 4; p = np.vstack([ph[:i], flag, ph[i:]]); return rs(np.c_[p, 0*p[:, 0]], np.c_[ph, 0*ph[:, 0]][::-1])
def check(t):
    p = np.array([[-.72, .02], [-.2, -.52], [.82, .62], [.66, .76], [-.2, -.24], [-.58, .16], [-.72, .02]]); return rs(np.c_[p, 0*p[:, 0]])
SC = [(0, ecg, 55.), (2.2, book, 65.41), (4.5, clock, 73.42), (6.7, mount, 82.41), (8.8, check, 110.)]; sm = lambda x: np.clip(x, 0, 1)**2*(3-2*np.clip(x, 0, 1))
def curve(t):
    i = max(k for k, s in enumerate(SC) if t >= s[0]); P = SC[i][1](t)
    if i and t < SC[i][0]+.5:                                     # metamorfose: alinha o início dos traços para o caminho mais curto
        A = SC[i-1][1](t); j = min(range(0, N, 32), key=lambda s: ((A[:, :2]-np.roll(P, -s, 0)[:, :2])**2).sum()); u = sm((t-SC[i][0])/.5); P = A*(1-u)+np.roll(P, -j, 0)*u
    return P[:, :2]
n = int(DUR*SR); f = np.empty(n); T = np.arange(n)/SR
for s, _, hz in SC: f[int(s*SR):] = hz
k = int(.25*SR); f = np.convolve(np.pad(f, (k, k), 'edge'), np.ones(k)/k, 'same')[k:-k]; ph = np.cumsum(f)/SR; X = np.empty((n, 2)); B = 200
for i in range(0, n, B):                                             # curva atualizada a cada 4 ms
    C = curve(i/SR); u = (ph[i:i+B] % 1)*N; a = u.astype(int); w = (u-a)[:, None]; X[i:i+B] = C[a % N]*(1-w)+C[(a+1) % N]*w
last = SC[-1][0]; shim = .012*np.exp(-np.maximum(0, T-last-.4)*2.2)*(T > last+.4); X += shim[:, None]*np.c_[np.sin(2*np.pi*880*T), np.cos(2*np.pi*880*T)]   # o acerto "tine": oitava visível e audível
g = np.minimum(1, T/.5)*sm((DUR-T)/.55); X *= g[:, None]; write_wav(wav, X*.52)
A = np.frombuffer(wave.open(wav).readframes(n), '<i2').reshape(-1, 2)/32767/.52       # a imagem nasce do arquivo gravado
S = 6; m = int(DUR*FPS); spf = SR//FPS; ph_ = np.zeros((H, W), np.float32); a = args(m); only = set(a.frames) if a.stills else None
ff = None if only else subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-crf', '15', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-af', 'volume=-4.5dB', '-c:a', 'aac', '-b:a', '256k', '-shortest', out+'/video.mp4'], stdin=subprocess.PIPE)
yy, xx = np.mgrid[0:H, 0:W]; grid = np.zeros((H, W), np.float32); sc = 330
for v in range(-4, 5): grid[:, W//2+int(v*sc/2.4)] = 1; (abs(v) < 3) and grid.__setitem__((H//2+int(v*sc/2.4), slice(None)), 1)
glass = (1-.5*(((xx/W-.5)*1.5)**2+((yy/H-.5)*1.5)**2)).astype(np.float32); col = np.array([.36, 1., .62])
for i in range(m):
    seg = A[max(0, i*spf-spf//2):(i+1)*spf+1]; u = np.arange(0, len(seg)-1, 1/S); p = np.c_[np.interp(u, np.arange(len(seg)), seg[:, 0]), np.interp(u, np.arange(len(seg)), seg[:, 1])]; x = W/2+p[:, 0]*sc; y = H/2-p[:, 1]*sc; x0 = np.floor(x).astype(int); y0 = np.floor(y).astype(int); fx, fy = x-x0, y-y0; I = np.zeros(W*H)
    for dx, dy, w in ((0, 0, (1-fx)*(1-fy)), (1, 0, fx*(1-fy)), (0, 1, (1-fx)*fy), (1, 1, fx*fy)):
        ok = (x0+dx >= 0) & (x0+dx < W) & (y0+dy >= 0) & (y0+dy < H); I += np.bincount(((y0+dy)*W+x0+dx)[ok], w[ok], W*H)
    ph_ = ph_*.52+np.minimum(I.reshape(H, W), 14).astype(np.float32)*.30; b = cv2.GaussianBlur(ph_, (0, 0), 1.15); g1 = cv2.GaussianBlur(ph_, (0, 0), 6); g2 = cv2.GaussianBlur(ph_, (0, 0), 34); L = 1.5*b+1.3*g1+2.0*g2
    im = np.stack([L*c for c in col], -1)+(np.maximum(0, L-1.05)*.55)[..., None]; im = 1-np.exp(-1.25*im); im += (grid*.030*glass)[..., None]*[.6, 1, .8]+(glass*.020)[..., None]*[.5, 1, .8]; im = np.uint8(np.clip(im, 0, 1)**(1/1.25)*255)
    if only and i+1 in only: os.makedirs(out+'/preview', exist_ok=True); Image.fromarray(im).save(f'{out}/preview/f{i+1:04d}.png')
    if ff: ff.stdin.write(im.tobytes())
if ff: ff.stdin.close(); ff.wait(); print(out+'/video.mp4')
