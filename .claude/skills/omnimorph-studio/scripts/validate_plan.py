#!/usr/bin/env python3
"""Reprova planos que descrevem a transformação sem projetá-la. Uso: python validate_plan.py plano.json
ERRO impede a execução; AVISO pede uma decisão consciente. Campos: templates/storyboard-template.md"""
import json, math, re, sys

p = json.load(open(sys.argv[1]))
err, warn = [], []
need = lambda ok, msg: ok or err.append(msg)
hint = lambda ok, msg: ok or warn.append(msg)
METHODS = {"contour", "strand", "volumetric", "liquid", "particles", "mechanical", "environment"}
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
        for k in ("path", "radius"):
            need(k in s, f"strand {s['id']}: falta {k}")
        if "radius" in s:
            us = [q[0] for q in s["radius"]]
            need(us == sorted(us) and us[0] == 0 and us[-1] == 1, f"strand {s['id']}: radius deve ir de u=0 a u=1 em ordem")
        ids.add(s["id"])
    need(any(s.get("source") for s in r.get("strands", [])), "nenhum strand nasce da origem: isso é aparição, não transformação")
    for mb in r.get("membranes", []):
        for q in mb["rails"]:
            need(q["strand"] in ids, f"membrana {mb['id']}: trilho '{q['strand']}' não existe")

for e in err:
    print("ERRO ", e)
for w in warn:
    print("AVISO", w)
print(f"{'REPROVADO' if err else 'APROVADO'}: {len(err)} erro(s), {len(warn)} aviso(s)")
sys.exit(bool(err))
