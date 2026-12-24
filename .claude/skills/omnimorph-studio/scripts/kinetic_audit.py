#!/usr/bin/env python3
"""Auditoria do filme tipográfico 2D, antes do render: leitura, correspondência, fidelidade, movimento, sincronia e repetição.
  python kinetic_audit.py filme.json [--matrix matriz.md]
Sai com erro enquanto houver pendência. Mede defeito e repetição; se a ideia é boa, só olhando."""
import argparse, itertools, json, math, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import graphics2d as g2
import kinetic2d as k2

FAST = 7.5  # % da largura por quadro: além disso o olho perde a peça


def spans(F):
    """Trechos em que cada estado está em repouso."""
    out = []
    for i in range(len(F.states)):
        a = F.via[i]["b"] if F.via[i] else 0
        out.append((a, F.via[i + 1]["a"] if i + 1 < len(F.states) else F.me["duration"]))
    return out


def reading(F, warn):
    R, rep = spans(F), []
    for i, st in enumerate(F.defs):
        z = F.view(i)[1]
        boxes = {}
        for k, e in st.items():
            if "text" not in e:
                continue
            ps = F.states[i][k]
            lo, hi = g2.bounds(ps)
            cap = F.capheight(e) * z ** e.get("depth", 1)
            boxes[k] = (lo, hi)
            j0 = i
            while j0 > 0 and F.defs[j0 - 1].get(k, {}).get("text") == e["text"]:
                j0 -= 1
            j1 = i
            while j1 + 1 < len(R) and F.defs[j1 + 1].get(k, {}).get("text") == e["text"]:
                j1 += 1
            if j0 == i:  # tempo na tela somando os estados em que continua
                t0, t1 = R[i][0], R[j1][1]
                if i and F.via[i] or i == 0 and F.via[0]:  # texto que chega falado já se lê durante a chegada
                    parts = [p for p in (F.via[i] or {}).get("parts", []) if any(q.el == k for q in p.T)]
                    t0 = min([(p.a + 2 * p.b) / 3 for p in parts] + [t0])
                n = len(str(e["text"]).split())
                need = .35 + .27 * n if n > 1 else .5
                rep.append({"texto": str(e["text"])[:40], "na_tela_s": round(t1 - t0, 2), "precisa_s": round(need, 2)})
                if t1 - t0 < need:
                    warn.append(f"leitura: '{str(e['text'])[:30]}' fica {t1 - t0:.2f}s; pede {need:.2f}s")
            if cap < .020 * F.H:
                warn.append(f"leitura: '{str(e['text'])[:30]}' com maiúscula de {cap:.0f}px em {F.H}; mínimo {.02 * F.H:.0f}")
            m = (lo + hi) / 2
            under = [(p.z, n, p) for n, p in enumerate(q for v in F.states[i].values() for q in v) if p.z <= ps[0].z and p.el != k and not p.h and len(p.o) == 1 and np.ptp(p.o[0], 0).min() > 0 and (p.box()[0] <= m).all() and (p.box()[1] >= m).all()
                     and "text" not in st[p.el]]
            ground = max(under, key=lambda q: q[:2])[2].col if under else F.bg(i)
            for col in {p.col for p in ps}:
                c, big = g2.contrast(col, ground), cap > .035 * F.H
                if c < (3 if big else 4.5):
                    warn.append(f"contraste: '{str(e['text'])[:30]}' tem {c:.1f}:1 no estado {i + 1}; pede {3 if big else 4.5}:1")
            c, zz, r = F.view(i)
            X = F.xf((c, zz, r), 1, e.get("depth", 1))
            q = X(np.array([lo, hi, (lo[0], hi[1]), (hi[0], lo[1])]))
            if (q.min(0) < (.02 * F.W, .02 * F.H)).any() or (q.max(0) > (.98 * F.W, .98 * F.H)).any():
                warn.append(f"enquadramento: '{str(e['text'])[:30]}' encosta na borda ou sai do quadro no estado {i + 1}")
        for (a, x), (b, y) in itertools.combinations(boxes.items(), 2):
            if (np.minimum(x[1], y[1]) - np.maximum(x[0], y[0]) > 2).all():
                warn.append(f"sobreposição: textos '{a}' e '{b}' no estado {i + 1}")
        sizes = sorted({round(F.capheight(e) / 4) for e in st.values() if "text" in e})
        if len(sizes) > 4:
            warn.append(f"hierarquia: {len(sizes)} corpos de texto no estado {i + 1}; até 4 se distinguem")
    fam = {e["_font"] for st in F.defs for e in st.values() if "_font" in e}
    if len({os.path.basename(f).split("-")[0] for f in fam}) > 3:
        warn.append("hierarquia: mais de três famílias tipográficas no mesmo filme")
    return rep


