"""Mundo no Blender: materiais PBR por imagem, relevo com mistura por altura, instâncias, céu e bake de GI por vértice."""
import math
import os

import bpy
import numpy as np
import common as A
import worldlib as W
from mathutils import Vector


def img(path, data=False):
    im = bpy.data.images.load(path, check_existing=True)
    if data: im.colorspace_settings.name = "Non-Color"
    return im


def pbr(name, texdir, tex, *, uv="UVMap", bump_extra=0.0, translucent=None, rough_add=0.0, sat=1.0):
    """Principled com base/normal/ORM + tom por vértice (`tint`) e por instância (`tone`)."""
    mat, n, out = A.new_material(name); u = n.add("ShaderNodeUVMap", {"uv_map": uv}).outputs[0]
    t = lambda k, d: n.add("ShaderNodeTexImage", {"image": img(f"{texdir}/{tex}_{k}.png", d)}, {"Vector": u})
    b = t("base", False); o = n.add("ShaderNodeSeparateColor", inputs={0: t("orm", True).outputs[0]}); tint = n.add("ShaderNodeAttribute", {"attribute_name": "tint"}).outputs["Color"]
    tone = n.add("ShaderNodeAttribute", {"attribute_name": "tone", "attribute_type": "INSTANCER"}).outputs["Factor"]; tone = n.math("ADD", tone, n.math("LESS_THAN", tone, .01))
    col = n.mix(1, b.outputs[0], tint, "MULTIPLY"); tv = n.add("ShaderNodeCombineXYZ", inputs={0: tone, 1: tone, 2: tone}).outputs[0]; col = n.mix(1, col, tv, "MULTIPLY")
    nm = n.add("ShaderNodeNormalMap", {"uv_map": uv}, {"Strength": 1.0, "Color": t("normal", True).outputs[0]}).outputs[0]
    if bump_extra: nm = n.add("ShaderNodeBump", inputs={"Height": n.noise(n.add("ShaderNodeNewGeometry").outputs["Position"], 420, 5, .6), "Distance": bump_extra, "Normal": nm}).outputs[0]
    p = n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": col, "Roughness": n.math("ADD", o.outputs[1], rough_add, clamp=True), "Normal": nm, "IOR": 1.45}); sh = p.outputs[0]
    if translucent:
        tr = n.add("ShaderNodeBsdfTranslucent", inputs={"Color": n.mix(1, col, translucent, "MULTIPLY")}).outputs[0]; m = n.add("ShaderNodeMixShader", inputs={0: .38}); n.set(m, 1, sh); n.set(m, 2, tr); tp = n.add("ShaderNodeBsdfTransparent").outputs[0]; k = n.add("ShaderNodeMixShader", inputs={0: n.math("GREATER_THAN", b.outputs[1], .45)}); n.set(k, 1, tp); n.set(k, 2, m.outputs[0]); sh = k.outputs[0]
    n.set(out, "Surface", sh); return mat


def flat(name, col, rough, metal=0.0, vertex=False, translucent=None, bump=None):
    mat, n, out = A.new_material(name); c = col
    if vertex:
        tone = n.add("ShaderNodeAttribute", {"attribute_name": "tone", "attribute_type": "INSTANCER"}).outputs["Factor"]; tone = n.math("ADD", tone, n.math("LESS_THAN", tone, .01)); tv = n.add("ShaderNodeCombineXYZ", inputs={0: tone, 1: tone, 2: tone}).outputs[0]; c = n.mix(1, n.add("ShaderNodeAttribute", {"attribute_name": "tint"}).outputs["Color"], tv, "MULTIPLY")
    kw = {"Base Color": c, "Roughness": rough, "Metallic": metal}
    if bump: pos = n.add("ShaderNodeNewGeometry").outputs["Position"]; kw["Normal"] = n.add("ShaderNodeBump", inputs={"Height": n.noise(pos, bump[0], 5, .6), "Distance": bump[1]}).outputs[0]; kw["Roughness"] = n.math("ADD", rough - .12, n.math("MULTIPLY", n.noise(pos, 60, 4), .24))
    p = n.add("ShaderNodeBsdfPrincipled", inputs=kw); sh = p.outputs[0]
    if translucent: tr = n.add("ShaderNodeBsdfTranslucent", inputs={"Color": n.mix(1, c, translucent, "MULTIPLY")}).outputs[0]; m = n.add("ShaderNodeMixShader", inputs={0: .35}); n.set(m, 1, sh); n.set(m, 2, tr); sh = m.outputs[0]
    n.set(out, "Surface", sh); return mat


