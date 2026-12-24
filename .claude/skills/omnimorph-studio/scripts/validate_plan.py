#!/usr/bin/env python3
"""Reprova planos que descrevem a transformação sem projetá-la. Uso: python validate_plan.py plano.json
ERRO impede a execução; AVISO pede uma decisão consciente. Campos: templates/storyboard.md"""
import json, math, re, sys

p = json.load(open(sys.argv[1]))
err, warn = [], []
need = lambda ok, msg: ok or err.append(msg)
hint = lambda ok, msg: ok or warn.append(msg)
METHODS = {"contour", "sequence2d", "strand", "volumetric", "liquid", "spatial", "blocks", "particles", "mechanical", "environment", "infinite-zoom", "material", "geometric", "hybrid"}
VAGUE = re.compile(r"\b(magicamente|se transforma|vira|morph(a|s|ing)?|dissolve|aos poucos|gradualmente|epic[oa]|incr[ií]vel)\b", re.I)

m = p.get("meta", {})
for k in ("origin", "destination", "style", "fps", "duration", "resolution"):
    need(m.get(k), f"meta.{k} ausente")
need(p.get("concept"), "concept ausente: a ideia que faz ESTA origem virar ESTE destino")
me = p.get("method", {})
need(me.get("primary") in METHODS, f"method.primary deve ser um de {sorted(METHODS)}")
need(me.get("why"), "method.why ausente")
hint(me.get("rejected"), "nenhum método rejeitado: houve mesmo uma escolha?")
need(p.get("identity", {}).get("preserve"), "identity.preserve vazio: o que não pode mudar?")

c = p.get("correspondences", [])
need(len(c) >= 3, f"{len(c)} correspondências; mínimo 3 (parte da origem -> parte do destino)")
for i, x in enumerate(c):
    need(x.get("from") and x.get("to") and x.get("why"), f"correspondência {i}: faltam from/to/why")
need(len({x.get("from") for x in c}) == len(c), "duas correspondências usam a mesma parte de origem")

ph = p.get("phases", [])
need(len(ph) >= 4, f"{len(ph)} fases; mínimo 4 (repouso, antecipação, transformação, assentamento)")
for f in ph:
    n = f.get("name", "?")
    need(all(k in f for k in ("start", "end", "what", "driver")), f"fase {n}: faltam start/end/what/driver")
    if "start" in f and "end" in f:
        need(0 <= f["start"] < f["end"] <= 1, f"fase {n}: tempo inválido (use 0..1)")
    if VAGUE.search(f.get("what", "")) and len(f.get("what", "")) < 60:
        err.append(f"fase {n}: '{f['what']}' não diz COMO a geometria muda")
if ph and not err:
    ph = sorted(ph, key=lambda f: f["start"])
    end = 0
    for f in ph:
        need(f["start"] <= end + 1e-6, f"buraco no tempo antes de {f['name']} ({end:.2f} a {f['start']:.2f})")
        end = max(end, f["end"])
    need(end >= 0.999, "a última fase não chega a 1.0")
    hint(ph[0]["end"] * m["duration"] >= 0.6, "origem fica menos de 0,6 s em repouso: pode não ser lida")
    hint(any(b["start"] < a["end"] for a, b in zip(ph, ph[1:])), "fases sem sobreposição: o movimento vai parecer em etapas")

cam = p.get("camera", [])
need(cam, "camera ausente")
for k in cam:
    need(all(q in k for q in ("t", "pos", "target", "lens", "why")), f"câmera t={k.get('t')}: faltam pos/target/lens/why")
ts = [k.get("t", 0) for k in cam]
need(ts == sorted(set(ts)), "câmera fora de ordem ou com t repetido")
if not err:
    for a, b in zip(cam, cam[1:]):
        dt = (b["t"] - a["t"]) * m["duration"]
        va, vb = ([q["pos"][i] - q["target"][i] for i in range(3)] for q in (a, b))
        cosang = sum(x * y for x, y in zip(va, vb)) / (math.hypot(*va) * math.hypot(*vb))
        w = math.degrees(math.acos(max(-1, min(1, cosang)))) / dt
        hint(w < 60, f"câmera gira {w:.0f}°/s entre t={a['t']} e {b['t']}: só com whip pan intencional")
hint(p.get("look", {}).get("lights"), "look.lights ausente")

