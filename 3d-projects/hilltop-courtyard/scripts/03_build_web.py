"""INTERACTIVE WORLD: LODs por setor, GI assada por vértice, instâncias, relevo, colisão -> cache/web_raw (antes da compressão).   uso: a3d 03_build_web.py [--samples 40] [--reuse-gi]"""
import argparse, json, math, os, shutil, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, common as A, worldlib as W, worldbpy as B, world_def as D
from scipy.spatial import cKDTree
import importlib.util
sp = importlib.util.spec_from_file_location("master", os.path.join(os.path.dirname(os.path.abspath(__file__)), "02_build_master.py")); MM = importlib.util.module_from_spec(sp); sp.loader.exec_module(MM)
ap = argparse.ArgumentParser(); ap.add_argument("--samples", type=int, default=40); ap.add_argument("--reuse-gi", action="store_true"); a = ap.parse_args(A.cli_args()); ROOT = MM.ROOT; RAW = ROOT + "/cache/web_raw"; t0 = time.time(); log = lambda *x: print(f"[web {time.time()-t0:5.0f}s]", *x, flush=True)
shutil.rmtree(RAW, ignore_errors=True); os.makedirs(RAW)
NS = int(D.SIZE / D.SECTOR); sect = [(i, j, -D.SIZE / 2 + i * D.SECTOR, -D.SIZE / 2 + j * D.SECTOR) for i in range(NS) for j in range(NS)]
keepf = lambda x, y: (lambda c: (c[:, 0] >= x) & (c[:, 0] < x + D.SECTOR) & (c[:, 1] >= y) & (c[:, 1] < y + D.SECTOR))
G = {l: D.arch(l) for l in (0, 1, 2)}; I = D.instances(); wz = lambda k: D.weather if k in ("stone", "mortar") else None
full = lambda l: [(k, G[l].merge(k, None, wz(k))) for k in G[l].b]
res0 = lambda x, y: 64 if max(abs(x + 16), abs(y + 16)) > 33 else 128
terr0 = {(i, j): D.terrain_patch(x, y, D.SECTOR, res0(x, y), 0) for i, j, x, y in sect}
def placed(n, xy, rot, s, lvl):
    q = D.prop(n, lvl); z = float(D.height(np.array([xy[0]]), np.array([xy[1]]))[0]) - .015; R = W.rotz(rot); out = []
    for k in q.b: m = q.merge(k); m["pos"] = (m["pos"] @ R.T * s + [xy[0], xy[1], z]).astype(np.float32); m["nor"] = (m["nor"] @ R.T).astype(np.float32); out.append((k, m))
    return out
props = {l: [placed(n, xy, r, s, l) for n, xy, r, s in D.PROPS] for l in (0, 1, 2)}
def tiles_joined(l): p, R, s, _ = W.inst_xform(I["roof_tile"]); m = D.tile_mesh(l); M = R.as_matrix(); v = len(m["pos"]); P = np.einsum("nij,vj->nvi", M, m["pos"]) * s[:, None, None] + p[:, None]; N = np.einsum("nij,vj->nvi", M, m["nor"]); return {"pos": P.reshape(-1, 3).astype(np.float32), "nor": N.reshape(-1, 3).astype(np.float32), "uv": np.tile(m["uv"], (len(p), 1)), "tint": np.ones((len(p) * v, 3), np.float32), "idx": (m["idx"][None] + (np.arange(len(p)) * v)[:, None, None]).reshape(-1, 3)}, v