def bonds(F, warn):
    """Quanto da matéria tem origem e destino declarados."""
    rep = []
    for i, v in enumerate(F.via):
        if not v or v["through"]:
            continue
        for name, ps in (("some", v["lost"]), ("surge", v["born"])):
            ids = sorted({p.el for p in ps})
            if ids:
                warn.append(f"correspondência: no estado {i + 1}, {', '.join(ids)} {name} sem que `parts` diga como")
        if i:
            area = lambda ps: sum(sum(abs(k2.ol.area(q)) for q in p.o) - sum(abs(k2.ol.area(q)) for q in p.h) for p in ps if p.el != k2.SCREEN and p.depth == 1)
            tot = area(sum([q.S for q in v["parts"]], [])) + area(v.get("still", []))
            kept = area(sum([q.S for q in v["parts"] if q.T], [])) + area(v.get("still", []))
            r = kept / max(tot, 1e-6)
            rep.append(round(r, 2))
            if r < .35 and not v["d"].get("why"):
                warn.append(f"continuidade: só {r:.0%} da matéria do estado {i} continua no {i + 1}; o resto apenas sai de cena (justifique em via.why ou ligue as peças)")
    return rep


def fidelity(F, warn):
    """O quadro em que a transformação acaba é igual ao desenho em repouso? Salto aqui é a troca de imagem que o olho pega."""
    worst = 0
    for i, v in enumerate(F.via):
        if not v:
            continue
        for t, who in ((v["a"], "começo"), (v["b"], "fim")):
            e = .001
            s = 540 / F.H
            a, b = (np.asarray(F.frame(x, s), np.float32) for x in (max(0, t - e), t + e))
            d = np.min([np.abs(a - np.roll(b, (y, x), (0, 1))).max(2) for y in (-1, 0, 1) for x in (-1, 0, 1)], 0)  # 1 px é arredondamento do traçador, não salto
            r = float((d > 90).mean() * 100)
            worst = max(worst, r)
            if r > .12:
                warn.append(f"salto: {r:.2f}% da tela muda de uma vez no {who} da passagem {i + 1} ({t:.2f}s)")
    return round(worst, 3)


def jumps(F, warn, box=60):
    """Salto no meio do caminho: a mudança de um quadro que continua inteira mesmo cortando o intervalo em 64."""
    fps, S = F.me["fps"], 180 / F.H
    step = [q for v in F.via if v for q in v["parts"] if q.how in ("count", "type")]  # troca de algarismo e de letra é salto de propósito: durante a medida, texto inteiro
    keep = [(q, q.at) for q in step]
    for q in step:
        q.at = lambda t, q=q: list(q.T) if q.T and t >= q.a else list(q.S) if q.S and t < q.b else []

    def pic(t):
        return np.asarray(F.frame(t, S), np.int16)

    def gap(a, b):
        d = np.abs(a - b).max(2) > box
        if d.any():  # 1 px é arredondamento do traçador
            d = np.min([np.abs(a - np.roll(b, (y, x), (0, 1))).max(2) for y in (-1, 0, 1) for x in (-1, 0, 1)], 0) > box
        return float(d.mean() * 100)
    T = np.arange(round(F.me["duration"] * fps)) / fps
    live = [n for n in range(len(T) - 1) if any(v and v["a"] - 1 / fps <= T[n] <= v["b"] for v in F.via)]
    P = {}
    D = {}
    for n in live:
        for k in (n, n + 1):
            if k not in P:
                P[k] = pic(T[k])
        D[n] = gap(P[n], P[n + 1])
        P.pop(n - 1, None)
    hits = []
    for n, d in D.items():
        near = [D[k] for k in (n - 2, n - 1, n + 1, n + 2) if k in D]
        if d < .25 or near and d < 1.25 * np.median(near):
            continue
        a, b = T[n], T[n + 1]
        A, B = pic(a), pic(b)
        for _ in range(6):
            m = (a + b) / 2
            M = pic(m)
            if gap(A, M) >= gap(M, B):
                b, B = m, M
            else:
                a, A = m, M
        if gap(A, B) > max(.15, .2 * d) and not any(abs(b - e) < 1 / fps for q in step for e in (q.a, q.b)):
            hits.append((float(b), gap(A, B)))
    for q, f in keep:
        q.at = f
    for t, r in hits:
        warn.append(f"salto: {r:.2f}% da tela muda de uma vez em {t:.2f}s (quadro {int(t * fps)}), no meio do movimento; se são cores que trocam de ordem, fixe com `z`")
    return len(hits)


