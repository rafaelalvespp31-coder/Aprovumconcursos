#!/usr/bin/env python3
"""Lê a narração, marca o tempo de cada palavra, separa os momentos e diz que relação cada um explica.
  python narrate.py "texto" | roteiro.txt | legenda.srt | palavras.json [--rate 5] [--out beats.json] [--draft filme.json]
Com áudio, passe a transcrição com tempos (SRT, VTT ou JSON com word/start/end): só assim a sincronia é real. Sem áudio, o tempo é
estimado por sílabas. --draft monta um primeiro filme tocável para kinetic2d.py: é rascunho para dirigir, não entrega."""
import argparse, json, os, re, sys, unicodedata

STOP = set("a o as os um uma uns umas de do da dos das em no na nos nas por pelo pela pelos pelas para com sem que e ou mas se é são foi ser está estão ele ela eles elas você seu sua seus suas isso isto esse essa este esta ao aos à às já não mais muito quando como também só até entre sobre cada todo toda precisa deve pode vai há tem ter antes depois então porque portanto".split())
NUM = {w: i for i, w in enumerate("zero um dois três quatro cinco seis sete oito nove dez onze doze".split())} | {"duas": 2, "uma": 1}
REL = [  # (relação, padrão, intenção, formas visuais que explicam, da mais direta à mais inesperada)
    ("proporcao", r"\d+\s?%|por cento|metade|um terço|dois terços|um quarto|maioria", "demonstrar", ["donut que enche até o valor", "a própria frase com a fração das letras em outra cor", "cem pontos, os que contam mudam de forma"]),
    ("negacao", r"\bnão\b|\bnunca\b|\bsem\b|\bfalta|\bexceto\b|proibid|negad|elimina|perde", "tensão", ["o elemento que falta se solta e cai", "a linha que ligava tudo se parte", "a palavra é riscada pelo próprio traço"]),
    ("comparacao", r"mais .{0,30}(do )?que|menos .{0,30}(do )?que|\bmaior\b|\bmenor\b|enquanto|\bversus\b|já o |já a |em vez de", "explicar", ["duas barras medidas na mesma base", "balança: um lado pesa e inclina o outro", "a mesma letra em dois tamanhos"]),
    ("sequencia", r"primeir|segund[oa] |depois|em seguida|por fim|etapa|passo|fases?\b", "explicar", ["trilha com paradas que a câmera percorre", "degraus montados pelas palavras", "uma forma só que muda a cada etapa"]),
    ("crescimento", r"aument|cresc|dobr|triplic|sobe|acumul|multiplic", "demonstrar", ["barras que sobem em ordem", "a palavra engorda de peso e escala", "linha que sai de uma letra e sobe"]),
    ("reducao", r"diminu|cai |reduz|encolh|baix", "demonstrar", ["barra que desce", "a frase perde letras até restar o essencial", "zoom que afasta"]),
    ("prazo", r"prazo|\bdata\b|\bdias?\b|\bhoras?\b|minutos?|semanas?|\bmês\b|\bmeses\b|\banos?\b|até \d", "destacar", ["o O vira relógio", "calendário montado por letras", "barra de tempo que se consome"]),
    ("causa", r"porque|por isso|\bse\b|\bquando\b|faz com que|leva a|resulta|causa", "explicar", ["um elemento bate no outro e o transforma", "seta que nasce da primeira palavra e desenha a segunda", "dominó de letras"]),
    ("hierarquia", r"acima|abaixo|superior|inferior|dentro d|fazem parte|divid|compost|formad", "explicar", ["caixas dentro de caixas", "árvore que cresce de uma palavra", "zoom para dentro da parte"]),
    ("definicao", r"\bé (um|uma|o|a)\b|significa|chama-se|quer dizer|define|conceito", "destacar", ["a palavra se abre e mostra o sentido dentro", "verbete: termo grande, sentido pequeno", "a letra vira o objeto que ela nomeia"]),
    ("conclusao", r"portanto|assim,|logo,|enfim|resumo|no fim|pront[oa]|dentro\b|aprovad", "concluir", ["tudo o que apareceu se reúne na palavra final", "a composição volta à primeira frase", "travessia por uma letra até o fundo limpo"]),
]
fold = lambda s: "".join(c for c in unicodedata.normalize("NFD", s.lower()) if not unicodedata.combining(c))
bare = lambda w: w.strip(".,;:!?…()\"“”'—-").lower()


