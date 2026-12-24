"""Hiper zoom: aproximação óptica contínua de centenas ou milhares de vezes, em alta resolução.
Zoom não muda a perspectiva. Logo, imagens da MESMA câmera com focais crescentes se encaixam exatamente uma dentro da outra:
bastam alguns níveis de altíssima qualidade; os quadros nascem da reamostragem entre eles, sem ampliar além do que a fonte tem.

  python hyperzoom.py levels plano.json                       zooms em que cada nível deve ser renderizado
  python hyperzoom.py align pasta/                            fotos reais (000.jpg = mais aberta): acha o encaixe por pontos em comum
  python hyperzoom.py compose plano.json pasta/ saida.mp4     monta o vídeo (níveis: 000.png, 001.png, ... 8 ou 16 bits)"""
import argparse, collections, glob, json, os, subprocess, sys, threading
from concurrent.futures import ThreadPoolExecutor
import cv2, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rig import progress


def plan(total, keys, dur, out=(3840, 2160), fps=60, shutter=.5, rmax=2., rmin=1.18, cover=2.):
    """keys = curva de velocidade [(t, v)...] do logaritmo do zoom. rmax: passo entre níveis no trecho rápido; rmin: no trecho lento.
    Um passo maior que rmin só é aceito onde o desfoque de movimento na borda do encaixe cobre `cover` vezes a perda de nitidez."""
    n = int(round(dur * fps)); t = np.arange(n) / fps; lz = np.log(total) * progress(keys, t); lz *= np.log(total) / lz[-1]; z = np.exp(lz); rate = np.gradient(lz, 1 / fps); W = out[0]; L = [1.]
    while L[-1] < total * (1 - 1e-9):
        a = L[-1]
        for r in np.append(np.arange(rmax, rmin, -.04), rmin):
            b = min(a * r, total); m = (z > a * 1.0005) & (z < b); s = z[m] / a; blur = z[m] / b * W / 2 * rate[m] * shutter / fps
            if r <= rmin or np.all((s <= rmin) | (blur >= cover * s)): break
        L.append(float(b))
    return dict(tipo='hiperzoom', total=float(total), saida=list(out), fps=fps, obturador=shutter, duracao=n / fps, z=z.tolist(), niveis=L)


def similarity(s, dx=0., dy=0., rot=0.):
    c, q = s * np.cos(rot), s * np.sin(rot); return np.array([[c, -q, dx], [q, c, dy], [0, 0, 1.]])


def align(files, out=None):
    """Encaixe entre fotos reais: matriz que leva pixels do nível k+1 (centro = 0) aos do nível k. Exige rotação e perspectiva quase iguais."""
    g = [cv2.imread(f, 0) for f in files]; sift = cv2.SIFT_create(8000); K = [sift.detectAndCompute(i, None) for i in g]; M, rep = [], []
    for k in range(len(g) - 1):
        ma = [m for m, n in cv2.BFMatcher().knnMatch(K[k + 1][1], K[k][1], k=2) if m.distance < .75 * n.distance]; c = lambda i: np.array([(i.shape[1] - 1) / 2, (i.shape[0] - 1) / 2])
        if len(ma) < 12: raise SystemExit(f'{files[k + 1]} não encaixa em {files[k]}: só {len(ma)} pontos em comum. Faça uma foto intermediária.')
        p = np.float64([K[k + 1][0][m.queryIdx].pt for m in ma]) - c(g[k + 1]); q = np.float64([K[k][0][m.trainIdx].pt for m in ma]) - c(g[k]); A, ok = cv2.estimateAffinePartial2D(p, q, method=cv2.RANSAC, ransacReprojThreshold=2.)
        A = np.vstack([A, [0, 0, 1]]); ok = ok.ravel() > 0; e = np.linalg.norm(p[ok] @ A[:2, :2].T + A[:2, 2] - q[ok], axis=1); M.append(A.tolist()); rep.append(dict(nivel=k + 1, passo=round(1 / np.hypot(A[0, 0], A[1, 0]), 3), pontos=int(ok.sum()), erro_px=round(float(np.median(e)), 2)))
    if out: json.dump(dict(encaixes=M, relatorio=rep), open(out, 'w'), indent=1)
    return M, rep