# ------------------------------------------------------------------ bake de iluminação global
gi_file = ROOT + "/cache/gi.npz"; arch0 = full(0); T1, tv = tiles_joined(1); cat = lambda ms, k: np.vstack([m[k] for m in ms]); aM = [m for _, m in arch0 if m]; tM = [terr0[(i, j)] for i, j, *_ in sect]; pM = [m for p in props[0] for _, m in p]
if a.reuse_gi and os.path.exists(gi_file): gi = dict(np.load(gi_file))
else:
    sc = A.reset_scene(24); M = MM.materials(); col = A.collection("BAKE"); A.apply_render_preset(sc, "lookdev"); obs = {"arch": B.to_object("arch", [x for x in arch0 if x[1]], M, col), "terrain": B.to_object("terrain", [("terrain", m) for m in tM], {"terrain": M["terrain"]}, col), "props": B.to_object("props", [(k, m) for p in props[0] for k, m in p], M, col), "tiles": B.to_object("tiles", [("terracotta", T1)], M, col)}
    B.to_object("far", D.far_ring(60, 120), M["terrain"], col)
    for n in D.TREES: o = B.to_object("S_" + n, D.asset_lods(n)[0], M, col); o.hide_render = True; B.scatter("I_" + n, o, I[n], col); o.location = (0, 0, -500)
    sk = B.sky(D.SUN_DIR); B.render_sky(sk, ROOT + "/cache/tmp_sky.exr", 256); log("assando", {k: len(o.data.vertices) for k, o in obs.items()}); gi = B.bake_gi(list(obs.values()), a.samples)
    parts = {"arch": aM, "terrain": tM, "props": pM, "tiles": [T1]}
    for k, ms in parts.items():                                                            # denoise: média entre vértices vizinhos no espaço com normal parecida
        P, N = cat(ms, "pos"), cat(ms, "nor"); r = {"terrain": .9, "arch": .22, "props": .08, "tiles": .25}[k]; Q = np.c_[P / r, N * 1.4]; tr = cKDTree(Q); g = gi[k]
        for _ in range(2): d, q = tr.query(Q, k=9, workers=3); w = np.exp(-d ** 2 * .8); g = (g[q] * w[..., None]).sum(1) / w.sum(1)[:, None]
        gi[k] = g.astype(np.float32)
    np.savez(gi_file, **gi); log("GI pronta", {k: v.mean(0).round(2).tolist() for k, v in gi.items()})
VIS = {k: gi[k][:, :3].max(1) > .06 for k in gi}                                          # vértices enterrados em outras pedras ficam pretos e não servem de referência
KD = {k: (cKDTree(np.c_[cat(ms, "pos"), cat(ms, "nor") * w][VIS[k]]), w) for k, ms, w in (("arch", aM, .35), ("terrain", tM, .2), ("props", pM, .12))}
def light(m, k):
    if m is None: return None
    t, w = KD[k]; d, q = t.query(np.c_[m["pos"], m["nor"] * w], k=3, workers=3); ww = 1 / (d + 1e-3); g = (gi[k][VIS[k]][q] * ww[..., None]).sum(1) / ww.sum(1)[:, None]; m["gi"] = np.c_[np.sqrt(np.clip(g[:, :3] / 8, 0, 1)), np.clip(g[:, 3], 0, 1)].astype(np.float32); m = dict(m); m["tint"] = np.clip(m["tint"] * .5, 0, 1); return m      # codificação: gi=8*x², tom=2*x

# ------------------------------------------------------------------ setores
world = {"format": "a3d-world/1", "name": "hilltop-courtyard", "sectorSize": D.SECTOR, "size": D.SIZE, "sectors": [], "assets": {}, "props": []}; tg = gi["tiles"].reshape(-1, tv, 4).mean(1); tris = {0: 0, 1: 0, 2: 0}
gkd = cKDTree(cat(tM, "pos")[:, :2]); order = ["roof_tile", *D.TREES, *[f"grass_{k}" for k in range(4)], *[f"rock_{k}" for k in range(4)]]
def inst_bin(path, X, g):
    p, R, s, tone = W.inst_xform(X); q = R.as_quat(); rows = np.c_[W.yup(p), q[:, 0], q[:, 2], -q[:, 1], q[:, 3], s, tone, np.sqrt(np.clip(g[:, :3] / 8, 0, 1)), g[:, 3]].astype("<f4"); os.makedirs(os.path.dirname(path), exist_ok=True); rows.tofile(path); return len(rows)