def syllables(w):
    w = bare(w)
    if w.replace(",", "").replace(".", "").replace("%", "").isdigit():
        return max(2, len(w) * 2)
    return max(1, len(re.findall(r"[aeiouáéíóúâêôãõà]+", w)) + len(re.findall(r"[íú]a|ia\b|io\b|ea|eo|oa|a[íú]", w)))


def estimate(txt, rate, t=0.4):
    out = []
    for w in txt.split():
        d = max(.13, syllables(w) / rate)
        out.append([w, round(t, 3), round(t + d, 3)])
        t += d + {",": .22, ";": .35, ":": .35, ".": .6, "!": .6, "?": .6, "…": .7}.get(w.rstrip("\"”')")[-1:], .03)
    return out


def read(src, rate):
    """(palavras, de onde vem o tempo)"""
    if not os.path.exists(src):
        return estimate(src, rate), "estimado por sílabas"
    raw = open(src, encoding="utf-8-sig").read()
    if src.endswith(".json"):
        d = json.load(open(src))
        d = d.get("words") or sum([s.get("words", []) for s in d.get("segments", [])], []) if isinstance(d, dict) else d
        return [[w["word"].strip(), w["start"], w["end"]] if isinstance(w, dict) else list(w) for w in d], "transcrição por palavra"
    if src.endswith((".srt", ".vtt")):
        sec = lambda s: sum(float(x) * k for x, k in zip(reversed(s.replace(",", ".").split(":")), (1, 60, 3600)))
        out = []
        for a, b, tx in re.findall(r"([\d:.,]+)\s*-->\s*([\d:.,]+)[^\n]*\n(.*?)(?=\n\s*\n|\Z)", raw, re.S):
            q = estimate(re.sub(r"<[^>]+>", "", tx), rate, 0)
            k, t0 = (sec(b) - sec(a)) / max(q[-1][2], 1e-6), sec(a)
            out += [[w, round(t0 + x * k, 3), round(t0 + y * k, 3)] for w, x, y in q]
        return out, "legenda (tempo por bloco, palavra estimada dentro do bloco)"
    return estimate(raw, rate), "estimado por sílabas"


def listing(ws):
    """Itens de 'a, b e c' depois de ':' ou no fim da frase."""
    s = " ".join(ws)
    s = s.split(":")[-1] if ":" in s else s
    parts = [p.strip(" .!?;") for p in re.split(r",| e (?=[^,]*$)", s)]
    ok = len(parts) >= 3 and all(1 <= len(p.split()) <= 5 for p in parts[1:])
    return parts if ok and (":" in " ".join(ws) or len(parts[0].split()) <= 5) else []


def beats(words):
    """Um momento por ideia: fecha em ponto, e em vírgula ou dois-pontos quando já há frase bastante."""
    out, cur = [], []
    for i, w in enumerate(words):
        cur.append(w)
        rest = " ".join(x[0] for x in words[i + 1:i + 9])
        if re.search(r"[.!?…]$", w[0]) or (w[0][-1] in ";," and len(cur) >= 4 and "," not in rest.split(".")[0] and " e " not in rest.split(".")[0]) or len(cur) > 22:
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    res = []
    for q in out:
        ws = [x[0] for x in q]
        s = " ".join(ws)
        items = listing(ws)
        n = next((NUM[bare(w)] for w, nx in zip(ws, ws[1:] + [""]) if NUM.get(bare(w), 0) > 1 or bare(w) == "um" and False), None)
        rel = (["enumeracao"] if items or n else []) + [r for r, p, *_ in REL if re.search(p, s.lower())]
        info = {r: (i, v) for r, _, i, v in REL}
        info["enumeracao"] = ("explicar", ["o número se divide na quantidade que ele diz", "cada item nasce da palavra que o nomeia", "lista que a câmera percorre"])
        cand = [bare(w) for w in ws if bare(w) not in STOP and (len(bare(w)) > 3 or bare(w).isdigit())]
        seen = list(dict.fromkeys(cand))
        key = sorted(seen, key=lambda w: (-(w in NUM or any(c.isdigit() for c in w)) * 3 - len(w) / 12 - (seen.index(w) == len(seen) - 1) * .8, seen.index(w)))[:4]
        res.append({"t": [q[0][1], q[-1][2]], "say": s, "keywords": key, "items": items, "count": n, "relation": rel or ["afirmacao"],
                    "intent": info[rel[0]][0] if rel else "destacar", "forms": sum([info[r][1] for r in rel[:2]], []) or ["a palavra central muda de peso no instante em que é dita", "a frase se arruma na forma do que ela diz", "uma letra vira o objeto citado"]})
    return res