def octant(v):
    return "parado" if np.hypot(*v) < 40 else ["direita", "baixo-dir", "baixo", "baixo-esq", "esquerda", "cima-esq", "cima", "cima-dir"][int(round(math.atan2(v[1], v[0]) / math.pi * 4)) % 8]


def motion(F, warn):
    """Velocidade das peças na tela e direção dominante, medidas; não o que o plano diz."""
    fps, rows = F.me["fps"], []
    for i, v in enumerate(F.via):
        if not v:
            rows.append(None)
            continue
        peak, move, spread = 0, np.zeros(2), []
        for q in v["parts"]:
            ts = np.arange(q.a, q.b + 1e-9, 1 / fps)
            if q.S and q.T:
                C = [q.at(t) for t in ts]
                if any(p.tag is not None for c in C for p in c):  # cada pedaço contra ele mesmo; peça inteira ainda parada não conta
                    both = [{p.tag: p.mid() for p in c if p.tag is not None} for c in C]
                    st = [np.linalg.norm(y[k] - x[k]) / F.W * 100 for x, y in zip(both, both[1:]) for k in x.keys() & y.keys()]
                    peak = max(peak, max(st, default=0))
                if hasattr(q, "bonds"):
                    move += np.mean([b - a for a, b, _ in q.bonds], 0)
                C = [[p.mid() for p in c if p.o] for c in C] if q.how != "morph" else [[]]
                n = {len(c) for c in C[1:-1]}
                if len(n) == 1 and n != {0} and len(C) > 4:
                    X = np.array(C[1:-1])
                    sp = np.linalg.norm(np.diff(X, axis=0), axis=2) / F.W * 100
                    peak = max(peak, float(np.percentile(sp.max(0), 90)))
                    a = np.linalg.norm(np.diff(X, 2, axis=0), axis=2).max(1)
                    if len(a) > 6 and a.max() > 6 and a.max() > 9 * np.median(a) and q.d.get("ease") not in ("strike", "drop", "linear"):
                        warn.append(f"movimento: tranco na passagem {i + 1} em {ts[int(a.argmax()) + 2]:.2f}s ({q.d.get('from')} -> {q.d.get('to')})")
                    move += (X[-1] - X[0]).mean(0)
        if peak > FAST and not v["d"].get("fast_why"):
            warn.append(f"movimento: peças a {peak:.1f}% da tela por quadro na passagem {i + 1}; alongue ou justifique em via.fast_why")
        rows.append({"pico": round(peak, 1), "direcao": octant(move)})
    R = spans(F)
    for i, (a, b) in enumerate(R):
        busy = F.cfg["states"][i].get("accents") or "cam_to" in F.cfg["states"][i]
        if b - a > 3.2 and not busy:
            warn.append(f"ritmo: estado {i + 1} fica {b - a:.1f}s sem nada acontecer; use accents, cam_to ou outro estado")
    return rows


