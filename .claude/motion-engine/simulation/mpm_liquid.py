"""Líquido 3D por MLS-MPM (Hu et al., 2018), fracamente compressível, em numba.
Existe porque o Mantaflow do pacote `bpy` 5.3.1 falha ao iniciar neste ambiente.
Domínio unitário [0,1]^3; gravidade em unidades/s²; eixo z para cima."""
import numpy as np, numba as nb
from scipy.ndimage import gaussian_filter


@nb.njit(fastmath=True, cache=True)
def _step(x, v, C, J, N, dt, g, K, mu, vol, mass, gv, gm, wall):
    dx = 1. / N; inv = float(N); gv[:] = 0; gm[:] = 0; k4 = 4 * inv * inv; w = np.empty((3, 3))
    for p in range(len(x)):
        b0 = int(x[p, 0]*inv-.5); b1 = int(x[p, 1]*inv-.5); b2 = int(x[p, 2]*inv-.5); f0 = x[p, 0]*inv-b0; f1 = x[p, 1]*inv-b1; f2 = x[p, 2]*inv-b2
        for a, f in ((0, f0), (1, f1), (2, f2)): w[0, a] = .5*(1.5-f)**2; w[1, a] = .75-(f-1)**2; w[2, a] = .5*(f-.5)**2
        s = -dt*vol*k4*K*(J[p]-1)*J[p]; m = -dt*vol*k4*mu
        for i in range(3):
            for j in range(3):
                for k in range(3):
                    d0 = (i-f0)*dx; d1 = (j-f1)*dx; d2 = (k-f2)*dx; W = w[i, 0]*w[j, 1]*w[k, 2]; a = b0+i; b = b1+j; c = b2+k; gm[a, b, c] += W*mass
                    for r in range(3):
                        dr = (d0, d1, d2)[r]
                        Cd = C[p, r, 0]*d0+C[p, r, 1]*d1+C[p, r, 2]*d2; Ct = C[p, 0, r]*d0+C[p, 1, r]*d1+C[p, 2, r]*d2
                        gv[a, b, c, r] += W*(mass*(v[p, r]+Cd)+s*dr+m*(Cd+Ct))
    for a in range(N):
        for b in range(N):
            for c in range(N):
                if gm[a, b, c] > 0:
                    for r in range(3): gv[a, b, c, r] /= gm[a, b, c]
                    gv[a, b, c, 2] += dt*g
                    if a < 3 and gv[a, b, c, 0] < 0: gv[a, b, c, 0] = 0
                    if a > N-4 and gv[a, b, c, 0] > 0: gv[a, b, c, 0] = 0
                    if b < 3 and gv[a, b, c, 1] < 0: gv[a, b, c, 1] = 0
                    if b > N-4 and gv[a, b, c, 1] > 0: gv[a, b, c, 1] = 0
                    if c < 3:
                        if gv[a, b, c, 2] < 0: gv[a, b, c, 2] = 0
                        gv[a, b, c, 0] *= wall; gv[a, b, c, 1] *= wall
                    if c > N-4 and gv[a, b, c, 2] > 0: gv[a, b, c, 2] = 0
    for p in range(len(x)):
        b0 = int(x[p, 0]*inv-.5); b1 = int(x[p, 1]*inv-.5); b2 = int(x[p, 2]*inv-.5); f0 = x[p, 0]*inv-b0; f1 = x[p, 1]*inv-b1; f2 = x[p, 2]*inv-b2
        for a, f in ((0, f0), (1, f1), (2, f2)): w[0, a] = .5*(1.5-f)**2; w[1, a] = .75-(f-1)**2; w[2, a] = .5*(f-.5)**2
        v[p] = 0; C[p] = 0
        for i in range(3):
            for j in range(3):
                for k in range(3):
                    W = w[i, 0]*w[j, 1]*w[k, 2]; d = (i-f0, j-f1, k-f2)
                    for r in range(3):
                        u = W*gv[b0+i, b1+j, b2+k, r]; v[p, r] += u
                        for q in range(3): C[p, r, q] += 4*inv*u*d[q]
        for r in range(3): x[p, r] = min(1-2.01*dx, max(2.01*dx, x[p, r]+dt*v[p, r]))
        J[p] = min(1.1, max(.6, J[p]*(1+dt*(C[p, 0, 0]+C[p, 1, 1]+C[p, 2, 2]))))


class Liquid:
    def __init__(self, inside, N=96, K=60., mu=.02, ppc=8, wall=1., seed=1):
        """inside(P)->bool define a forma inicial; ppc = partículas por célula."""
        r = np.random.default_rng(seed); m = round(N*ppc**(1/3)); q = (np.arange(m)+.5)/m   # grade com leve perturbação: superfície sem ruído
        P = np.stack(np.meshgrid(q, q, q, indexing='ij'), -1).reshape(-1, 3); P = P+r.uniform(-.15, .15, P.shape)/m; self.x = P[inside(P)].astype(np.float64); n = len(self.x)
        self.v = np.zeros((n, 3)); self.C = np.zeros((n, 3, 3)); self.J = np.ones(n); self.N, self.K, self.mu, self.wall = N, K, mu, wall
        self.vol = 1/N**3/ppc; self.gv = np.zeros((N, N, N, 3)); self.gm = np.zeros((N, N, N)); self.ppc = ppc
        self.dt = .32/N/np.sqrt(K)
    def advance(self, T, g=-9.8):
        n = int(np.ceil(T/self.dt))
        for _ in range(n): _step(self.x, self.v, self.C, self.J, self.N, T/n, g, self.K, self.mu, self.vol, self.vol, self.gv, self.gm, self.wall)
    def mesh(self, res=160, sigma=1.9, level=.45):
        """Superfície por marching cubes da densidade de partículas; vértices em [0,1]^3."""
        from skimage.measure import marching_cubes
        H, _ = np.histogramdd(self.x, bins=res, range=[(0, 1)]*3); H = gaussian_filter(H.astype(np.float32)/(self.ppc*(self.N/res)**3), sigma)
        v, f, _, _ = marching_cubes(np.pad(H, 1), level); return ((v-.5)/res).astype(np.float32), f[:, ::-1].astype(np.int32)