def draft(words, bs, W=1920, H=1080):
    """Primeiro corte automático: uma composição por momento, sem repetir passagem, ordem nem câmera."""
    used = {}

    def least(kind, opts):
        o = min(opts, key=lambda k: (used.get((kind, json.dumps(k)), 0), opts.index(k)))
        used[(kind, json.dumps(o))] = used.get((kind, json.dumps(o)), 0) + 1
        return o
    morphs = [{"cut": "voronoi", "order": "reading", "arc": 80, "alternate": True, "feel": "plastic"}, {"cut": "fan", "order": "center", "orbit": .12, "feel": "paper"}, {"cut": "rows", "order": "random", "feel": "stone", "arc": -140},
              {"cut": "columns", "order": "right", "feel": "gel", "stagger": .3}, {"cut": "voronoi", "order": "edges", "spin": 360, "feel": "wood"}]
    ins = ["rise", "trim", "wipe", "slice", "iris", "unfold", "grow", "type"]
    grounds, cams = ["paper", "ink", "sea", "paper", "accent"], [{}, {"to": {"zoom": 1.07}}, {"from": {"center": [W * .47, H / 2], "zoom": 1.06}, "to": {"center": [W * .53, H / 2], "zoom": 1.06}}, {"from": {"zoom": 1.1}, "to": {"zoom": 1}}, {"to": {"zoom": 1.05, "roll": 1.5}}]
    states, prev = [], None
    for n, b in enumerate(bs):
        g = grounds[n % len(grounds)] if n < len(bs) - 1 else "paper"
        fg, hot = ("ink", "accent") if g == "paper" else ("paper", "sun")
        E, extra, L, r = [], [], [], b["relation"][0]
        pc = re.search(r"(\d+)\s?%", b["say"])
        title = lambda y, h, box: {"id": f"t{n}", "text": b["say"], "at": [W / 2, y], "fit": box, "height": h, "color": fg, "words": {k: hot for k in b["keywords"][:2]}}
        if b["items"]:
            it = b["items"][:5]
            head = b["say"].split(":")[0] if ":" in b["say"] else ""
            if head:
                E.append({"id": f"t{n}", "text": head, "at": [W / 2, 260], "fit": [1500, 190], "height": 76, "color": fg, "words": {k: hot for k in b["keywords"][:2]}})
            col = least("arr", ["row", "column"]) if len(it) < 5 else "row"
            E += [{"id": f"c{n}{i}", "card": "fill", "radius": 28, "color": hot if g != "paper" else "sea"} for i in range(len(it))]
            L = [{col: [f"c{n}{i}" for i in range(len(it))], "box": [W / 2, 660 if head else 540, 1560, 420 if head else 520] if col == "row" else [W / 2, 680 if head else 540, 1000, 600], "gap": 50 if col == "row" else 30}]
            for i, x in enumerate(it):
                E.append({"id": f"k{n}{i}", "text": x, "role": "text", "on": f"c{n}{i}", "height": 46})
                extra.append((f"k{n}{i}", next(w[1] for w in words if bare(w[0]) == bare(x.split()[0]) and w[1] >= b["t"][0])))
            body = [f"c{n}{i}" for i in range(len(it))]
        elif pc:
            E += [{"id": f"d{n}", "donut": int(pc[1]) / 100, "size": 230, "width": 80, "at": [560, 540], "color": hot, "track": "#8a94a3"}, {"id": f"v{n}", "text": pc[0], "at": [560, 540], "height": 80, "color": fg},
                  {**title(540, 70, [820, 420]), "at": [1330, 540]}]
            body = [f"d{n}"]
        else:
            E.append(title(540, 150, [1560, 560]))
            body = [f"t{n}"]
        st = {"id": f"m{n + 1}", "why": f"{r}: {b['forms'][0]}", "bg": g, "says": b["t"], "elements": E, **({"layout": L} if L else {})}
        c = least("cam", cams)
        if "from" in c:
            st["cam"] = c["from"]
        if "to" in c:
            st["cam_to"] = c["to"]
        if prev is None:
            st["via"] = {"window": [max(0, b["t"][0] - .3), max(b["t"][0] + .6, min(b["t"][1] - .5, b["t"][0] + 1.6))], "parts": [{"to": f"t{n}" if any(e["id"] == f"t{n}" for e in E) else "*", "how": least("in", ins), "unit": "word", "order": "reading"}]}
            rest = [e["id"] for e in E if e["id"] != f"t{n}"]
            if rest:
                st["via"]["parts"].append({"to": ",".join(rest), "how": least("in", ins), "win": [.3, 1]})
        else:
            a = max(prev[1] - .05, b["t"][0] - .3)
            e = a + 1.25
            parts = [{"from": prev[2], "to": ",".join(body), "how": "morph", **least("m", morphs)}]
            late = [x for x in E if x["id"] not in body]
            for x in late:
                cue = next((q for k, q in extra if k == x["id"]), None)
                parts.append({"to": x["id"], "how": least("in", ins) if not x["id"].startswith("k") else (used.setdefault(("lab", n), least("in", ins[:6]))), "unit": "word", **({"cue": cue, "dur": .5, "lag": .12} if cue else {"win": [.45, 1]})})
                if cue:
                    e = max(e, cue + .14)
            st["via"] = {"window": [round(a, 3), round(e, 3)], "parts": parts}
            for q in parts[1:]:
                if "cue" in q:
                    q["dur"] = round(min(.5, q["cue"] + .12 - a), 3)
            parts[0]["win"] = [0, round(min(1, 1.25 / (e - a)), 3)]
            if prev[3]:
                parts.append({"from": prev[3], "how": least("out", ins[2:7]), "win": [0, round(.5 / (e - a), 3)]})
        ids = [x["id"] for x in E if x["id"] not in body]
        prev = (n, b["t"][1], ",".join(body), ",".join(ids))
        states.append(st)
    return {"meta": {"fps": 30, "duration": round(words[-1][2] + 1.3, 2), "resolution": [W, H], "bg": "paper", "blur": 5}, "concept": "RASCUNHO AUTOMÁTICO: escreva aqui a ideia que liga as cenas",
            "look": {"palette": {"paper": "#f3ecdd", "ink": "#16232e", "accent": "#d9482b", "sun": "#f2b134", "sea": "#1f6f78"}, "type": {"title": "institucional", "text": "institucional"}}, "states": states}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("source")
    ap.add_argument("--rate", type=float, default=5.0, help="sílabas por segundo; 4 é calmo, 6 é acelerado")
    ap.add_argument("--out")
    ap.add_argument("--draft")
    a = ap.parse_args()
    words, how = read(a.source, a.rate)
    bs = beats(words)
    nar = {"text": " ".join(w[0] for w in words), "timing": how, "words": words}
    if a.draft:
        json.dump({**(d := draft(words, bs)), "narration": nar}, open(a.draft, "w"), ensure_ascii=False, indent=1)
    out = json.dumps({"narration": nar, "beats": bs}, ensure_ascii=False, indent=1)
    if a.out:
        open(a.out, "w").write(out)
    print(json.dumps({"tempo": how, "duracao": words[-1][2], "momentos": bs}, ensure_ascii=False, indent=1))