for i, j, x, y in sect:
    f = keepf(x, y); sid = f"s{i}{j}"; e = {"id": sid, "center": [x + D.SECTOR / 2, 0, -(y + D.SECTOR / 2)], "lods": [], "instances": {}}; lo, hi = 1e9, -1e9
    for l in (0, 1, 2):
        ps = [(k, light(G[l].merge(k, f, wz(k)), "arch")) for k in G[l].b]; tp = D.terrain_patch(x, y, D.SECTOR, {0: res0(x, y), 1: 24, 2: 8}[l]); tw = tp["tint"].copy(); tp = light(tp, "terrain"); tp["tint"] = tw; ps.append(("terrain", tp)); zz = np.concatenate([m["pos"][:, 2] for _, m in ps if m]); lo, hi = min(lo, zz.min()), max(hi, zz.max()); n = W.write_glb(f"{RAW}/sectors/{sid}_l{l}.glb", ps); e["lods"].append({"url": f"sectors/{sid}_l{l}.glb", "tris": n}); tris[l] += n
    e["y"] = [float(lo), float(hi)]
    for n in order:
        X = I[n]; k = f(X[:, :2]); X = X[k]
        if not len(X): continue
        g = tg[k] if n == "roof_tile" else gi["terrain"][gkd.query(X[:, :2])[1]].copy()
        if n in D.TREES: g[:, :3] = np.maximum(g[:, :3], np.median(gi["terrain"][:, :3], 0)); g[:, 3] = 1
        e["instances"][n] = {"url": f"instances/{sid}_{n}.bin", "count": inst_bin(f"{RAW}/instances/{sid}_{n}.bin", X, g)}
    world["sectors"].append(e)
log("setores", tris)
mg = np.r_[np.median(gi["terrain"][:, :3], 0), 1]
world["far"] = {"url": "far.glb", "instances": {n: {"url": f"instances/{n}.bin", "count": inst_bin(f"{RAW}/instances/{n}.bin", I[n], np.tile(mg, (len(I[n]), 1)))} for n in I if n.startswith("far_")}}
fr = D.far_ring(); fr["gi"] = np.c_[np.tile(np.sqrt(mg[:3] / 8), (len(fr["pos"]), 1)), np.ones(len(fr["pos"]))].astype(np.float32); W.write_glb(f"{RAW}/far.glb", [("terrain", fr)])
def canopy(n, parts):
    """Transmitância da copa por vértice (Beer-Lambert sobre a densidade de folhas do LOD0): r = céu, a = sol a ~27 graus, média em azimute."""
    kind = "grass" if n.startswith("grass") else "tree" if "olive" in n or "cypress" in n else None
    if not kind: return
    if kind == "grass":
        for _, m in parts: h = np.clip(m["pos"][:, 2] / .22, 0, 1); m["gi"] = np.c_[np.repeat((.35 + .65 * h)[:, None], 3, 1), .30 + .70 * h].astype(np.float32)
        return
    C = CAN.setdefault(n.removeprefix("far_"), None) or CAN.__setitem__(n.removeprefix("far_"), (lambda c: (cKDTree(c), len(c)))(D.asset_lods(n.removeprefix("far_"))[0][1][1]["pos"][::3])) or CAN[n.removeprefix("far_")]
    tr, N = C; R = .28; vol = 4 / 3 * math.pi * R ** 3; sig = .42 if "olive" in n else .30
    def trans(P, dirs, area):
        out = np.zeros(len(P))
        for d in dirs:
            tau = sum(tr.query_ball_point(P + np.array(d) * t, R, return_length=True, workers=3) for t in (.35, .8, 1.3, 1.9)) / vol * .5 * area; out += np.exp(-tau)
        return out / len(dirs)
    el = math.radians(27); up = [(0, 0, 1)] + [(math.cos(a) * .8, math.sin(a) * .8, .6) for a in np.arange(5) * 2 * math.pi / 5]; su = [(math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)) for a in np.arange(6) * math.pi / 3]
    for _, m in parts: a = sig * .055; s_, u_ = trans(m["pos"].astype(float), su, a), trans(m["pos"].astype(float), up, a); m["gi"] = np.c_[np.repeat((.08 + .92 * u_)[:, None], 3, 1), .06 + .94 * s_].astype(np.float32); m["_dbg"] = (u_.mean(), s_.mean())
    if "cypress" in n: w = parts[0][1]; w["tint"] = w["tint"] * np.where(w["pos"][:, 2:3] > .9, np.float32([[.16, .20, .11]]), 1).astype(np.float32); w["gi"][w["pos"][:, 2] > .9] *= .35   # eixo encoberto pela folhagem
