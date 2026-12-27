"""Valida um .blend antes do render. Só lê.

  a3d validate_scene.py cena.blend [--json rel.json] [--strict]
Saída 0 = sem erros; 1 = há erros (ou avisos, com --strict).
Exceções intencionais: marque o objeto com a propriedade  a3d_ignore = "normais,aberta,escala".
"""
import argparse
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy
import numpy as np
import common as A
from mathutils import Vector
from mathutils.bvhtree import BVHTree

issues = []


def add(level, code, where, msg):
    issues.append({"nivel": level, "codigo": code, "onde": where, "mensagem": msg})


def shader_kinds(mat):
    if not mat or not mat.node_tree:
        return set()
    k = {n.type for n in mat.node_tree.nodes}
    for n in mat.node_tree.nodes:
        if n.type == "BSDF_PRINCIPLED" and (n.inputs["Transmission Weight"].default_value > 0.5 or n.inputs["Transmission Weight"].is_linked):
            k.add("BSDF_GLASS")
        if n.type == "OUTPUT_MATERIAL" and n.inputs["Volume"].is_linked:
            k.add("HAS_VOLUME")
        if n.type == "OUTPUT_MATERIAL" and not n.inputs["Surface"].is_linked:
            k.add("NO_SURFACE")
    return k


def check_mesh(ob, me):
    nv, nf, nl = len(me.vertices), len(me.polygons), len(me.loops)
    ign = str(ob.get("a3d_ignore", ""))
    if nv == 0:
        return add("aviso", "malha_vazia", ob.name, "sem vértices")
    co = np.empty(nv * 3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    if not np.isfinite(co).all():
        return add("erro", "coordenada_invalida", ob.name, "NaN/infinito nos vértices")
    if not nf:
        return
    area = np.empty(nf, np.float32); me.polygons.foreach_get("area", area)
    zero = int((area <= max(float(np.median(area)) * 1e-7, 1e-18)).sum())
    if zero > max(4, nf * 0.001):
        add("aviso", "faces_degeneradas", ob.name, f"{zero} faces com área ~0")
    le = np.empty(nl, np.int32); me.loops.foreach_get("edge_index", le); use = np.bincount(le, minlength=len(me.edges))
    border, multi, loose = int((use == 1).sum()), int((use > 2).sum()), int((use == 0).sum())
    if multi:
        add("aviso", "nao_manifold", ob.name, f"{multi} arestas com 3+ faces")
    if loose:
        add("aviso", "arestas_soltas", ob.name, f"{loose} arestas sem face")
    kinds = set().union(*[shader_kinds(s.material) for s in ob.material_slots] or [set()])
    glass = bool(kinds & {"BSDF_GLASS", "BSDF_REFRACTION"})
    if border and (glass or "HAS_VOLUME" in kinds) and "aberta" not in ign:
        add("aviso", "vidro_aberto", ob.name, "malha aberta com material refrativo/volumétrico: refração sem espessura real (ok só se for interface planejada)")
    if not border and not multi and "normais" not in ign:
        me.calc_loop_triangles(); t = np.empty(len(me.loop_triangles) * 3, np.int32); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
        c = co - co.mean(0); vol = np.einsum("ij,ij->i", c[t[:, 0]], np.cross(c[t[:, 1]], c[t[:, 2]])).sum()
        if vol < 0:
            add("info" if glass else "erro", "normais_invertidas", ob.name,
                "volume negativo" + (": em vidro, correto apenas se for a face interna de uma parede" if glass else ": normais apontam para dentro"))


def main():
    ap = argparse.ArgumentParser(prog="validate_scene.py"); ap.add_argument("blend"); ap.add_argument("--json"); ap.add_argument("--strict", action="store_true")
    a = ap.parse_args(A.cli_args()); src = os.path.abspath(a.blend)
    if not os.path.isfile(src):
        raise SystemExit(f"arquivo não encontrado: {src}")
    A.ensure_cycles(); bpy.ops.wm.open_mainfile(filepath=src, load_ui=False); A.ensure_cycles()
    sc = bpy.context.scene; dg = bpy.context.evaluated_depsgraph_get(); r = sc.render
    objs = [o for o in sc.objects if not o.hide_render]; geo = [o for o in objs if o.type in {"MESH", "CURVE", "FONT", "SURFACE", "META"}]
    if not geo:
        add("erro", "cena_vazia", sc.name, "nenhuma geometria renderizável")

    # --- arquivos externos
    for im in bpy.data.images:
        if im.source in {"FILE", "SEQUENCE", "MOVIE", "TILED"} and not im.packed_file and im.filepath and im.users:
            if "<UDIM>" not in im.filepath and not os.path.exists(bpy.path.abspath(im.filepath)):
                add("erro", "textura_perdida", im.name, im.filepath)
    for lib in bpy.data.libraries:
        if not os.path.exists(bpy.path.abspath(lib.filepath)):
            add("erro", "biblioteca_perdida", lib.name, lib.filepath)

    # --- geometria, materiais, escala
    seen, tris, glass_n = {}, 0, 0
    for o in geo:
        for i, s in enumerate(o.material_slots):
            if not s.material:
                add("erro", "material_ausente", o.name, f"slot {i} vazio")
            elif "NO_SURFACE" in shader_kinds(s.material) and "HAS_VOLUME" not in shader_kinds(s.material):
                add("erro", "material_sem_saida", s.material.name, "saída Surface desconectada")
        if not o.material_slots:
            add("erro", "material_ausente", o.name, "nenhum material")
        if any("BSDF_GLASS" in shader_kinds(s.material) for s in o.material_slots):
            glass_n += 1
        d, sl = o.dimensions, o.scale
        if max(d) > 5000 or (0 < max(d) < 2e-5):
            add("aviso", "escala_suspeita", o.name, f"dimensão {max(d):.3g} m")
        if (max(sl) - min(sl) > 1e-3 * max(map(abs, sl)) or min(sl) < 0) and "escala" not in str(o.get("a3d_ignore", "")):
            add("aviso", "escala_nao_aplicada", o.name, f"escala {tuple(round(x, 3) for x in sl)}: distorce bump, bevel e texturas de objeto")
        for m in o.modifiers:
            if m.type == "SUBSURF" and m.show_render and o.type == "MESH":
                f = len(o.data.polygons) * 4 ** m.render_levels
                if f > 2e7:
                    add("aviso", "subdivisao_excessiva", o.name, f"~{f/1e6:.0f} M faces no render")
                if m.use_limit_surface and len(o.data.polygons) > 1e5:
                    add("erro", "limite_subdivisao_memoria", o.name, "use_limit_surface em malha densa consome vários GB; desligue")
        if o.data.name in seen:
            continue
        seen[o.data.name] = o; e = o.evaluated_get(dg); me = e.to_mesh()
        if me:
            check_mesh(o, me); me.calc_loop_triangles(); tris += len(me.loop_triangles); e.to_mesh_clear()

    # --- simulações sem cache
    for o in objs:
        for m in o.modifiers:
            if m.type == "FLUID" and m.fluid_type == "DOMAIN":
                ds = m.domain_settings
                if not ds.has_cache_baked_data:
                    add("erro", "simulacao_sem_bake", o.name, "domínio de fluido sem dados assados")
                elif ds.cache_frame_end < sc.frame_end:
                    add("erro", "cache_curto", o.name, f"cache vai até {ds.cache_frame_end}; a cena até {sc.frame_end}")
            pc = getattr(m, "point_cache", None)
            if pc and m.type in {"CLOTH", "SOFT_BODY"} and not pc.is_baked:
                add("aviso", "simulacao_sem_bake", o.name, f"{m.type} sem bake: resultado depende da ordem de reprodução")
    if sc.rigidbody_world and not sc.rigidbody_world.point_cache.is_baked:
        add("aviso", "simulacao_sem_bake", "Rigid Body World", "sem bake: retomar render no meio muda o resultado")

    # --- drivers
    for coll in (bpy.data.objects, bpy.data.materials, bpy.data.shape_keys, bpy.data.cameras, bpy.data.lights):
        for idb in coll:
            for host in (idb, getattr(idb, "node_tree", None)):
                for d in (host.animation_data.drivers if host and host.animation_data else []):
                    if not d.is_valid or not d.driver.is_valid:
                        add("erro", "driver_invalido", idb.name, d.data_path)

    # --- luz
    lights = [o for o in objs if o.type == "LIGHT" and o.data.energy > 0]
    emis = any("EMISSION" in shader_kinds(s.material) for o in geo for s in o.material_slots)
    w = sc.world; wl = bool(w and w.node_tree and any(n.type == "BACKGROUND" and n.inputs[1].default_value > 0 for n in w.node_tree.nodes))
    if not lights and not emis and not wl:
        add("erro", "sem_luz", sc.name, "nenhuma fonte de luz")

    # --- câmera ao longo do tempo
    cam = sc.camera; report = {}
    if not cam:
        add("erro", "sem_camera", sc.name, "sem câmera ativa")
    else:
        f0, f1 = sc.frame_start, sc.frame_end; frames = sorted(set(np.linspace(f0, f1, min(f1 - f0 + 1, 25)).round().astype(int).tolist()))
        solid = [o for o in geo if o.type == "MESH" and len(o.data.polygons) < 3e6 and max(o.dimensions) < 50]
        pos, orig = [], sc.frame_current
        for f in frames:
            sc.frame_set(f); dg.update(); M = cam.matrix_world.copy(); p = M.translation; pos.append(tuple(p))
            if f in (frames[0], frames[len(frames) // 2], frames[-1]):
                fwd = -(M.to_3x3() @ Vector((0, 0, 1))); hit, loc, *_ , ho, _m = sc.ray_cast(dg, p + fwd * cam.data.clip_start, fwd)
                if not hit:
                    add("aviso", "camera_sem_assunto", cam.name, f"quadro {f}: o centro do quadro não atinge geometria")
                report[f"quadro_{f}_distancia_m"] = round((loc - p).length, 4) if hit else None
                for o in solid:
                    q = o.matrix_world.inverted() @ p; lo = Vector(o.bound_box[0]); hi = Vector(o.bound_box[6])
                    if all(lo[i] < q[i] < hi[i] for i in range(3)):
                        ok, c, n, _ = o.closest_point_on_mesh(q)
                        if ok and (q - c).dot(n) < 0 and "normais" not in str(o.get("a3d_ignore", "")) and "BSDF_GLASS" not in set().union(*[shader_kinds(s.material) for s in o.material_slots] or [set()]):
                            add("aviso", "camera_dentro", cam.name, f"quadro {f}: possivelmente dentro de {o.name}")
        sc.frame_set(orig)
        if len(frames) > 4:
            v = np.linalg.norm(np.diff(np.array(pos), axis=0), axis=1) / np.maximum(np.diff(frames), 1)
            if v.max() > 1e-6:
                acc = np.abs(np.diff(v)) / v.max()
                if acc.max() > 0.45: add("aviso", "camera_tranco", cam.name, f"variação de velocidade de {acc.max()*100:.0f}% entre amostras: movimento abrupto")
        near = [x for x in report.values() if x]
        if near and min(near) < cam.data.clip_start * 1.5:
            add("erro", "clipping", cam.name, "assunto mais perto que clip_start")
        if near and max(near) > cam.data.clip_end:
            add("erro", "clipping", cam.name, "assunto além de clip_end")

    # --- render
    if r.engine == "CYCLES":
        need = 4 * glass_n if glass_n < 6 else 24
        if glass_n and min(sc.cycles.transmission_bounces, sc.cycles.max_bounces) < min(need, 12):
            add("aviso", "bounces_insuficientes", sc.name, f"{glass_n} objetos refrativos e {sc.cycles.transmission_bounces} rebatidas: risco de áreas pretas")
        if glass_n and not sc.cycles.caustics_refractive:
            add("aviso", "causticas_desligadas", sc.name, "objetos dentro de vidro ficam escuros sem cáusticas refrativas")
    if sc.view_settings.view_transform not in {"AgX", "Filmic", "ACES 1.3", "ACES 2.0"}:
        add("aviso", "gestao_de_cor", sc.name, f"view transform '{sc.view_settings.view_transform}' estoura altas luzes")

    n = {k: sum(i["nivel"] == k for i in issues) for k in ("erro", "aviso", "info")}
    rep = {"arquivo": src, "blender": bpy.app.version_string, "resumo": n, "triangulos": tris, "objetos": len(geo), "luzes": len(lights),
           "refrativos": glass_n, "quadros": [sc.frame_start, sc.frame_end], "camera": report, "problemas": issues}
    for i in issues: print(f"[{i['nivel'].upper():5s}] {i['codigo']}: {i['onde']} — {i['mensagem']}")
    print(json.dumps({k: v for k, v in rep.items() if k != "problemas"}, ensure_ascii=False))
    if a.json:
        with open(a.json, "w", encoding="utf-8") as fh: json.dump(rep, fh, ensure_ascii=False, indent=1)
    sys.exit(1 if n["erro"] or (a.strict and n["aviso"]) else 0)


main()