def terrain_material(name, texdir, sets=("grass", "dirt", "rock"), sizes=(1.8, 2.4, 3.0)):
    """Mistura 3 conjuntos por peso de vértice + altura; duas escalas/rotações quebram a repetição."""
    mat, n, out = A.new_material(name); pos = n.add("ShaderNodeNewGeometry").outputs["Position"]; w = n.add("ShaderNodeSeparateColor", inputs={0: n.add("ShaderNodeAttribute", {"attribute_name": "tint"}).outputs["Color"]})
    mask = n.ramp(n.noise(pos, .33, 3), [(.40, (0,) * 3), (.60, (1,) * 3)]); cols, rgh, nrm, wt = [], [], [], []
    for i, (s, z) in enumerate(zip(sets, sizes)):
        def samp(rot, sc, k, d): m = n.add("ShaderNodeMapping", inputs={"Vector": pos, "Rotation": (0, 0, rot), "Scale": (1 / (z * sc),) * 3}).outputs[0]; return n.add("ShaderNodeTexImage", {"image": img(f"{texdir}/{s}_{k}.png", d)}, {"Vector": m}).outputs[0]
        two = lambda k, d: n.mix(mask, samp(0, 1, k, d), samp(1.9, 1.37, k, d)); c = two("base", False); cols.append(c); o = n.add("ShaderNodeSeparateColor", inputs={0: two("orm", True)}); rgh.append(o.outputs[1]); nrm.append(samp(0, 1, "normal", True)); wt.append(n.math("MULTIPLY", w.outputs[i], n.math("ADD", .35, n.math("MULTIPLY", o.outputs[0], .9))))
    a = n.math("DIVIDE", wt[1], n.math("ADD", n.math("ADD", wt[0], wt[1]), .001)); sharp = lambda x: n.ramp(x, [(.26, (0,) * 3), (.74, (1,) * 3)]); a = sharp(a); r = sharp(n.math("DIVIDE", wt[2], n.math("ADD", n.math("ADD", n.math("ADD", wt[0], wt[1]), wt[2]), .001)))
    mix3 = lambda L: n.mix(r, n.mix(a, L[0], L[1]), L[2]); macro = n.mix(1, n.ramp(n.noise(pos, .045, 4), [(.3, (.74, .80, .68)), (.7, (1.18, 1.10, 1.0))]), n.ramp(n.noise(pos, .006, 5), [(.35, (.70, .82, .62)), (.62, (1.12, 1.04, .92))]), "MULTIPLY"); col = n.mix(1, mix3(cols), macro, "MULTIPLY"); nm = n.add("ShaderNodeNormalMap", {"space": "TANGENT", "uv_map": "UVMap"}, {"Color": mix3(nrm), "Strength": .9}).outputs[0]; q = n.add("ShaderNodeSeparateColor", inputs={0: mix3([n.add("ShaderNodeCombineColor", inputs={0: g, 1: g, 2: g}).outputs[0] for g in rgh])}).outputs[0]
    n.set(out, "Surface", n.add("ShaderNodeBsdfPrincipled", inputs={"Base Color": col, "Roughness": q, "Normal": nm, "IOR": 1.4}).outputs[0]); return mat


