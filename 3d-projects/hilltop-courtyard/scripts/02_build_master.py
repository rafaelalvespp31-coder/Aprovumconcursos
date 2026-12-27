"""CINEMATIC MASTER -> hilltop-courtyard.blend (densidade máxima; nada aqui é reduzido para a web).   uso: a3d 02_build_master.py"""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, numpy as np, common as A, worldlib as W, worldbpy as B, world_def as D
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")); TEX = ROOT + "/textures"

def materials():
    m = {k: B.pbr(k, TEX, k, bump_extra=b) for k, b in (("stone", .0012), ("mortar", .001), ("terracotta", .0008), ("wood", .0004), ("rock", .002), ("bark", .001))}
    m["leaf_cypress"] = B.pbr("leaf_cypress", TEX, "leaf_cypress", translucent=(.9, 1.25, .35)); m["leaf_olive"] = B.pbr("leaf_olive", TEX, "leaf_olive", translucent=(1.0, 1.2, .5)); m["olive_leaf_geo"] = B.flat("olive_leaf_geo", None, .48, vertex=True, translucent=(1.1, 1.35, .45)); m["grass_blade"] = B.flat("grass_blade", None, .55, vertex=True, translucent=(1.1, 1.3, .5))
    m["iron"] = B.flat("iron", (.055, .042, .034), .62, .75, bump=(380, .0006)); m["rope"] = B.flat("rope", (.30, .22, .13), .92, bump=(900, .0012)); m["water"] = B.flat("water", (.004, .007, .006), .04); m["terrain"] = B.terrain_material("terrain", TEX); return m

def regions():
    """Separa a arquitetura em objetos independentes por região."""
    t = lambda c: (c[:, 0] < -8.0) & (c[:, 1] > 6.9); h = lambda c: (c[:, 0] > 5.4) & (c[:, 0] < 13.2) & (np.abs(c[:, 1]) < 6.3); g = lambda c: (np.abs(c[:, 0]) < 3.45) & (c[:, 1] < -11.0)
    return {"TOWER": t, "HOUSE": h, "GATEHOUSE": g, "WALLS": lambda c: ~(t(c) | h(c) | g(c))}

def main():
    sc = A.reset_scene(24); M = materials(); C = {k: A.collection(k) for k in ("TERRAIN", "ARCHITECTURE", "PROPS", "VEGETATION", "ROCKS", "SOURCES")}
    B.to_object("TERRAIN_far", D.far_ring(130, 320), M["terrain"], C["TERRAIN"]); S = D.SIZE
    near = D.terrain_patch(-24, -24, 48, 440, 0); B.to_object("TERRAIN_yard", near, M["terrain"], C["TERRAIN"])
    for i in range(4):
        for j in range(4):
            x, y = -S / 2 + i * S / 4, -S / 2 + j * S / 4; p = D.terrain_patch(x, y, S / 4, 160, 0); c = p["pos"][p["idx"]].mean(1); p["idx"] = p["idx"][~((np.abs(c[:, 0]) < 23.95) & (np.abs(c[:, 1]) < 23.95))]
            if len(p["idx"]): B.to_object(f"TERRAIN_{i}{j}", p, M["terrain"], C["TERRAIN"])
    g = D.arch("master")
    for rn, keep in regions().items(): B.to_object("ARCH_" + rn, [(k, g.merge(k, keep, D.weather if k in ("stone", "mortar") else None)) for k in g.b], M, C["ARCHITECTURE"])
    for i, (n, (x, y), a, s) in enumerate(D.PROPS):
        q = D.prop(n, "master"); ob = B.to_object(f"PROP_{n}_{i:02d}", [(k, q.merge(k)) for k in q.b], M, C["PROPS"]); ob.location = (x, y, float(D.height(np.array([x]), np.array([y]))[0]) - .015); ob.rotation_euler[2] = a; ob.scale = (s,) * 3
    I = D.instances(); src = {}
    def source(n, parts): o = B.to_object("SRC_" + n, parts, M, C["SOURCES"]); src[n] = o
    source("roof_tile", [("terracotta", D.tile_mesh("master"))]); sprig = [W.olive_sprig(s) for s in range(3, 6)]
    for n, (kind, seed) in D.TREES.items():
        w, cards, P = W.tree_mesh(kind, seed, "master", D.NZ); leaf = [("leaf_cypress", {**cards, "tint": np.ones_like(cards["tint"])})] if kind == "cypress" else [("olive_leaf_geo", W.place(sprig[k], P[k::3])) for k in range(3)]; source(n, [("bark", w)] + leaf)
    for k in range(4): source(f"grass_{k}", [("grass_blade", W.grass_tuft(700 + k, 30, 4))]); source(f"rock_{k}", [("rock", W.rock_mesh(40 + k, 5, D.NZ))])
    for n, a in I.items(): B.scatter("INST_" + n, src[n[4:] if n.startswith("far_") else n], a, C["ARCHITECTURE" if n == "roof_tile" else "ROCKS" if n.startswith("rock") else "VEGETATION"])
    for o in src.values(): o.hide_render = True; o.hide_viewport = False; o.location = (0, 0, -400)
    A.apply_render_preset(sc, "lookdev"); sk = B.sky(D.SUN_DIR); a = B.render_sky(sk, ROOT + "/cache/sky.exr", 2048); y, x = np.unravel_index(a.mean(2).argmax(), a.shape[:2]); el = (y + .5) / a.shape[0] * 180 - 90; print("céu: brilho máximo na coluna", x, "elev", round(el, 1), "força", round(sk["bg"].inputs[1].default_value, 4), "sol", D.SUN_DIR.round(2)); np.save(ROOT + "/cache/sky.npy", a)
    hz = a[int(a.shape[0] * .505):int(a.shape[0] * .53)].mean((0, 1)); B.aerial_haze(tuple(float(v) * .8 for v in hz), 2600); json.dump({"haze": (hz * .8).tolist(), "dist": 2600, "exposure": .35}, open(ROOT + "/cache/atmos.json", "w"))
    cams = json.load(open(ROOT + "/config/cameras.json")); sc.frame_start = 1; sc.frame_end = len(cams)
    for i, c in enumerate(cams):
        cd = bpy.data.cameras.new("CAM_" + c["name"]); cd.lens = c["lens"]; cd.clip_end = 5000; cd.clip_start = .05; o = A.link(bpy.data.objects.new(cd.name, cd), A.collection("CAMERA")); p = np.array(c["pos"], float); t = np.array(c["target"], float)
        if c.get("ground"): p[2] += float(D.height(p[:1], p[1:2])[0]); t[2] += float(D.height(t[:1], t[1:2])[0])
        o.location = p; A.look_at(o, t); cd.dof.use_dof = bool(c.get("fstop")); cd.dof.aperture_fstop = c.get("fstop") or 8; cd.dof.focus_distance = float(np.linalg.norm(p - t)); mk = sc.timeline_markers.new(c["name"], frame=i + 1); mk.camera = o; sc.camera = sc.camera or o
    sc.frame_set(1); sc.view_settings.exposure = .35; bpy.context.preferences.filepaths.use_relative_paths = True; out = A.save_blend(ROOT + "/hilltop-courtyard.blend", pack=False); bpy.ops.file.make_paths_relative(); bpy.ops.wm.save_mainfile(compress=True); print("salvo", out, os.path.getsize(out) >> 20, "MB")
if __name__ == "__main__": main()
