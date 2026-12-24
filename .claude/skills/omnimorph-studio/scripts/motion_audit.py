#!/usr/bin/env python3
"""Auditoria de movimento ANTES do render: segue pontos de cada peça na tela e mede velocidade, aceleração e tremor.
  python motion_audit.py plano.json [--fix corrigido.json] [--curves curvas.png]
Serve para planos 3D (morph3d; precisa de bpy) e cenas 2D (sequence2d). --fix corrige o que tem correção segura e mede de novo.
Mede defeito, não beleza: naturalidade e intenção se julgam na prévia em movimento."""
import argparse, copy, json, math, os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as mo

W = 1920.0  # tudo é medido como se a tela tivesse 1920 px de largura
BLUR_AT, FAST = 1.2, 7.0  # % da largura por quadro: acima de BLUR_AT precisa de desfoque; acima de FAST o olho perde


def project(c, P, aspect):
    f = c[3:6] - c[:3]
    f = f / np.linalg.norm(f)
    r = np.cross(f, [0, 0, 1.0])
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    a = math.radians(c[7])
    r, u = r * math.cos(a) + u * math.sin(a), u * math.cos(a) - r * math.sin(a)
    v = P - c[:3]
    z = v @ f
    k = c[6] / 36 * (W if aspect >= 1 else W / aspect)
    q = np.stack([W / 2 + v @ r / np.maximum(z, 1e-3) * k, W / aspect / 2 - v @ u / np.maximum(z, 1e-3) * k], 1)
    q[z < 0.05] = np.nan
    return q


DIR2 = np.array([(math.cos(q), math.sin(q)) for q in np.linspace(0, 2 * math.pi, 24, endpoint=False)])
DIR3 = np.array([(x, y, z) for x in (-1, 0, 1) for y in (-1, 0, 1) for z in (-1, 0, 1) if (x, y, z) != (0, 0, 0)], float)
DIR3 /= np.linalg.norm(DIR3, axis=1, keepdims=True)


def extremes(p, D):
    """Quando a malha ou o contorno troca de pontos, segue-se até onde a forma alcança em cada direção: é contínuo."""
    c = (p.min(0) + p.max(0)) / 2
    return np.vstack([c + ((p - c) @ D.T).max(0)[:, None] * D, c])


def chunk(job):
    """Trilhas de um trecho: {peça: (tela [f, v, 2], mundo [f, v, 3])}, câmera [f, 9], cruzamentos entre letras."""
    plan, ts = job
    out, cams = {}, []
    if "actors" in plan:
        import sequence2d as sq
        w, h = plan["meta"]["resolution"]
        A = sq.stage(plan)
        for t in ts:
            c, z = sq.camera(plan, t, w, h)
            cams.append([*c, z])
            for a in A:
                p = extremes(np.vstack([q for q, _ in a.pose(t)[0]]), DIR2)
                out.setdefault(a.id, []).append((((p - c) * z + (w / 2, h / 2)) * W / w, p, p * z * W / w))
        return {k: tuple(np.stack(x) for x in zip(*v)) for k, v in out.items()}, np.array(cams), []
    import morph3d as m3
    from blender_core import camera_at
    sc, hits, pick = m3.Scene(plan), [], {}
    asp = plan["meta"]["resolution"][0] / plan["meta"]["resolution"][1]
    lets = [s for s in sc.spatial if type(s).__name__ == "Letters"]
    if lets:
        from mathutils.bvhtree import BVHTree
    for k, t in enumerate(ts):
        c = camera_at(plan, t)
        cams.append(c)
        g = sc.at(t)
        for pid, p in g.items():
            if not len(p["V"]):
                continue
            if pid not in pick:
                pick[pid] = np.unique(np.linspace(0, len(p["V"]) - 1, 160).astype(int))
            X = extremes(p["V"], DIR3) if p.get("mutant") else p["V"][pick[pid]]
            before = camera_at(plan, max(0, t - 1 / plan["_n"]))  # mesma peça vista pela câmera do quadro anterior: isola o movimento dela
            out.setdefault(pid, []).append((project(c, X, asp), X, project(before, X, asp)))
        if k % 6 == 0:
            for s in lets:
                X = g[s.id]["V"]
                F = np.vstack([s.faces[0][:, [0, 1, 2]], s.faces[0][:, [0, 2, 3]], s.faces[1]])
                T = [BVHTree.FromPolygons(X.tolist(), F[s.let[F[:, 0]] == i].tolist()) for i in range(1, s.T.count + 1)]
                hits += [(s.id, i + 1, j + 1, round(t, 3)) for i in range(len(T)) for j in range(i + 1, len(T)) if T[i].overlap(T[j])]
    return {k: tuple(np.stack(x) for x in zip(*v)) for k, v in out.items()}, np.array(cams), hits