def sync(F, warn):
    """Toda ideia dita tem resposta visual na hora em que é dita?"""
    N = F.cfg.get("narration")
    if not N or not N.get("words"):
        return "sem narração"
    import narrate
    ev = []
    for v in F.via:
        if v:
            ev += [(q.a, q.b) for q in v["parts"] if not q.d.get("auto")] or [(v["a"], v["b"])]
    ev += [(F.cue(a["cue"]) - .12, F.cue(a["cue"]) + .4) for st in F.cfg["states"] for a in st.get("accents", [])]
    for b in narrate.beats(N["words"]):
        hit = [e for e in ev if e[0] < b["t"][1] and e[1] > b["t"][0] - .3]
        if not hit:
            warn.append(f"sincronia: nada acontece enquanto se diz '{b['say'][:40]}'")
    late = []
    for v in F.via:
        for d in ([v["d"]] + v["d"].get("parts", [])) if v else []:
            if "cue" in d:
                late.append(round(d.get("lag", 0), 2))
                if not -.4 <= d.get("lag", 0) <= .35:
                    warn.append(f"sincronia: '{d['cue']}' chega {d['lag']:+.2f}s da palavra; até 0,35 depois ou 0,4 antes")
    end = N["words"][-1][2]
    if F.me["duration"] < end + .6:
        warn.append(f"sincronia: o filme acaba {F.me['duration'] - end:.2f}s depois da última palavra; deixe 0,6 s ou mais")
    return {"tempo": N.get("timing", "?"), "ancoras": len(late), "atrasos_s": late}


# ---------- diversidade ----------
WEIGHT = dict(transformacao=.28, caminho=.10, ordem=.07, entrada=.10, saida=.06, camera=.12, composicao=.13, material=.07, direcao=.07)


def matrix(F, mot):
    rows = []
    for i, v in enumerate(F.via):
        ps = [p for q in F.states[i].values() for p in q]
        c, z, r = F.view(i)
        X = F.xf((c, z, r), 1, 1)
        grid = np.zeros((3, 5))
        for p in ps:
            lo, hi = (X(q) / (F.W, F.H) for q in p.box())
            a, b = np.floor(lo * (5, 3)).astype(int), np.floor(hi * (5, 3)).astype(int)
            grid[max(0, a[1]):b[1] + 1, max(0, a[0]):b[0] + 1] = 1
        kinds = {next(k for k in g2.KINDS if k in e) for e in F.defs[i].values()}
        row = {"cena": F.cfg["states"][i].get("id", str(i + 1)), "composicao": {f"{a}{b}" for a, b in np.argwhere(grid)} | {"*" + k for k in kinds}}
        if v:
            if v["through"]:
                row.update(transformacao={"travessia:" + v["d"].get("mode", "hole")}, caminho={"mergulho"}, ordem={"-"}, entrada=set(), saida=set(), material={"camera"})
            else:
                P = v["parts"]
                tw = [q for q in P if q.S and q.T]
                main = [q for q in tw if not q.d.get("auto")] or tw
                many = lambda q: q.how + (":" + q.d.get("cut", "voronoi") if q.how == "morph" and len(q.S) != len(q.T) else ":" + q.d.get("crease", "arrow") if q.how == "fold" else ":1a1" if q.how == "morph" else "") + ("+tela" if any(p.el == k2.SCREEN for p in q.S + q.T) else "") + ("+liquido" if "blend" in q.d else "")
                row.update(transformacao={many(q) for q in main}, caminho={("orbita" if "orbit" in q.d else "arco" if q.d.get("arc") else "reto") + ("+giro" if q.d.get("spin") else "") for q in main},
                           ordem={q.d.get("order", "left") for q in P if len(q.ph) > 1}, entrada={q.how for q in P if not q.S}, saida={q.how for q in P if not q.T}, material={q.d.get("feel") or str(q.d.get("ease", "padrão")) for q in main})
            row["direcao"] = {mot[i]["direcao"]} - {"parado"}
            row["duracao"] = round(v["b"] - v["a"], 2)
        a = F.view(i - 1) if i else None
        cam = set()
        if v and v["through"]:
            cam = {"travessia"}
        elif a and v:
            d = (c - a[0]) / F.W
            cam |= ({"aproxima" if z > a[1] else "afasta"} if abs(math.log(z / a[1])) > .06 else set()) | ({"pan " + octant((c - a[0]) * 4)} if np.hypot(*d) > .02 else set()) | ({"gira"} if abs(r - a[2]) > .02 else set())
            cam |= {"segue"} if v["d"].get("follow") is not None else set()
        if "cam_to" in F.cfg["states"][i]:
            e, f = F.cam(i), F.cam(i, "cam_to")
            cam.add("deriva " + ("in" if f[2] > e[2] + .005 else "out" if f[2] < e[2] - .005 else "lateral") + (" gira" if abs(f[3] - e[3]) > .01 else ""))
        if len({p.depth for p in ps}) > 1:
            cam.add("paralaxe")
        row["camera"] = cam or {"fixa"}
        rows.append(row)
    return rows


