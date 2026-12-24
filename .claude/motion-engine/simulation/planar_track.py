"""Matchmove planar: ASIFT no 1º quadro, propagação com refino por fluxo óptico contra a arte (sem deriva); pose por PnP."""
import cv2, numpy as np

def _init(ga, g):
    """Primeira homografia, tolerante a vista oblíqua. Pares únicos (1 para 1): repetições colapsam a solução num ponto."""
    f = cv2.AffineFeature_create(cv2.SIFT_create(1500, contrastThreshold=.02)); ka, da = f.detectAndCompute(ga, None); k, d = f.detectAndCompute(g, None)
    M = cv2.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=64)).knnMatch(da, d, k=2); best = {}
    for x, y in (m for m in M if len(m) == 2):
        if x.distance < .75*y.distance:
            q = tuple(np.round(k[x.trainIdx].pt).astype(int)//2)
            if q not in best or x.distance < best[q].distance: best[q] = x
    G = list(best.values()); H, ms = cv2.findHomography(np.float32([ka[x.queryIdx].pt for x in G]), np.float32([k[x.trainIdx].pt for x in G]), cv2.USAC_MAGSAC, 2.5)
    if H is None or ms.sum() < 30: raise RuntimeError('folha não encontrada no primeiro quadro')
    return H

def track(frames, art):
    """frames: imagens BGR em ordem. art: arte plana. -> homografias arte->quadro (n,3,3) e inliers do refino."""
    z = min(1, 1.15*frames[0].shape[1]/art.shape[1]); ga = cv2.cvtColor(cv2.resize(art, None, fx=z, fy=z, interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY); ga = cv2.GaussianBlur(ga, (0, 0), .7); Z = np.diag([z, z, 1.]); Hs, inl = [], []; H = None; V = np.eye(3)
    for n, im in enumerate(frames):
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); sz = g.shape[::-1]
        if H is None: H = _init(ga, g)
        else: H = V@H                                               # previsão: repete o último deslocamento
        P0 = Hs[-1] if Hs else None
        for it in range(4):
            w = cv2.warpPerspective(ga, H, sz, flags=cv2.INTER_AREA, borderValue=235); mk = cv2.erode(cv2.warpPerspective(np.full_like(ga, 255), H, sz), np.ones((15, 15))); p = cv2.goodFeaturesToTrack(w, 500, .01, 8, mask=mk)
            if p is None: raise RuntimeError(f'rastreamento perdido no quadro {n+1}')
            q, st, _ = cv2.calcOpticalFlowPyrLK(w, g, p, None, winSize=(21, 21), maxLevel=3 if it == 0 else 1); ok = st.ravel() == 1; dH, ms = cv2.findHomography(p[ok], q[ok], cv2.USAC_MAGSAC, 2. if it == 0 else .8)
            if dH is None or ms.sum() < 40: raise RuntimeError(f'rastreamento perdido no quadro {n+1}')
            H = dH@H
        A = H@Z; A /= A[2, 2]; Hs.append(A); inl.append(int(ms.sum()))
        if P0 is not None: V = A@np.linalg.inv(P0)
    return np.array(Hs), inl

def corners(Hs, w, h):
    c = np.float32([[0, 0], [w, 0], [w, h], [0, h]])[None]; return np.array([cv2.perspectiveTransform(c, H.astype(np.float64))[0] for H in Hs])

def smooth_corners(C, sigma=1.):
    """Suaviza o tremor do rastreamento sem atrasar o movimento."""
    from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(C, sigma, axis=0, mode='nearest')

def pose(C, size, K):
    """Pose da câmera em relação à folha (centro na origem, x à direita, y para cima, z saindo do papel)."""
    w, h = size; O = np.float32([[-w/2, h/2, 0], [w/2, h/2, 0], [w/2, -h/2, 0], [-w/2, -h/2, 0]]); return [cv2.solvePnP(O, c.astype(np.float32), K, None, flags=cv2.SOLVEPNP_IPPE)[1:] for c in C]
