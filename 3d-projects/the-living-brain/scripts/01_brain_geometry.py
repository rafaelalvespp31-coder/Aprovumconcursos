"""Geometria do cérebro: MRI (CC0) -> malhas limpas em metros + rede vascular.

Saída: assets/geometry/brain.npz. Não depende do Blender (numpy/scipy/skimage/nibabel).
Eixos: X = direita, Y = anterior, Z = superior. Origem = centro do encéfalo.
"""
import os, sys, time
import numpy as np, nibabel as nib
from scipy import ndimage as ndi
from scipy import sparse
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
from skimage import measure

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
REF, OUT = f"{ROOT}/assets/reference", f"{ROOT}/assets/geometry"
rng = np.random.default_rng(7)
t0 = time.time()
log = lambda *a: print(f"[{time.time()-t0:6.1f}s]", *a, flush=True)


# ---------- utilidades de malha ----------
def adjacency(n, f):
    i = np.concatenate([f[:, 0], f[:, 1], f[:, 2]]); j = np.concatenate([f[:, 1], f[:, 2], f[:, 0]])
    a = sparse.coo_matrix((np.ones(len(i)), (i, j)), (n, n)).tocsr()
    a = a + a.T; a.data[:] = 1
    return a

def smooth(v, f, it, lam=0.5, mu=-0.53):
    """Taubin: suaviza sem encolher."""
    a = adjacency(len(v), f); d = 1 / np.maximum(np.asarray(a.sum(1)).ravel(), 1)
    for _ in range(it):
        for s in (lam, mu):
            v = v + s * (d[:, None] * (a @ v) - v)
    return v

def smooth_scalar(x, f, n, it):
    a = adjacency(n, f); d = 1 / np.maximum(np.asarray(a.sum(1)).ravel(), 1)
    for _ in range(it): x = 0.5 * x + 0.5 * d * (a @ x)
    return x

