"""Simula o COLAPSO: o líquido parte da forma do frasco e cai. O filme exibe o tempo invertido."""
import os, sys, time; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from _common import *; import numpy as np; from mpm_liquid import Liquid
def bottle(P, z0=.038):
    x, y, z = P[:, 0]-.5, P[:, 1]-.5, P[:, 2]-z0; r = .035
    q = np.abs(np.c_[x, y, z-.17])-(np.array([.125, .062, .17])-r); body = np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0) < r
    return body | ((np.hypot(x, y) < .032) & (z > .3) & (z < .385))
if __name__ == '__main__':
    L = Liquid(bottle, N=88, K=45, mu=.012, wall=.985); print(len(L.x), 'partículas, dt', L.dt); out = work('04'); t0 = time.time()
    r = np.random.default_rng(2); c = L.x-[.5, .5, .2]
    L.v[:] = np.c_[-c[:, 1], c[:, 0], 0*c[:, 0]]*1.5          # leve rotação: respingo com direção
    for f in range(76):
        v, t = L.mesh(res=176, sigma=1.7)                      # res = 2N: uma partícula por célula em repouso (sem moiré)
        np.savez_compressed(f'{out}/m{f:03d}.npz', v=v, f=t); L.advance(1/60 if f < 30 else 1/48, g=-4.2)   # câmera lenta
    print('ok', round(time.time()-t0), 's; altura final', L.x[:, 2].max().round(3))