def to_object(name, m, mats, col):
    """m: dict de malha, ou lista [(material, malha)] unida num objeto só."""
    parts = m if isinstance(m, list) else [(mats, m)]; parts = [(k, x) for k, x in parts if x is not None]; P = np.vstack([x["pos"] for _, x in parts]); o = np.cumsum([0] + [len(x["pos"]) for _, x in parts]); F = np.vstack([x["idx"] + o[i] for i, (_, x) in enumerate(parts)]); ob = A.mesh_object(name, P, F, col); me = ob.data
    if len(me.polygons) != len(F): raise SystemExit(f"{name}: faces degeneradas removidas; UV/material sairiam trocados")
    uv = np.vstack([x["uv"] for _, x in parts]).astype(np.float32); me.uv_layers.new(name="UVMap").data.foreach_set("uv", uv[F.ravel()].ravel()); T = np.vstack([x["tint"] for _, x in parts]); a = me.attributes.new("tint", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.c_[T, np.ones(len(T))].astype(np.float32).ravel())
    mi = np.concatenate([np.full(len(x["idx"]), i, np.int32) for i, (_, x) in enumerate(parts)]); [me.materials.append(k if not isinstance(k, str) else mats[k]) for k, _ in parts]; me.polygons.foreach_set("material_index", mi)
    N = np.vstack([x["nor"] for _, x in parts]); me.normals_split_custom_set_from_vertices(N.tolist()) if len(N) < 4e5 else None; return ob


def scatter(name, src, I, col):
    """Instancia src nos pontos I com Geometry Nodes (editável; memória constante por cópia)."""
    if not len(I): return None
    p, R, s, tone = W.inst_xform(I); me = bpy.data.meshes.new(name); me.vertices.add(len(p)); me.vertices.foreach_set("co", p.astype(np.float32).ravel())
    me.attributes.new("rot", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", R.as_euler("xyz").astype(np.float32).ravel()); me.attributes.new("scl", "FLOAT", "POINT").data.foreach_set("value", s.astype(np.float32)); me.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", tone.astype(np.float32)); ob = A.link(bpy.data.objects.new(name, me), col)
    g = bpy.data.node_groups.new("GN_" + name, "GeometryNodeTree"); g.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry"); g.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry"); n = A.Nodes(g); i, o = n.add("NodeGroupInput"), n.add("NodeGroupOutput"); inf = n.add("GeometryNodeObjectInfo", {"transform_space": "ORIGINAL"}, {"Object": src, "As Instance": True})
    na = lambda k, t: n.add("GeometryNodeInputNamedAttribute", {"data_type": t}, {"Name": k}).outputs[0]; q = n.add("GeometryNodeInstanceOnPoints", inputs={"Points": i.outputs[0], "Instance": inf.outputs["Geometry"], "Rotation": n.add("FunctionNodeEulerToRotation", inputs={0: na("rot", "FLOAT_VECTOR")}).outputs[0], "Scale": na("scl", "FLOAT")}); n.set(o, 0, q.outputs[0]); ob.modifiers.new("Scatter", "NODES").node_group = g; return ob