def alike(x, y):
    """Semelhança 0..1. Cor e velocidade não entram: mudar só isso não é criar."""
    s = w = 0
    for k, p in WEIGHT.items():
        a, b = x.get(k), y.get(k)
        if a is None or b is None or not (a | b):
            continue
        s, w = s + p * len(a & b) / len(a | b), w + p
    return s / w if w else 0


def diversity(F, mot, warn):
    M = matrix(F, mot)
    why = [st.get("repeat_why") for st in F.cfg["states"]]
    pairs = []
    for i, j in itertools.combinations([i for i, v in enumerate(F.via) if v], 2):
        a = alike(M[i], M[j])
        pairs.append((round(a, 2), M[i]["cena"], M[j]["cena"]))
        lim = .45 if j == i + 1 else .58
        if a > lim and not why[j]:
            warn.append(f"repetição: '{M[j]['cena']}' é {a:.0%} igual a '{M[i]['cena']}' (limite {lim:.0%}); mude transformação, caminho ou composição, ou assuma em repeat_why")
    n = sum(v is not None for v in F.via)
    if n >= 4:
        for k, name in (("transformacao", "transformação"), ("entrada", "entrada"), ("saida", "saída"), ("camera", "câmera"), ("composicao", "")):
            if k == "composicao":
                continue
            c = {}
            for r in [r for r, v in zip(M, F.via) if v]:
                for x in r.get(k) or ():
                    c[x] = c.get(x, 0) + 1
            for x, q in c.items():
                if x in ("tween", "paralaxe"):  # manter em cena o que já está, ou ter fundo em profundidade, não é efeito repetido
                    continue
                if q > max(2, n * .4) and not (k == "camera" and x == "fixa" and q <= n * .6):
                    free = {"transformacao": set(k2.HOWS) - {y.split(":")[0] for y in c}, "entrada": set(k2.ENTERS) - set(c), "saida": set(k2.ENTERS) - {"count"} - set(c), "camera": {n for n, w in (("aproximar", "aproxima"), ("afastar", "afasta"), ("pan", "pan"), ("travessia", "travessia"), ("seguir peça", "segue"), ("girar", "gira")) if not any(y.startswith(w) for y in c)}}[k]
                    warn.append(f"repetição: {name} '{x}' em {q} de {n} passagens; sem uso ainda: {', '.join(sorted(free)) or 'varie corte e caminho'}")
    return M, sorted(pairs, reverse=True)[:3], round(1 - float(np.mean([p[0] for p in pairs])), 2) if pairs else None


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("film")
    ap.add_argument("--matrix", help="grava a matriz de diversidade em markdown")
    a = ap.parse_args()
    F, warn = k2.load(a.film), []
    for i, st in enumerate(F.cfg["states"]):
        if not st.get("why"):
            warn.append(f"narrativa: estado {i + 1} não diz por que existe (`why`)")
    rep = {"estados": len(F.states), "leitura": reading(F, warn), "materia_que_continua": bonds(F, warn), "salto_maximo_%": fidelity(F, warn)}
    rep["saltos_no_meio"] = jumps(F, warn)
    mot = motion(F, warn)
    rep["pico_%_tela_por_quadro"] = [m and m["pico"] for m in mot]
    rep["sincronia"] = sync(F, warn)
    M, top, div = diversity(F, mot, warn)
    rep["diversidade"] = {"indice": div, "pares_mais_parecidos": top}
    if a.matrix:
        ks = ["cena", "transformacao", "caminho", "ordem", "entrada", "saida", "camera", "direcao", "material", "duracao"]
        sh = lambda v: ", ".join(sorted(v)) if isinstance(v, set) else str(v if v is not None else "-")
        open(a.matrix, "w").write("| " + " | ".join(ks) + " |\n" + "|---" * len(ks) + "|\n" + "\n".join("| " + " | ".join(sh(r.get(k)) or "-" for k in ks) + " |" for r in M) + "\n")
    rep["avisos"] = warn
    print(json.dumps(rep, ensure_ascii=False, indent=1))
    sys.exit(bool(warn))


if __name__ == "__main__":
    main()