r = p.get("rig")
if r:
    ids = set()
    for s in r.get("strands", []):
        a = s.get("attach")
        need(s.get("source") or a, f"strand {s.get('id')}: precisa de source (traço da origem) ou attach (brota de)")
        if a:
            need(a["to"] in ids, f"strand {s['id']}: pai '{a['to']}' precisa vir antes")
        need(s.get("material") in r["materials"], f"strand {s['id']}: material desconhecido")
        w = s.get("window", [0.2, 0.7])
        need(0 <= w[0] < w[1] <= 1, f"strand {s['id']}: janela inválida")
        for k in () if s.get("target") else ("path", "radius"):
            need(k in s, f"strand {s['id']}: falta {k}")
        if "radius" in s:
            us = [q[0] for q in s["radius"]]
            need(us == sorted(us) and us[0] == 0 and us[-1] == 1, f"strand {s['id']}: radius deve ir de u=0 a u=1 em ordem")
        ids.add(s["id"])
    used = {}
    for s in r.get("strands", []):
        for side in ("source", "target"):
            q = s.get(side) or {}
            if "shape" in q or "word" in q:
                used.setdefault((side, q.get("shape") or "glyph:" + q["word"][q.get("letter", 0)], q.get("font") or r.get("font") or p.get("font"), q.get("x", 0)), set()).add(q.get("stroke", 0))
    for (side, shape, font, _), got in used.items():  # traço esquecido muda a letra: F sem a barra vira outra coisa
        try:
            import os
            sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
            import omnilib as ol
            n = len(ol.strands(ol.load_shape(shape, font)))
        except Exception as e:
            hint(False, f"{side} {shape}: não deu para contar os traços ({e})")
            continue
        need(max(got) < n, f"{side} {shape}: traço {max(got)} não existe (a forma tem {n})")
        hint(len(got) == n, f"{side} {shape}: usa {len(got)} de {n} traços; faltam {sorted(set(range(n)) - got)}. A letra vai sair incompleta")
    need(any(s.get("source") for s in r.get("strands", [])), "nenhum strand nasce da origem: isso é aparição, não transformação")
    for mb in r.get("membranes", []):
        for q in mb["rails"]:
            need(q["strand"] in ids, f"membrana {mb['id']}: trilho '{q['strand']}' não existe")

mats = set(p.get("materials") or (r or {}).get("materials") or {})
for kind in ("volumes", "grains", "surfaces", "blocks", "letters"):
    seen = set()
    for d in p.get(kind, []):
        i = f"{kind} {d.get('id')}"
        need(d.get("id") and d["id"] not in seen, f"{i}: id ausente ou repetido")
        seen.add(d.get("id"))
        used_m = [d.get("material"), d.get("material_from")] + [t.get("material") for t in d.get("texts", [])] + [t.get("debris", {}).get("material") for t in d.get("texts", []) if isinstance(t.get("debris"), dict)]
        used_m += [q.get(z, {}).get("material") for q in d.get("stages", []) for z in ("inside", "outside")] + [q.get("material") for q in d.get("stages", [])]
        for m_ in used_m:
            need(m_ in (None, "match") or m_ in mats, f"{i}: material '{m_}' não existe em materials")
        if "stages" in d:
            need(len(d.get("moves", [])) == len(d["stages"]) - 1, f"{i}: {len(d['stages'])} estágios pedem {len(d['stages']) - 1} moves")
        for w in [q.get("window") for q in d.get("moves", []) + d.get("texts", []) + [d]]:
            need(w is None or w[0] < w[1], f"{i}: janela invertida {w}")
        for t in d.get("texts", []):
            need(t.get("text") or t.get("shape"), f"{i}: texto sem text nem shape")
            need(t.get("mode", "engraved") in ("engraved", "embossed", "extruded", "inlaid", "painted"), f"{i}: mode '{t.get('mode')}' não existe")
            need(not (d.get("mesh") and t.get("mode", "engraved") in ("engraved", "inlaid")), f"{i}: malha importada não aceita {t.get('mode', 'engraved')}")
            need(not d.get("mesh") or not any(t.get(k_) for k_ in ("cracks", "heave", "dust", "ripple")), f"{i}: cracks, heave, dust e ripple agem na superfície em volta, que numa malha importada não é nossa")
            need(not t.get("debris") or t.get("window"), f"{i}: debris precisa de window")

import os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import motion as mo
for m_, d in {**(p.get("materials") or {}), **((r or {}).get("materials") or {})}.items():
    need(d.get("feel") in (None, *mo.FEEL), f"material {m_}: feel '{d.get('feel')}' não existe; use {' '.join(mo.FEEL)}")
for kind, d in mo.pieces(p):
    for m_ in mo.moves(d):
        try:
            mo.curve(0.5, m_)
        except (ValueError, TypeError) as e:
            need(False, f"{kind} {d.get('id')}: {e}")
if mo.pieces(p) and not any(d.get("feel") for d in [*(p.get("materials") or {}).values(), *((r or {}).get("materials") or {}).values(), *(q for _, q in mo.pieces(p))]):
    hint(False, "nenhum material declara `feel`: tudo vai se mover igual (references/natural-motion.md)")

for e in err:
    print("ERRO ", e)
for w in warn:
    print("AVISO", w)
print(f"{'REPROVADO' if err else 'APROVADO'}: {len(err)} erro(s), {len(warn)} aviso(s)")
sys.exit(bool(err))