def sky(sun_dir, sun_e=4.2, sky_e=1.15, clouds=.85, sun_color=(1.0, .80, .58)):
    """Céu físico + cirros + lâmpada solar. Normaliza a irradiância do céu para sky_e (W/m² horizontal)."""
    sc = bpy.context.scene; w = bpy.data.worlds.new("WORLD_sky"); sc.world = w; w.node_tree.nodes.clear(); n = A.Nodes(w.node_tree); s = Vector(sun_dir); tc = n.add("ShaderNodeTexCoord").outputs["Generated"]
    t = n.add("ShaderNodeTexSky"); t.sky_type = "MULTIPLE_SCATTERING"; t.sun_disc = False; t.sun_elevation = math.asin(s.z); t.sun_rotation = math.atan2(s.x, s.y); t.altitude = 350
    xyz = n.add("ShaderNodeSeparateXYZ", inputs={0: tc}); z = n.math("MAXIMUM", xyz.outputs[2], .03); pl = n.add("ShaderNodeCombineXYZ", inputs={0: n.math("DIVIDE", xyz.outputs[0], n.math("ADD", z, .12)), 1: n.math("DIVIDE", xyz.outputs[1], n.math("ADD", z, .12))}).outputs[0]
    st = n.add("ShaderNodeMapping", inputs={"Vector": pl, "Rotation": (0, 0, .5), "Scale": (.55, 1.5, 1)}).outputs[0]; c = n.math("MULTIPLY", n.noise(st, 1.1, 9, .58, .9), n.ramp(n.noise(pl, .45, 3), [(.35, (.35,) * 3), (.65, (1.15,) * 3)])); d = n.ramp(c, [(.36, (0,) * 3), (.72, (1,) * 3)]); fade = n.ramp(xyz.outputs[2], [(.02, (0,) * 3), (.22, (1,) * 3)]); k = n.math("MULTIPLY", n.math("MULTIPLY", d, fade), clouds)
    gl = n.add("ShaderNodeVectorMath", {"operation": "DOT_PRODUCT"}, {0: tc, 1: tuple(s)}).outputs[1]; gl = n.math("POWER", n.math("MAXIMUM", gl, 0), 6); val = n.add("ShaderNodeValue"); val.outputs[0].default_value = 1; val.name = "CLOUD_L"; base = n.mix(gl, (.85, .88, .95), (1.7, 1.45, 1.15)); lit = n.add("ShaderNodeVectorMath", {"operation": "SCALE"}, {0: base, "Scale": val.outputs[0]}).outputs[0]
    bg = n.add("ShaderNodeBackground", inputs={"Color": n.mix(k, t.outputs[0], lit)}); n.set(n.add("ShaderNodeOutputWorld"), "Surface", bg.outputs[0]); L = bpy.data.lights.new("SUN", "SUN"); L.energy, L.color, L.angle = sun_e, sun_color, math.radians(.55); ob = A.link(bpy.data.objects.new("SUN", L), A.collection("LIGHTS")); ob.rotation_euler = s.to_track_quat("Z", "Y").to_euler()
    return {"bg": bg, "cloud": val, "sun": ob, "target": sky_e}


def render_sky(info, path, w=1024):
    """Renderiza o céu em equiretangular EXR e calibra a intensidade. -> SH/estatística do ambiente."""
    sc = bpy.context.scene; hid = [(o, o.hide_render) for o in sc.objects]; [setattr(o, "hide_render", True) for o in sc.objects]; cam = bpy.data.cameras.new("ENV"); cam.type = "PANO"; cam.panorama_type = "EQUIRECTANGULAR"; co = A.link(bpy.data.objects.new("ENV", cam)); co.rotation_euler = (math.pi / 2, 0, 0); old = sc.camera; sc.camera = co
    c = sc.cycles; keep = (c.samples, c.use_denoising, sc.render.resolution_x, sc.render.resolution_y); c.samples, c.use_denoising = 8, False; A.image_output(sc, "OPEN_EXR", "32")
    def shot(x):
        sc.render.resolution_x, sc.render.resolution_y = x, x // 2; sc.render.filepath = path; bpy.ops.render.render(write_still=True); im = bpy.data.images.load(path, check_existing=False); a = np.empty(x * x // 2 * 4, np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im); return a.reshape(x // 2, x, 4)[..., :3]
    def irr(a): el = (np.arange(a.shape[0]) + .5) / a.shape[0] * math.pi - math.pi / 2; up = el > 0; return (a[up].mean(2).mean(1) * np.sin(el[up]) * np.cos(el[up])).sum() * (math.pi / a.shape[0]) * 2 * math.pi
    a = shot(256); el = np.arange(128) > 74; info["cloud"].outputs[0].default_value = float(np.median(a[el].mean(2)) * 2.1); a = shot(256); info["bg"].inputs[1].default_value = float(info["target"] / irr(a)); a = shot(w)
    sc.camera = old; bpy.data.objects.remove(co); [setattr(o, "hide_render", h) for o, h in hid]; c.samples, c.use_denoising, sc.render.resolution_x, sc.render.resolution_y = keep; return a


