"""Matchmove planar: SIFT contra a arte de referência + refino por fluxo óptico; pose 3D por PnP."""
import cv2, numpy as np

def track(frames, art, detail=6000):
    """frames: lista de imagens BGR. art: arte plana de referência. -> homografias arte->quadro (n,3,3) e nº de inliers."""
    sift = cv2.SIFT_create(detail, contrastThreshold=.01); ga = cv2.cvtColor(art, cv2.COLOR_BGR2GRAY); ga = cv2.GaussianBlur(ga, (0, 0), 1.2); ka, da = sift.detectAndCompute(ga, None); m = cv2.FlannBasedMatcher(dict(algorithm=1, trees=5), dict(checks=64)); Hs, inl = [], []
    for im in frames:
        g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY); k, d = sift.detectAndCompute(g, None); good = [a for a, b in m.knnMatch(da, d, k=2) if a.distance < .75*b.distance]
        A = np.float32([ka[x.queryIdx].pt for x in good]); B = np.float32([k[x.trainIdx].pt for x in good]); H, ms = cv2.findHomography(A, B, cv2.USAC_MAGSAC, 2.)
        # refino: compara o quadro com a arte já deformada e corrige o resíduo subpixel
        for _ in range(2):
            w = cv2.warpPerspective(ga, H, g.shape[::-1], borderValue=235); mk = cv2.erode(cv2.warpPerspective(np.full_like(ga, 255), H, g.shape[::-1]), np.ones((15, 15))); p = cv2.goodFeaturesToTrack(w, 500, .01, 9, mask=mk); q, st, _e = cv2.calcOpticalFlowPyrLK(w, g, p, None, winSize=(21, 21), maxLevel=2); ok = st.ravel() == 1; dH, ms2 = cv2.findHomography(p[ok], q[ok], cv2.USAC_MAGSAC, 1.)
            if dH is not None and ms2.sum() > 30: H = dH@H
        Hs.append(H/H[2, 2]); inl.append(int(ms.sum()))
    return np.array(Hs), inl

def corners(Hs, w, h):
    c = np.float32([[0, 0], [w, 0], [w, h], [0, h]])[None]; return np.array([cv2.perspectiveTransform(c, H.astype(np.float64))[0] for H in Hs])

def smooth_corners(C, sigma=1.):
    """Suaviza o tremor do rastreamento sem atrasar o movimento."""
    from scipy.ndimage import gaussian_filter1d; return gaussian_filter1d(C, sigma, axis=0, mode='nearest')

def pose(C, size, K):
    """Pose da câmera em relação à folha (centro na origem, x à direita, y para cima, z saindo do papel)."""
    w, h = size; O = np.float32([[-w/2, h/2, 0], [w/2, h/2, 0], [w/2, -h/2, 0], [-w/2, -h/2, 0]]); return [cv2.solvePnP(O, c.astype(np.float32), K, None, flags=cv2.SOLVEPNP_IPPE)[1:] for c in C]
