"""Rastreia a folha, recupera a câmera e levanta do papel os cinco direitos do caput, com sombra projetada."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import json, cv2, numpy as np; from PIL import Image, ImageDraw, ImageFont; from planar_track import *
w = work('08'); a = args(120); n = 120; art = cv2.imread(w+'/paper.png'); PH, PW = art.shape[:2]; S = 4.2/PW; box = json.load(open(w+'/words.json'))
fr = [cv2.imread(f'{w}/frames/f{i:04d}.png') for i in range(1, n+1)]; H, W = fr[0].shape[:2]; cache = w+'/track.npy'
if os.path.exists(cache): C = np.load(cache)
else:
    from concurrent.futures import ThreadPoolExecutor; cv2.setNumThreads(1)
    with ThreadPoolExecutor(3) as ex: R = list(ex.map(lambda k: track(fr[k::3], art), range(3)))
    Hs = np.empty((n, 3, 3)); inl = np.empty(n, int)
    for k, (h_, i_) in enumerate(R): Hs[k::3] = h_; inl[k::3] = i_
    C = corners(Hs, PW, PH); T = np.array(json.load(open(w+'/truth.json')))*W/1280; raw = np.linalg.norm(C-T, axis=2); C = smooth_corners(C, .8); e = np.linalg.norm(C-T, axis=2); j = np.linalg.norm(np.diff(C-T, axis=0), axis=2)
    rep = dict(inliers_min=int(inl.min()), erro_medio_px=round(float(e.mean()), 3), erro_max_px=round(float(e.max()), 3), erro_medio_sem_suavizar_px=round(float(raw.mean()), 3), tremor_medio_px_por_quadro=round(float(j.mean()), 3)); json.dump(rep, open(w+'/tracking.json', 'w'), indent=1); print(rep); np.save(cache, C)
f = 35/36*W; K = np.array([[f, 0, W/2], [0, f, H/2], [0, 0, 1]]); P = pose(C, (4.2, 4.2*PH/PW), K)
font = '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'; SS = 2
to3 = lambda x, y: np.array([(x-PW/2)*S, (PH/2-y)*S, 0.])
# destino em pixels da folha (linha de base), escala final e instante de partida
DST = {'vida': (330, 1190, 2.3, 26), 'liberdade': (820, 1190, 2.3, 36), 'igualdade': (1500, 1190, 2.3, 46), 'segurança': (640, 1375, 2.3, 56), 'propriedade': (1420, 1375, 2.3, 66)}
L = np.array([-4., 5, 4.5]); L /= np.linalg.norm(L); q5 = lambda x: (lambda x: x**3*(x*(6*x-15)+10))(np.clip(x, 0, 1)); glyph = {}
for k, b in box.items():
    F = ImageFont.truetype(font, 220); l, t, r, bt = F.getbbox(k); im = Image.new('L', (r-l+24, 300)); ImageDraw.Draw(im).text((12-l, 20), k, font=F, fill=255); glyph[k] = (np.asarray(im, np.float32)/255, 20+F.getmetrics()[0], 68/220)
def proj(X, p): x = K@(cv2.Rodrigues(p[0])[0]@np.asarray(X, float).T+p[1]); return (x[:2]/x[2]).T
def warp(m, Q):
    h, w_ = m.shape; M = cv2.getPerspectiveTransform(np.float32([[0, 0], [w_, 0], [w_, h], [0, h]]), np.float32(Q)*SS); o = cv2.warpPerspective(m, M, (W*SS, H*SS), flags=cv2.INTER_AREA); return cv2.resize(o, (W, H), interpolation=cv2.INTER_AREA)
out = w+('/preview' if a.stills else '/comp'); os.makedirs(out, exist_ok=True); rg = np.random.default_rng(0)
for i in a.frames:
    im = (fr[i-1]/255.)**2.2; p = P[i-1]; Hm = cv2.getPerspectiveTransform(np.float32([[0, 0], [PW, 0], [PW, PH], [0, PH]]), C[i-1].astype(np.float32)); lum = cv2.GaussianBlur(cv2.dilate(im.astype(np.float32), np.ones((19, 19))), (0, 0), 7); items = []; sh = np.zeros((H, W), np.float32)
    for k, (dx, dy, sc, t0) in DST.items():
        b = box[k]; u = q5((i-t0)/34); m, base, k0 = glyph[k]; h_, w_ = m.shape; land = np.exp(-max(0, i-t0-30)/5)*np.sin(max(0, i-t0-30)*.75)*.10*(i > t0+30)
        if u > 0:                                             # a tinta impressa sai do papel: limpa a placa sob a palavra
            mk = np.zeros((PH, PW), np.float32); cv2.rectangle(mk, (int(b[0])-6, int(b[1])-4), (int(b[2])+4, int(b[3])+2), 1, -1); mk = cv2.GaussianBlur(cv2.warpPerspective(mk, Hm, (W, H)), (0, 0), 1.2)*min(1, u*12); im = im*(1-mk[..., None])+lum*mk[..., None]
        o0 = to3((b[0]+b[2])/2, b[1]+62); o1 = to3(dx, dy); s = S*k0*(1+(sc-1)*u); O = o0+(o1-o0)*u+[0, 0, 1.05*np.sin(np.pi*u)]; ti = np.pi*.47*q5((i-t0-6)/28)+land; up = np.array([0, np.cos(ti), np.sin(ti)]); nrm = np.array([0, -np.sin(ti), np.cos(ti)]); rt = np.array([1., 0, 0])
        quad = lambda d: np.array([O+rt*(x-w_/2)*s+up*(base-y)*s-nrm*d for x, y in ((0, 0), (w_, 0), (w_, h_), (0, h_))])
        if u <= 0: continue
        X = quad(0); X[:, 2] = np.maximum(X[:, 2], -.0); G = X-L*(X[:, 2:]/L[2]); sm_ = warp(m, proj(G, p)); hgt = 1.05*np.sin(np.pi*u); sh = np.maximum(sh, cv2.GaussianBlur(sm_, (0, 0), 1.5+13*hgt)*(.62-.25*hgt)*min(1, u*8)); items.append((-(K@(cv2.Rodrigues(p[0])[0]@O[:, None]+p[1]))[2, 0], m, quad, u, ti))
    page = cv2.warpPerspective(np.ones((PH, PW), np.float32), Hm, (W, H)); im = im*(1-(sh*page)[..., None]*[.82, .86, .92][::-1])
    for _, m, quad, u, ti in sorted(items, key=lambda x: x[0]):
        ink = np.array([.020, .017, .017]); red = np.array([.018, .012, .50]); c = ink+(red-ink)*q5(u*1.4-.2); light = .72+.55*max(0, float(np.dot([0, np.sin(ti), -np.cos(ti)], -L)*-1))
        for d in np.linspace(.045*u, 0, 7):                       # espessura: camadas de trás para a frente
            al = warp(m, proj(quad(d), p))[..., None]; im = im*(1-al)+c*(light if d < .001 else .38)*al
    im = np.clip(im, 0, 1)**(1/2.2)*255+rg.normal(0, 1.1, (H, W, 1)); cv2.imwrite(f'{out}/f{i:04d}.png', np.uint8(np.clip(im, 0, 255)))