def lin(a): a = np.maximum(a, 0); return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4).astype(np.float32)
def srgb(a): return np.where(a <= .0031308, a * 12.92, 1.055 * np.maximum(a, 1e-9) ** (1 / 2.4) - .055)


class Stack:
    """Níveis em luz linear, com as transformações até o último nível (coordenadas em pixels de saída, centro = 0)."""
    def __init__(self, P, files, enc=None, gain=None):
        self.P, self.files = P, files; self.W, self.H = P['saida']; L = P['niveis']; assert len(files) == len(L) or enc, f'{len(files)} imagens para {len(L)} níveis'
        self.lock, self.cache, self.gain = threading.Lock(), {}, gain or [[1., 1., 1.]] * len(files); n = len(files); self.G = [None] * n; self.G[-1] = np.eye(3); s = [cv2.imread(f, cv2.IMREAD_UNCHANGED).shape for f in files] if enc else None
        for k in range(n - 2, -1, -1): self.G[k] = self.G[k + 1] @ (np.linalg.inv(np.array(enc[k])) if enc else similarity(L[k + 1] / L[k]))
        self.dens = [np.hypot(g[0, 0], g[1, 0]) for g in self.G]                                       # pixels do último nível por pixel do nível k
        self.c0 = self.G[0][:2, 2]; self.w0 = self.dens[0] * (s[0][1] / self.W if enc else 1.)
        if enc: self.P = dict(P, total=self.w0 / (s[-1][1] / self.W)); self.wend = s[-1][1] / self.W
        else: self.wend = 1.
    def img(self, k):
        with self.lock:
            if k in self.cache: return self.cache[k]
            if len(self.cache) > 4: del self.cache[min(self.cache)]
            i = cv2.imread(self.files[k], cv2.IMREAD_UNCHANGED); i = i[..., :3]; f = lin(i.astype(np.float32) / (65535 if i.dtype == np.uint16 else 255)) * np.float32(self.gain[k]); self.cache[k] = (f, cv2.GaussianBlur(f, (0, 0), .62)); return self.cache[k]
    def view(self, z):                                                 # matriz: pixel de saída (centro 0) -> último nível; o ponto fixo do zoom é o centro do último nível
        s = self.w0 * (self.wend / self.w0) ** (np.log(z) / np.log(self.P['total']) if self.P['total'] > 1 else 0); c = self.c0 * ((s - self.wend) / max(self.w0 - self.wend, 1e-12)); return similarity(s, *c)
    def sample(self, k, V, mask=False):
        f, soft = self.img(k); h, w = f.shape[:2]; M = np.linalg.inv(self.G[k]) @ V; d = np.hypot(M[0, 0], M[1, 0]); C = similarity(1, (w - 1) / 2, (h - 1) / 2); M = C @ M @ similarity(1, -(self.W - 1) / 2, -(self.H - 1) / 2)
        o = cv2.warpAffine(soft if d > 1.35 else f, M[:2], (self.W, self.H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        if not mask: return o, d
        x, y = np.arange(self.W, dtype=np.float32), np.arange(self.H, dtype=np.float32); fe = min(.07 * w / d, max(2., (self.W - w / d) * .5))      # borda esmaecida, sem moldura; estreita ao sair do quadro, sem salto de nitidez
        X = M[0, 0] * x[None] + M[0, 1] * y[:, None] + M[0, 2]; Y = M[1, 0] * x[None] + M[1, 1] * y[:, None] + M[1, 2]; e = np.minimum(np.minimum(X, w - 1 - X), np.minimum(Y, h - 1 - Y)) / d; m = np.clip((e - 1.5) / fe, 0, 1).astype(np.float32); return o, d, (m * m * (3 - 2 * m))[..., None]
    def at(self, z):
        V = self.view(z); s = np.hypot(V[0, 0], V[1, 0]); ok = [k for k in range(len(self.files)) if self.covers(k, V)]; k = max(ok) if ok else 0; o, d = self.sample(k, V); rho = 1.
        if k + 1 < len(self.files): i, di, m = self.sample(k + 1, V, True); o = o + (i - o) * m; rho = min(1., self.size(k + 1)[1] / di / self.W)
        return o, d, rho                                               # d = pixels da fonte por pixel de saída fora do encaixe (< 1 = ampliado); rho = onde o encaixe termina (fração do quadro)
    def covers(self, k, V):
        M = np.linalg.inv(self.G[k]) @ V; h, w = self.size(k); q = np.array([[sx * (self.W - 1) / 2, sy * (self.H - 1) / 2, 1] for sx in (-1, 1) for sy in (-1, 1)]).T; p = np.abs((M @ q)[:2]).max(1); return p[0] <= (w - 1) / 2 + .6 and p[1] <= (h - 1) / 2 + .6
    def size(self, k):
        if not hasattr(self, 'sz'): self.sz = {}
        if k not in self.sz: self.sz[k] = cv2.imread(self.files[k], cv2.IMREAD_UNCHANGED).shape[:2]
        return self.sz[k]
    def frame(self, z, dlog):
        """Média dos instantes do obturador: desfoque radial verdadeiro. Passo de no máximo ~2,5 px na borda."""
        px = abs(dlog) * self.P['obturador'] * self.W / 2; n = int(np.clip(np.ceil(px / 2.5), 1, 40)); acc = 0; worst = 9.; bare = 1.; T = self.P['total']
        for i in range(n):
            o, d, rho = self.at(float(np.clip(z * np.exp(dlog * self.P['obturador'] * ((i + .5) / n - .5)), 1, T))); acc = acc + o; worst = min(worst, d); bare = max(bare, 1 / d if px * rho < 1.5 / d else 1.)
        return acc / n, worst, px, bare             # bare = maior ampliação que o desfoque de movimento NÃO encobre
    def junctions(self):
        """Confere cada encaixe: diferença de cor (e o ganho que a anula) e deslocamento residual em pixels."""
        r, g = [], [[1., 1., 1.]]
        for k in range(len(self.files) - 1):
            b, a = self.img(k + 1)[0], self.img(k)[0]; h, w = b.shape[:2]; st = 960; A = np.linalg.inv(self.G[k]) @ self.G[k + 1]; S = w / st; M = similarity(1, (a.shape[1] - 1) / 2, (a.shape[0] - 1) / 2) @ A @ similarity(S, 0, 0) @ similarity(1, -(st - 1) / 2, -(h / S - 1) / 2)
            p = cv2.resize(b, (st, int(h / S)), interpolation=cv2.INTER_AREA); q = cv2.warpAffine(a, M[:2], (p.shape[1], p.shape[0]), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP); ratio = q.reshape(-1, 3).mean(0) / p.reshape(-1, 3).mean(0); gp, gq = [cv2.GaussianBlur(cv2.cvtColor(np.clip(i, 0, 1), cv2.COLOR_BGR2GRAY), (0, 0), 1.5) for i in (p, q)]
            (dx, dy), conf = cv2.phaseCorrelate(gp.astype(np.float64), gq.astype(np.float64), cv2.createHanningWindow((gp.shape[1], gp.shape[0]), cv2.CV_64F)); g.append(ratio.tolist()); r.append(dict(encaixe=f'{k}>{k + 1}', cor_pct=round(float(np.abs(ratio - 1).max() * 100), 2), desvio_px_saida=round(float(np.hypot(dx, dy) * S), 2), confianca=round(float(conf), 2)))
        cum = np.cumprod(np.array(g), 0); self.cache.clear(); return r, (cum / cum[-1]).tolist()          # o último nível manda na cor; os outros se ajustam a ele


def _one(S, a):
    i, z, dl = a; f, d, px, bare = S.frame(z, dl); r = np.random.default_rng(i); o = srgb(np.clip(f, 0, 1)) * 65535 + (r.random(f.shape[:2], np.float32) - r.random(f.shape[:2], np.float32))[..., None] * 257 * .5; return np.clip(o, 0, 65535).astype(np.uint16), d, px, bare       # pontilhado de meio nível: degradê sem faixas


def keyframes(px, fps):
    """Quadros-chave só com a imagem em movimento (um por segundo) e um último logo antes de parar: na imagem parada, a troca de quadro-chave aparece como um piscar de nitidez."""
    k = [0]; mov = [i for i, p in enumerate(px) if p >= 1]
    for i in mov:
        if i - k[-1] >= fps: k.append(i)
    return sorted({*k, *mov[-1:]})


def compose(P, files, out, enc=None, crf=14, workers=4, step=1, x265=False):
    z = np.array(P['z']); lz = np.log(z); dl = np.gradient(lz); W, H = P['saida']; fps = P['fps'] / step; S = Stack(P, files, enc); junc, gain = S.junctions(); jobs = [(i, float(z[i]), float(dl[i] * step)) for i in range(0, len(z), step)]
    v = ['-c:v', 'libx265', '-pix_fmt', 'yuv420p10le', '-tag:v', 'hvc1', '-x265-params', 'log-level=error:scenecut=0'] if x265 else ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-sc_threshold', '0']
    v += ['-g', '99999', '-force_key_frames', ','.join(f'{max(0, k / fps - 1e-4):.5f}' for k in keyframes([abs(j[2]) * W / 2 for j in jobs], fps))]
    e = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'bgr48le', '-s', f'{W}x{H}', '-r', str(fps), '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd', *v, '-preset', 'medium', '-crf', str(crf), '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', out], stdin=subprocess.PIPE); D, B, N = [], [], []
    nt = cv2.getNumThreads(); cv2.setNumThreads(1); S.gain = gain; Q = collections.deque()                # fila curta: no máximo 2 x workers quadros 4K na memória
    with ThreadPoolExecutor(workers) as ex:
        for j in jobs + [None] * (2 * workers):
            if len(Q) >= 2 * workers or (j is None and Q): f, d, px, ba = Q.popleft().result(); e.stdin.write(f.tobytes()); D.append(d); B.append(px); N.append(ba)
            if j is not None: Q.append(ex.submit(_one, S, j))
    cv2.setNumThreads(nt)
    e.stdin.close(); assert e.wait() == 0; D, B, N = np.array(D), np.array(B), np.array(N)
    rep = dict(saida=[W, H], fps=fps, quadros=len(D), zoom_total=round(S.P['total'], 1), niveis=len(files), densidade_minima=round(float(D.min()), 3), ampliacao_visivel_max=round(float(N.max()), 3), quadros_amolecidos=int((N > 1.25).sum()), desfoque_borda_px_max=round(float(B.max()), 1), encaixes=junc)
    json.dump(rep, open(os.path.splitext(out)[0] + '.hiperzoom.json', 'w'), ensure_ascii=False, indent=1); return rep


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); p.add_argument('cmd', choices=['levels', 'align', 'compose']); p.add_argument('a'); p.add_argument('b', nargs='?'); p.add_argument('c', nargs='?'); p.add_argument('--crf', type=int, default=14); p.add_argument('--x265', action='store_true'); p.add_argument('--step', type=int, default=1); p.add_argument('--workers', type=int, default=4); a = p.parse_args()
    imgs = lambda d: sorted(f for f in glob.glob(d + '/[0-9][0-9][0-9].*') if f.lower().endswith(('png', 'jpg', 'jpeg', 'tif')))
    if a.cmd == 'levels': print([round(x, 3) for x in json.load(open(a.a))['niveis']])
    elif a.cmd == 'align': print(json.dumps(align(imgs(a.a), a.a + '/encaixes.json')[1], ensure_ascii=False))
    else: j = a.b + '/encaixes.json'; print(json.dumps(compose(json.load(open(a.a)), imgs(a.b), a.c, json.load(open(j))['encaixes'] if os.path.exists(j) else None, a.crf, a.workers, a.step, a.x265), ensure_ascii=False))