def bake_gi(objs, samples=48):
    """Irradiância por vértice: rgb = céu + rebatidas (com sol), a = visibilidade do sol. Grava em atributo `gi`."""
    sc = bpy.context.scene; c = sc.cycles; sc.render.engine = "CYCLES"; c.samples, c.use_denoising, c.use_adaptive_sampling = samples, False, False; c.max_bounces = c.diffuse_bounces = 4; c.sample_clamp_indirect = 3; b = sc.render.bake; b.target = "VERTEX_COLORS"; b.use_pass_color = False; bg = [n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND"][0]; sun = bpy.data.objects["SUN"].data; wb = bg.inputs[1].default_value; out = {}
    white = A.new_material("BAKE_probe"); white[1].set(white[2], "Surface", white[1].add("ShaderNodeBsdfDiffuse", inputs={"Color": (.36, .31, .24)}).outputs[0]); bpy.ops.object.select_all(action="DESELECT")
    def run(ob, passes):
        me = ob.data; a = me.color_attributes.get("bake") or me.color_attributes.new("bake", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = a; me.attributes.active_color_name = "bake"; bpy.context.view_layer.objects.active = ob; ob.select_set(True); bpy.ops.object.bake(type="DIFFUSE", pass_filter=passes, target="VERTEX_COLORS"); ob.select_set(False); x = np.empty(len(me.vertices) * 4, np.float32); me.color_attributes["bake"].data.foreach_get("color", x); return x.reshape(-1, 4)[:, :3].copy()
    ci = sun.color[0] * sun.energy
    for ob in objs:                                                                      # assa com difuso neutro; restaura os materiais em seguida
        ms = [s.material for s in ob.material_slots]; [setattr(s, "material", white[0]) for s in ob.material_slots]
        tot = run(ob, {"DIRECT", "INDIRECT"}); bg.inputs[1].default_value = 0; sd = run(ob, {"DIRECT"}); bg.inputs[1].default_value = wb
        N = np.empty(len(ob.data.vertices) * 3, np.float32); ob.data.vertices.foreach_get("normal", N); N = N.reshape(-1, 3) @ np.array(ob.matrix_world.to_3x3()).T; d = np.array(bpy.data.objects["SUN"].matrix_world.to_3x3() @ Vector((0, 0, 1))); cosv = N @ d; vis = np.where(cosv > .06, sd[:, 0] * math.pi / np.maximum(ci * cosv, 1e-4), 0)
        out[ob.name] = np.c_[np.clip((tot - sd) * math.pi, .004, 20), np.clip(vis, 0, 1)].astype(np.float32); [setattr(s, "material", m) for s, m in zip(ob.material_slots, ms)]
    return out


def aerial_haze(color=(.62, .70, .80), dist=1500.0, sun_tint=None):
    """Perspectiva aérea no compositor pela profundidade (custo ~zero; volume real custaria 3-10x). Não afeta o céu."""
    sc = bpy.context.scene; vl = sc.view_layers[0]; vl.use_pass_z = True; g = bpy.data.node_groups.new("COMP_haze", "CompositorNodeTree"); g.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor"); n = A.Nodes(g); rl = n.add("CompositorNodeRLayers"); rl.layer = vl.name; d = rl.outputs["Depth"]
    k = n.math("SUBTRACT", 1, n.math("EXPONENT", n.math("DIVIDE", d, -dist))); k = n.math("MULTIPLY", k, n.math("LESS_THAN", d, 9000)); im = n.mix(k, rl.outputs["Image"], color); n.set(n.add("NodeGroupOutput"), 0, im); sc.compositing_node_group = g; sc.render.use_compositing = True