def normals(v, f):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v)
    for k in range(3): np.add.at(n, f[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)

def outward(v, f):
    vol = np.einsum("ij,ij->i", v[f[:, 0]], np.cross(v[f[:, 1]], v[f[:, 2]])).sum()
    return f if vol > 0 else f[:, ::-1]

def value_noise(p, scale, seed, octaves=3):
    r = np.random.default_rng(seed); out = np.zeros(len(p)); amp = 1
    for _ in range(octaves):
        g = ndi.zoom(r.standard_normal((16, 16, 16)), 1, order=0)
        out += amp * ndi.map_coordinates(g, (p / scale).T, order=3, mode="grid-wrap")
        scale /= 2; amp /= 2
    return out

def largest(v, f):
    n, lab = sparse.csgraph.connected_components(adjacency(len(v), f))
    keep = lab == np.bincount(lab).argmax(); idx = np.cumsum(keep) - 1
    return v[keep], idx[f[keep[f].all(1)]]

def iso(mask, sigma, aff, up=2, level=0.5):
    """Máscara de voxels -> superfície lisa em mm (superamostrada)."""
    idx = np.argwhere(mask); lo = np.maximum(idx.min(0) - 8, 0); hi = idx.max(0) + 9
    m = ndi.gaussian_filter(mask[tuple(slice(a, b) for a, b in zip(lo, hi))].astype(np.float32), sigma)
    m = ndi.zoom(m, up, order=1, grid_mode=False)
    v, f, _, _ = measure.marching_cubes(m, level)
    scale = (hi - lo - 1) / (np.array(m.shape) - 1)
    v = v * scale + lo
    v = v @ aff[:3, :3].T + aff[:3, 3]
    v, f = largest(v, f.astype(np.int64))
    return v, outward(v, f)


# ---------- córtex: superfície pial real ----------
cortex = []
for h in ("lh", "rh"):
    pial, f = nib.freesurfer.read_geometry(f"{REF}/{h}.pial")
    white, _ = nib.freesurfer.read_geometry(f"{REF}/{h}.white")
    sulc = nib.freesurfer.read_morph_data(f"{REF}/{h}.sulc").astype(float)
    f = f.astype(np.int64)
    # pial e branca têm correspondência 1:1: recuar 16% em direção à branca abre os sulcos,
    # como num encéfalo real sem a pressão do crânio.
    v = pial + 0.16 * (white - pial)
    v = smooth(v, f, 3)
    f = outward(v, f)
    s = np.clip(smooth_scalar(sulc, f, len(v), 2) / 10.0, -1.2, 1.4)   # <0 crista, >0 fundo
    cortex.append([v, f, s]); log(h, "verts", len(v), "faces", len(f))

aseg = nib.load(f"{REF}/aseg.mgz"); lab = np.asarray(aseg.dataobj).astype(int)
aff = aseg.header.get_vox2ras_tkr()

# ---------- cerebelo com fólias ----------
cb = np.isin(lab, [7, 8, 46, 47])
cv, cf = iso(ndi.binary_closing(cb, iterations=2), 0.9, aff, up=3)
cv = smooth(cv, cf, 12); cn = normals(cv, cf)
v4 = np.argwhere(lab == 15).mean(0) @ aff[:3, :3].T + aff[:3, 3]            # IV ventrículo
hub = v4 + np.array([0, -4.0, 0])                                          # fastígio: eixo das lâminas
mid = hub[0]
x = (cv[:, 0] - mid); y, z = cv[:, 1] - hub[1], cv[:, 2] - hub[2]
# as lâminas irradiam do fastígio e se curvam para a frente nos hemisférios
yc = y - 0.0085 * x**2 * 0.55
theta = np.unwrap(np.arctan2(z, -yc)[None], axis=1)[0] if False else np.arctan2(z, -yc)
warp = 0.055 * value_noise(cv, 22.0, 3) + 0.018 * value_noise(cv, 7.0, 4)
ph = (theta + warp) * 27.0                                                  # ~fólias/rad
groove = lambda p, k: np.exp(-((np.abs(((p / (2*np.pi)) % 1) - 0.5) / k) ** 1.4))
fol = groove(ph * 2.0, 0.17); fis = groove(ph * 0.47 + 1.3, 0.065); 
ph2 = groove(ph * 4.0 + 2.2 * value_noise(cv, 9.0, 5), 0.2)
vermis = np.exp(-(x / 5.5) ** 2)                                            # sulco paravermiano
par = np.exp(-((np.abs(x) - 8.0) / 2.6) ** 2) * (cv[:, 1] < hub[1])
depth = 0.95 * fol + 2.3 * fis + 0.22 * ph2 + 1.2 * par
cv = cv - cn * depth[:, None]; cv = smooth(cv, cf, 1)
cs = np.clip(1.1 * fis + 0.65 * fol - 0.35, -1, 1.2)
log("cerebelo", len(cv), len(cf))

# ---------- tronco encefálico ----------
bs = np.isin(lab, [16, 28, 60])
bv, bf = iso(ndi.binary_closing(bs, iterations=1), 1.1, aff, up=2)
bv = smooth(bv, bf, 25); bn = normals(bv, bf)
c = bv.mean(0); ang = np.arctan2(bv[:, 0] - c[0], bv[:, 1] - c[1])
low = np.clip((np.percentile(bv[:, 2], 45) - bv[:, 2]) / 8, 0, 1)
strands = groove(ang * 9 + 0.6 * value_noise(bv, 12, 8), 0.12) * low * 0.35  # pirâmides / tratos
medf = np.exp(-((bv[:, 0] - c[0]) / 0.9) ** 2) * (bn[:, 1] > 0.2) * 0.8       # fissura mediana / sulco basilar
pons = groove(bv[:, 2] * 2.6 + 1.2 * value_noise(bv, 9, 9), 0.2) * (1 - low) * 0.14
bv = bv - bn * (strands + medf + pons)[:, None]
bsul = np.clip(strands * 1.5 + medf * 0.6, 0, 1)
log("tronco", len(bv), len(bf))

# ---------- vasos piais: árvore de caminhos mínimos sobre a aracnoide ----------
def envelope(labels):
    m = np.isin(lab, labels); m = ndi.binary_fill_holes(m)
    pad = np.pad(m, 14); d = ndi.distance_transform_edt(~pad)
    dil = d <= 7; er = ndi.distance_transform_edt(dil) > 7                  # fechamento r=7 mm
    er = er[14:-14, 14:-14, 14:-14]
    v, f = iso(er, 1.3, aff, up=1)
    return smooth(v, f, 6), f

def chaikin(p, it=2):
    for _ in range(it):
        q = np.empty((2 * len(p), p.shape[1])); q[0] = p[0]; q[-1] = p[-1]
        q[1:-1:2] = 0.75 * p[:-1] + 0.25 * p[1:]; q[2::2] = 0.25 * p[:-1] + 0.75 * p[1:]
        p = q
    return p

def vessel_tree(ev, ef, crown, roots, targets, rmin, rmax, bias, seed, allpial, alln, tree):
    a = sparse.triu(adjacency(len(ev), ef)).tocoo(); i, j = a.row, a.col
    L = np.linalg.norm(ev[i] - ev[j], axis=1)
    nz = np.exp(0.75 * value_noise(ev, 9.0, seed))                         # tortuosidade
    w = L * (0.18 + bias * 0.5 * (crown[i] + crown[j])) * 0.5 * (nz[i] + nz[j])
    g = sparse.coo_matrix((np.r_[w, w], (np.r_[i, j], np.r_[j, i])), (len(ev),) * 2).tocsr()
    dist, pred, _ = dijkstra(g, indices=roots, return_predecessors=True, min_only=True)
    flow = np.zeros(len(ev))
    for t in targets:                                                      # fluxo a jusante
        k = t
        while k >= 0 and np.isfinite(dist[t]): flow[k] += 1; k = pred[k]
    used = np.where(flow > 0)[0]; rad = rmin * flow[used] ** (1 / 2.6)       # ~lei de Murray
    R = np.zeros(len(ev)); R[used] = np.minimum(rad, rmax)
    # posições por NÓ da árvore (não por ramo): junções continuam coladas depois de suavizar e assentar
    P = ev[used].copy(); loc = np.full(len(ev), -1); loc[used] = np.arange(len(used)); ch = used[pred[used] >= 0]
    a1, b1 = loc[ch], loc[pred[ch]]; W = sparse.coo_matrix((np.r_[R[ch], R[ch]] ** 1.5, (np.r_[a1, b1], np.r_[b1, a1])), (len(used),) * 2).tocsr()
    dg = np.maximum(np.asarray(W.sum(1)).ravel(), 1e-9)[:, None]; ru = R[used]; inner = (np.diff(W.indptr) > 1)[:, None]
    for it in range(7):
        P = np.where(inner, 0.5 * P + 0.5 * (W @ P) / dg, P)
        if it in (1, 3, 5):                                                # assenta nas cristas; atravessa o sulco pela aracnoide
            d, q = tree.query(P); sd = np.einsum("ij,ij->i", P - allpial[q], alln[q])
            k_ = np.clip(1 - (d - 0.8) / 2.0, 0, 1); k_[sd < 0] = 1
            P = P + (allpial[q] + alln[q] * (ru * 0.5)[:, None] - P) * k_[:, None]
    # cada ramo: da ponta até encontrar um nó já percorrido
    seen = np.zeros(len(ev), bool); out = []
    order = sorted(targets, key=lambda t: -dist[t] if np.isfinite(dist[t]) else 0)
    for t in order:
        if not np.isfinite(dist[t]) or seen[t]: continue
        path = [t]; seen[t] = True; k = pred[t]
        while k >= 0:
            path.append(k)
            if seen[k]: break
            seen[k] = True; k = pred[k]
        if len(path) < 5: continue
        p = P[loc[path]].copy(); r = R[path].copy()
        r[-1] = min(r[-1], r[-2] * 1.05)                                       # ramo entra no tronco com o próprio calibre
        # ponta: afina e mergulha na pia; raiz: penetra no sulco em vez de acabar em toco
        nt = min(max(4, int(0.45 * len(r))), 16); r[:nt] *= np.linspace(0.12, 1, nt) ** 0.8
        q0 = tree.query(p[0])[1]; p[0] -= alln[q0] * 0.45
        if k < 0 or pred[path[-1]] < 0:
            q1 = tree.query(p[-1])[1]; dv = -alln[q1]; tg = p[-1] - p[-2]; tg /= np.linalg.norm(tg) + 1e-9
            ext = [p[-1] + tg * a_ + dv * b_ for a_, b_ in ((0.9, 0.5), (1.6, 1.6), (1.9, 3.2), (2.0, 5.5), (2.0, 8.0), (2.0, 11.0))]
            p = np.vstack([p, ext]); r = np.r_[r, r[-1] * np.array([0.95, 0.9, 0.8, 0.65, 0.45, 0.2])]
        out.append(chaikin(np.c_[p, r], 2))
    return out

arteries, veins, capil = [], [], []
for hi, (labels, side) in enumerate((([2, 3, 4, 10, 11, 12, 13, 17, 18, 26], -1), ([41, 42, 43, 49, 50, 51, 52, 53, 54, 58], 1))):
    v, f, s = cortex[hi]; n = normals(v, f); tree = cKDTree(v)
    ev, ef = envelope(labels); en = normals(ev, ef)
    d, q = tree.query(ev); crown = np.clip(1 - d / 2.2, 0, 1)                # 1 = toca crista, 0 = sobre sulco
    c = ev.mean(0); lat = (ev[:, 0] - c[0]) * side
    outer = np.where((en[:, 0] * side > -0.25))[0]                           # evita a face medial
    # artérias: emergem da fissura de Sylvius (ACM); raiz = ponto lateral anterior-inferior sobre sulco
    ylo, yhi = np.percentile(ev[:, 1], [0, 100]); zlo, zhi = np.percentile(ev[:, 2], [0, 100])
    def near(yf, zf, latmin=0.0):
        tgt_y, tgt_z = ylo + yf * (yhi - ylo), zlo + zf * (zhi - zlo)
        cost = (ev[:, 1] - tgt_y) ** 2 + (ev[:, 2] - tgt_z) ** 2 + 150 * crown + 1e5 * (lat < latmin)
        return int(np.argmin(cost))
    mca = [near(0.66, 0.36, 8), near(0.55, 0.42, 12), near(0.45, 0.47, 12)]
    top = [near(y_, 1.0, -30) for y_ in (0.18, 0.32, 0.46, 0.6, 0.74, 0.86)]
    tA = rng.choice(outer, 150, replace=False); tV = rng.choice(outer, 90, replace=False)
    tC = rng.choice(outer, 1500, replace=False)
    args = (v, n, tree)
    arteries += vessel_tree(ev, ef, crown, mca, tA, 0.17, 1.05, 1.0, 20 + hi, *args)
    veins += vessel_tree(ev, ef, crown, top, tV, 0.27, 1.6, 1.5, 30 + hi, *args)
    capil += vessel_tree(ev, ef, crown, mca + top + list(rng.choice(outer, 40)), tC, 0.055, 0.24, 0.35, 40 + hi, *args)
    log("vasos hemisfério", hi, len(arteries), len(veins), len(capil))

# ---------- escala, centro, exportação ----------
allv = np.vstack([cortex[0][0], cortex[1][0], cv, bv])
ctr = (allv.min(0) + allv.max(0)) / 2; S = 1e-3
log("dimensões mm", np.round(np.ptp(allv, axis=0), 1), "raio máx", np.linalg.norm(allv - ctr, axis=1).max().round(1))
save = {}
for name, (v, f, s) in dict(cortex_L=cortex[0], cortex_R=cortex[1], cerebellum=(cv, cf, cs), brainstem=(bv, bf, bsul)).items():
    save[name + "_v"] = ((v - ctr) * S).astype(np.float32); save[name + "_f"] = f.astype(np.int32); save[name + "_s"] = s.astype(np.float32)
for name, vs in dict(arteries=arteries, veins=veins, capillaries=capil).items():
    P = np.vstack(vs); P[:, :3] = (P[:, :3] - ctr) * S; P[:, 3] *= S
    save[name + "_p"] = P.astype(np.float32); save[name + "_n"] = np.array([len(a) for a in vs], np.int32)
    log(name, len(vs), "ramos", len(P), "pontos")
np.savez_compressed(f"{OUT}/brain.npz", **save); log("ok")