def tracks(plan, n):
    ts, w = np.arange(n) / (n - 1), min(4, os.cpu_count() or 1)
    plan["_n"] = n - 1
    parts = [ts[i:i + -(-n // w)] for i in range(0, n, -(-n // w))]
    with ProcessPoolExecutor(w) as ex:
        R = list(ex.map(chunk, [(copy.deepcopy(plan), p) for p in parts]))
    ids = set.intersection(*[set(r[0]) for r in R])
    return {k: tuple(np.concatenate([r[0][k][i] for r in R]) for i in (0, 1, 2)) for k in ids}, np.concatenate([r[1] for r in R]), sum([r[2] for r in R], [])


def measure(plan):
    me = plan["meta"]
    fps, n = me["fps"], round(me["fps"] * me["duration"])
    tr, cam, hits = tracks(plan, n)
    is2d = "actors" in plan
    blur = (me.get("blur", 1) > 1) if is2d else me.get("motion_blur", 0) > 0
    ok = [t * (n - 1) for _, d in mo.pieces(plan) for m in mo.moves(d) + d.get("moves", []) + d.get("acts", []) for t in mo.contacts(m)]
    ok += [h["t"] * (n - 1) for h in plan.get("hits", [])] + [h["t"] * (n - 1) + k for h in plan.get("impacts", []) for k in range(int(.35 * fps))]
    ok += [f for d in plan.get("letters", []) if d.get("physics") for a, b in [d["physics"]["window"]] for f in range(int(a * (n - 1)), int(b * (n - 1)) + 2)]
    soft = [d["physics"]["window"] for d in plan.get("actors", []) if isinstance(d.get("physics"), dict)]
    if soft:  # colisão 2D: a primeira peça solta pode acordar as outras antes da hora
        ok += list(range(int(min(w[0] for w in soft) * (n - 1)), int(max(w[1] for w in soft if w[1] < 1 or len(soft) == 1) * (n - 1)) + 2))
    calm = np.array([all(not q - 7 < i < q + 4 for q in ok) for i in range(n)])  # o impulso antes do golpe também é pedido  # quadros em que nenhum impacto foi pedido
    rep, warn, speed = {}, [], {}
    H = W * me["resolution"][1] / me["resolution"][0]
    loose = {d["id"] for k in ("volumes", "actors") for d in plan.get(k, [])}  # seguidos pelos extremos: aceleração não vale, passo vale
    for pid, (S, X, Z) in tr.items():
        see = (np.abs(np.nan_to_num(S, nan=1e9) - (W / 2, H / 2)) < (W * .6, H * .6)).all(2)
        v = np.diff(S, axis=0)
        vis = see[1:] & see[:-1]
        sp = np.where(vis, np.nan_to_num(np.linalg.norm(v, axis=2)), 0) / W * 100
        mine = np.diff(Z, axis=0) if is2d else Z[1:] - S[:-1]
        mine = np.where(vis, np.nan_to_num(np.linalg.norm(mine, axis=2)), 0) / W * 100  # só o movimento da peça, sem o da câmera
        own_peak = np.percentile(mine, 98, axis=1)
        peak = np.percentile(sp, 98, axis=1)  # o pedaço mais rápido, sem depender de um ponto isolado
        own = np.linalg.norm(np.diff(X, axis=0), axis=2).max(1)
        speed[pid] = own
        if peak.max() < 0.05 and own.max() < 1e-4:
            continue
        # salto: aceleração isolada, muito acima da vizinhança
        a = np.linalg.norm(np.diff(X, 2, axis=0), axis=2).max(1)
        px = np.concatenate([[0], np.percentile(np.where(vis[1:] & vis[:-1], np.nan_to_num(np.linalg.norm(np.diff(v, axis=0), axis=2)), 0), 98, axis=1), [0]])
        a = np.concatenate([[0], a, [0]])
        near = np.array([np.median(np.r_[a[max(0, i - 5):max(0, i - 1)], a[i + 2:i + 6], 0]) for i in range(n)])
        if pid in loose:
            near = np.array([np.median(np.r_[own[max(0, i - 5):max(0, i - 1)], own[i:i + 5], 0]) for i in range(n)])
            jump = [i for i in range(1, n) if calm[i] and own_peak[i - 1] > 1 and own[i - 1] > 4 * near[i] + 1e-6]
        elif "_debris" in pid:  # estilhaço nasce de um golpe
            jump = []
        else:
            jump = [i for i in range(n) if calm[i] and px[i] > 8 and own_peak[max(0, i - 1):i + 1].max() > .4 and a[i] > 6 * near[i] + 1e-6]
        # tremor: a velocidade troca de sinal quadro sim, quadro não
        dv = np.nan_to_num(np.diff(X, axis=0))
        flip = (dv[1:] * dv[:-1]).sum(2) < 0
        big = np.minimum(mine[1:], mine[:-1]) > 0.05
        osc = (flip[2:] & flip[1:-1] & flip[:-2] & big[2:] & big[1:-1] & big[:-2]).mean(1)
        shake = [int(i) + 2 for i in np.flatnonzero(osc > .1) if calm[i + 2]]
        # robótico: velocidade constante com partida ou parada seca
        mv = own > 0.05 * own.max()
        run = own[mv]
        flat = 8 < len(run) < .9 * n and np.ptp(np.percentile(run, [10, 90])) < 0.04 * run.mean()  # pontas fora: são quadros parciais
        # elasticidade geométrica: distância entre pontos vizinhos em relação ao começo e ao fim
        r = {"pico_%_tela_por_quadro": round(float(peak.max()), 2), "sem_a_camera": round(float(own_peak.max()), 2), "no_quadro": int(peak.argmax()) + 1}
        if jump:
            r["saltos"] = jump[:8]
            warn.append(("salto", pid, f"{pid}: muda de velocidade de repente no(s) quadro(s) {jump[:6]}"))
        if shake:
            r["tremor"] = shake[:8]
            warn.append(("tremor", pid, f"{pid}: treme em {shake[:6]}"))
        if flat:
            warn.append(("robotico", pid, f"{pid}: velocidade constante do começo ao fim; use `feel` ou outra curva"))
        if peak.max() > BLUR_AT and not blur:
            warn.append(("blur", pid, f"{pid}: {peak.max():.1f}% da tela por quadro sem desfoque; vai parecer estroboscópio"))
        if own_peak.max() > FAST:
            warn.append(("rapido", pid, f"{pid}: {own_peak.max():.1f}% da tela por quadro no quadro {int(own_peak.argmax()) + 1}; rápido demais para acompanhar"))
        rep[pid] = r
    # tudo junto: peças diferentes com exatamente o mesmo perfil de velocidade
    mvd = {k: s / s.max() for k, s in speed.items() if s.max() > 1e-4 and not k.endswith(":m")}
    top = [d["id"] for _, d in mo.pieces(plan) if d.get("id") in mvd]
    if len(top) >= 3:
        same = np.mean([abs(mvd[a] - mvd[b]).max() < .08 for i, a in enumerate(top) for b in top[i + 1:]])
        if same > .6:
            warn.append(("uniforme", "", f"{same:.0%} dos pares de peças andam com a mesma curva e no mesmo instante; varie `feel` e defasagem"))
    # câmera
    c = {}
    if len(cam) > 3 and np.ptp(cam, 0).max() > 1e-6:
        if is2d:
            q = np.stack([cam[:, 0] / me["resolution"][0] * cam[:, 2], cam[:, 1] / me["resolution"][0] * cam[:, 2], np.log(cam[:, 2])], 1) * 100
        else:
            d = cam[:, 3:6] - cam[:, :3]
            far = np.linalg.norm(d, axis=1)
            d /= far[:, None]
            q = np.concatenate([np.degrees(d), cam[:, 6:8], cam[:, :3] / far.mean() * 57.3], 1)  # tudo em graus aparentes
            c["giro_max_graus_s"] = round(float(np.degrees(np.arccos(np.clip((d[1:] * d[:-1]).sum(1), -1, 1))).max() * fps), 1)
            if c["giro_max_graus_s"] > 120:
                warn.append(("camera", "", f"câmera gira a {c['giro_max_graus_s']}°/s; acima de 120 só como chicote intencional"))
        v = np.diff(q, axis=0) * fps
        a = np.linalg.norm(np.diff(v, axis=0), axis=1) * fps
        s = np.linalg.norm(v, axis=1)
        c["velocidade_max"], c["aceleracao_max"] = round(float(s.max()), 1), round(float(a.max()), 1)
        c["unidade"] = "% da tela/s" if is2d else "graus aparentes/s"
        j = np.abs(np.diff(a))
        hop = [int(i) + 2 for i in range(len(j)) if j[i] > .45 * a.max() and a.max() > .8 * s.max() and calm[min(i + 2, n - 1)]]
        if hop:
            warn.append(("camera", "", f"câmera com aceleração em degrau nos quadros {hop[:6]}"))
        K = [k["t"] for k in plan.get("camera", [])]
        if len(K) > 2 and s.max() > 1:
            leg = [s[int(x * (n - 1)):max(int(y * (n - 1)), int(x * (n - 1)) + 1)].mean() for x, y in zip(K, K[1:])]
            c["velocidade_por_trecho"] = [round(float(x), 1) for x in leg]
            mid = [(i, max(p, q) / max(min(p, q), .05 * s.max())) for i, (p, q) in enumerate(zip(leg, leg[1:]))]
            for i, z in mid[:-1] if K[-1] >= 1 else mid:  # frear para a leitura final é o esperado
                if z > 4 and (i > 0 or leg[0] > .15 * s.max()):  # sair de um plano parado para ler a origem é normal
                    warn.append(("ritmo", str(i + 1), f"câmera muda de ritmo {z:.0f}x no quadro-chave {i + 1}; redistribua os tempos se não for intencional"))
    if hits:
        g = sorted({(h[0], h[1], h[2]) for h in hits})
        warn.append(("cruza", "", "letras atravessam umas às outras: " + ", ".join(f"{a} {i}×{j}" for a, i, j in g[:6])))
    many = [w for w in warn if w[0] == "blur"]
    if len(many) > 2:
        w0 = max(many, key=lambda w: rep[w[1]]["pico_%_tela_por_quadro"])
        warn = [w for w in warn if w[0] != "blur"] + [("blur", w0[1], w0[2] + f" (e mais {len(many) - 1} peças)")]
    plan.pop("_n", None)
    why = {d.get("id"): d["motion_why"] for _, d in mo.pieces(plan) if d.get("motion_why")}  # exceção assumida pela direção, com motivo escrito
    fine = [w for w in warn if w[1].split(":")[0] in why and w[0] in ("rapido", "salto")]
    warn = [w for w in warn if w not in fine]
    return dict(quadros=n, fps=fps, pecas=rep, camera=c, avisos=[w[2] for w in warn], justificados=[f"{w[2]} ({why[w[1].split(':')[0]]})" for w in fine]), warn, speed


def physics(plan):
    """O tempo de queda bate com a altura? 1 unidade = 1 m, salvo meta.unit."""
    w, D, u = [], plan["meta"]["duration"], plan["meta"].get("unit", 1)
    for d in plan.get("letters", []):
        for m in d.get("moves", []):
            if m.get("ease") == "drop" and "from" in m:
                h = np.linalg.norm(m["from"].get("offset", [0])) * u
                f = mo.FEEL.get(m.get("feel"), {})
                fall = (m["window"][1] - m["window"][0]) * D * (1 - m.get("stagger", f.get("stagger", .5))) * mo._drop(m.get("bounce", f.get("bounce", .3)))[0]
                real = math.sqrt(2 * h / 9.81)
                if not .6 < fall / real < 1.7:
                    w.append(f"{d['id']}: cai {h:.1f} m em {fall:.2f} s; na Terra levaria {real:.2f} s. Ajuste a janela{', ou assuma que é gigante ou câmera lenta' if fall > real else ''}")
    return w


def fix(plan, warn, frames):
    """Só correções que não mudam a ideia: desfoque, janela maior para o que passa rápido demais."""
    done, two = [], "actors" in plan
    kinds = {w[0] for w in warn}
    if "blur" in kinds:
        plan["meta"].update({"blur": 5} if two else {"motion_blur": .5})
        done.append("desfoque de obturador 180° ligado")
    for k, pid, _ in warn:
        if k not in ("rapido", "robotico"):
            continue
        for _, d in mo.pieces(plan):
            if d.get("id") == pid.split(":")[0]:
                for m in mo.moves(d):
                    if k == "robotico" and m.pop("ease", None):
                        done.append(f"{pid}: curva constante trocada pela do material")
                    if k == "rapido" and m.get("ease") not in ("drop", "strike"):
                        a, b = m["window"]
                        g = .15 * (b - a)
                        m["window"] = [round(max(0, a - g), 3), round(min(.97, b + g), 3)]
                        done.append(f"{pid}: janela {[a, b]} -> {m['window']}")
    return done


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("plan")
    ap.add_argument("--fix")
    ap.add_argument("--curves")
    a = ap.parse_args()
    plan = json.load(open(a.plan))
    raw = copy.deepcopy(plan)
    if "actors" not in plan:
        import bpy  # noqa: F401
    mo.inherit(plan)
    feels = {}
    for _, d in mo.pieces(plan):
        for m in mo.moves(d):
            e = m.get("ease") or m.get("feel") or "padrão"
            feels.setdefault(e if isinstance(e, str) else json.dumps(e), set()).add(d.get("id"))
    rep, warn, speed = measure(plan)
    rep["curvas_usadas"] = {k: len(v) for k, v in feels.items()}
    if list(feels) == ["padrão"] and sum(map(len, feels.values())) > 1:
        rep["avisos"].append("tudo usa a curva padrão: declare `feel` no material (pedra, borracha, areia…)")
    rep["avisos"] += physics(plan)
    if a.fix:
        log = []
        for _ in range(2):  # mais que isso já muda a coreografia: é decisão de direção
            d = fix(raw, warn, rep["quadros"])
            if not d:
                break
            log += d
            q, warn, speed = measure({**copy.deepcopy(raw)})
            rep.update({"depois": q["avisos"]})
        json.dump(raw, open(a.fix, "w"), ensure_ascii=False, indent=1)
        rep["corrigido"] = log or "nada com correção automática segura"
    rep["pecas"] = dict(sorted(rep["pecas"].items(), key=lambda q: -q[1]["pico_%_tela_por_quadro"])[:12])
    if a.curves:
        from PIL import Image, ImageDraw
        top = sorted(speed, key=lambda k: -speed[k].max())[:10]
        im = Image.new("RGB", (1000, 60 * len(top) + 10), "white")
        dr = ImageDraw.Draw(im)
        for r, k in enumerate(top):
            y = speed[k] / max(speed[k].max(), 1e-9)
            dr.text((6, 60 * r + 30), k[:18], fill="black")
            dr.line([(130 + 860 * i / (len(y) - 1), 60 * r + 62 - 50 * v) for i, v in enumerate(y)], fill=(200, 60, 30), width=2)
        im.save(a.curves)
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    sys.exit(bool(rep["avisos"]))