CAN = {}
dist = {"roof_tile": [16, 55], "grass": [9, 24], "rock": [18, 60], "tree": [22, 60]}
for n in order + [k for k in I if k.startswith("far_")]:
    L = D.asset_lods(n); us = []
    for l, parts in enumerate(L):
        canopy(n, parts)
        for k, m in parts: m["tint"] = np.clip(m["tint"] * .5, 0, 1)
        us.append({"url": f"assets/{n}_l{l}.glb", "tris": W.write_glb(f"{RAW}/assets/{n}_l{l}.glb", parts)})
    world["assets"][n] = {"lods": us, "distances": dist["grass" if n.startswith("grass") else "rock" if n.startswith("rock") else "roof_tile" if n == "roof_tile" else "tree"], "kind": "grass" if n.startswith("grass") else "far" if n.startswith("far") else "tree" if n in D.TREES else "solid"}
for q, (n, xy, r, s) in enumerate(D.PROPS):
    us = [{"url": f"props/{n}_{q:02d}_l{l}.glb", "tris": W.write_glb(f"{RAW}/props/{n}_{q:02d}_l{l}.glb", [(k, light(m, "props")) for k, m in props[l][q]])} for l in (0, 1)]; world["props"].append({"id": f"{n}_{q:02d}", "lods": us, "center": [xy[0], float(D.height(np.array([xy[0]]), np.array([xy[1]]))[0]) + .5, -xy[1]], "distance": 14})
cv = np.zeros((768, 768), np.float32)
for k in range(4): X = I[f"grass_{k}"]; np.add.at(cv, (np.clip(((-X[:, 1] / D.SIZE + .5) * 768).astype(int), 0, 767), np.clip(((X[:, 0] / D.SIZE + .5) * 768).astype(int), 0, 767)), X[:, 4])
from scipy.ndimage import gaussian_filter
cv = gaussian_filter(cv, 1.1); (np.clip(cv / np.percentile(cv[cv > .02], 80), 0, 1) * 255).astype(np.uint8).tofile(f"{RAW}/cover.bin"); world["cover"] = {"url": "cover.bin", "n": 768}
# ------------------------------------------------------------------ relevo, colisão, céu, metadados
n = 385; g = np.linspace(-D.SIZE / 2, D.SIZE / 2, n); X, Y = np.meshgrid(g, g); Z = D.height(X, Y)[::-1]; z0, z1 = float(Z.min()), float(Z.max()); ((Z - z0) / (z1 - z0) * 65535).astype("<u2").tofile(f"{RAW}/height.bin"); world["heightmap"] = {"url": "height.bin", "n": n, "size": D.SIZE, "min": z0, "max": z1}
bx, cy = D.colliders(); world["colliders"] = {"boxes": [[b[0], -b[1], b[2], b[3], b[4], b[5], b[6]] for b in bx], "cylinders": [[c[0], -c[1], c[2], c[3], c[4]] for c in cy]}
yu = lambda p: [p[0], p[2], -p[1]]; world["pois"] = [{**p, "center": yu(p["center"]), **({"pass": [yu(q) for q in p["pass"]]} if "pass" in p else {})} for p in D.POIS]
at = json.load(open(ROOT + "/cache/atmos.json")); world["sun"] = {"dir": yu(D.SUN_DIR.tolist()), "irradiance": 4.2, "color": [1.0, .80, .58]}; world["atmosphere"] = at; world["spawn"] = {"pos": [2.0, 0, 27], "look": [0, 2.6, 13]}
world["textures"] = {"stone": 1, "mortar": 1, "terracotta": 1, "wood": 1, "rock": 1, "bark": 1, "leaf_olive": 1, "leaf_cypress": 1, "dirt": 1, "grass": 1}
world["materials"] = {**{k: {"tex": k, **({"double": 1} if k == "terracotta" else {})} for k in ("stone", "mortar", "terracotta", "wood", "rock", "bark")}, "leaf_olive": {"tex": "leaf_olive", "color": [.62, .72, .46], "leaf": [.9, 1.15, .4]}, "leaf_cypress": {"tex": "leaf_cypress", "color": [.72, .78, .62], "leaf": [.55, .68, .26]}, "grass_blade": {"color": [1, 1, 1], "roughness": .6, "leaf": [.75, .9, .32]}, "iron": {"color": [.055, .042, .034], "roughness": .6, "metalness": .75}, "rope": {"color": [.30, .22, .13], "roughness": .92}, "water": {"color": [.004, .007, .006], "roughness": .04}, "terrain": {"terrain": ["grass", "dirt", "rock"], "sizes": [1.8, 2.4, 3.0]}}
def write_hdr(path, x):
    h, w = x.shape[:2]; m = x.max(2); fr_, ex = np.frexp(np.maximum(m, 1e-9)); k = fr_ * 256 / np.maximum(m, 1e-9); q = np.dstack([np.clip(x * k[..., None], 0, 255), ex + 128]).astype(np.uint8)
    with open(path, "wb") as fh:
        fh.write(f"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y {h} +X {w}\n".encode())
        for row in q:
            fh.write(bytes([2, 2, w >> 8, w & 255]))
            for c in range(4):
                v = row[:, c]; p = 0; br = np.r_[np.where(np.diff(v) != 0)[0] + 1, w]; st = np.r_[0, br[:-1]]; ln = br - st; lit = bytearray()
                def flush():
                    for s in range(0, len(lit), 128): z = lit[s:s + 128]; fh.write(bytes([len(z)]) + bytes(z))
                    lit.clear()
                for s, l in zip(st, ln):
                    if l < 4: lit.extend([v[s]] * l); continue
                    flush()
                    while l > 0: t = min(l, 127); fh.write(bytes([128 + t, v[s]])); l -= t
                flush()
sky = np.load(ROOT + "/cache/sky.npy")[::-1].copy(); sky[sky.shape[0] // 2 + 6:] = np.array([.16, .14, .10]) * float(mg[0]) * 1.4 / math.pi * 2          # abaixo do horizonte: rebatida média do chão
write_hdr(f"{RAW}/sky_2048.hdr", sky); s2 = (sky[::2, ::2] + sky[1::2, ::2] + sky[::2, 1::2] + sky[1::2, 1::2]) / 4; write_hdr(f"{RAW}/sky_1024.hdr", s2); world["sky"] = {"high": "sky_2048.hdr", "low": "sky_1024.hdr"}
world["title"] = "Pátio na colina"; world["lead"] = "Uma propriedade de pedra entre oliveiras e ciprestes, no fim da tarde. Ande pelo pátio, voe sobre os telhados ou descreva um movimento de câmera."
world["tour"] = "Sobrevoe a propriedade, aproxime-se da torre, contorne sua estrutura e atravesse o portão principal."; world["propNames"] = {"well": "Poço", "pot_a": "Ânfora", "pot_b": "Vaso largo", "pot_c": "Vaso pequeno", "bench": "Banco", "table": "Mesa", "barrel": "Barril", "logs": "Pilha de lenha"}
json.dump(world, open(f"{RAW}/world.json", "w"), separators=(",", ":")); log("pronto", sum(os.path.getsize(os.path.join(d, f)) for d, _, fs in os.walk(RAW) for f in fs) >> 20, "MB brutos")
