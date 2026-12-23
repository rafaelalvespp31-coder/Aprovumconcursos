"""Etapas 5-11: valida o pedido, escolhe a rota de cada modulo e estima custo. Nunca chama servico pago."""
import math
from datetime import date

from . import camera
from .common import AcrtError

MODES = {"complete", "hollywood", "reality-swap"}
VOICE_RIGHTS = {"own", "licensed", "authorized", "synthetic"}


def check_rights(brief):
    """Travas inegociaveis. Rodam antes de qualquer planejamento."""
    c, t = brief.get("consent") or {}, brief.get("transform") or {}
    faltam = [k for k in ("subjects_adult", "subjects_authorized", "public_figure", "deceptive_use") if k not in c]
    if faltam:
        raise AcrtError(f"consent incompleto, pergunte ao usuario: {', '.join(faltam)}")
    if not c["subjects_authorized"]:
        raise AcrtError("as pessoas do video nao autorizaram a transformacao")
    if c["deceptive_use"]:
        raise AcrtError("uso enganoso (passar por registro real de pessoa ou evento) nao e produzido")
    if not c["subjects_adult"] and (t.get("person") or t.get("wardrobe")):
        raise AcrtError("com menores de idade nao se altera corpo, rosto nem roupa")
    if c["public_figure"] and (t.get("person") or (t.get("audio") or {}).get("voice")):
        raise AcrtError("nao se altera nem se imita rosto, corpo ou voz de figura publica")
    if (t.get("audio") or {}).get("voice") and c.get("voice_rights") not in VOICE_RIGHTS:
        raise AcrtError(f"consent.voice_rights precisa ser um de {sorted(VOICE_RIGHTS)}")


def normalize(brief, analysis):
    if brief.get("mode") not in MODES:
        raise AcrtError(f"mode precisa ser um de {sorted(MODES)}")
    brief.setdefault("transform", {})
    brief.setdefault("trim", [0, analysis["duration"]])
    a, b = brief["trim"]
    if not 0 <= a < b <= analysis["duration"] + 0.05:
        raise AcrtError(f"trim {brief['trim']} fora do video (0 a {analysis['duration']}s)")
    o = brief.setdefault("output", {})
    vertical = analysis.get("height", 0) > analysis.get("width", 1)
    o.setdefault("width", 1080 if vertical else 1920)
    o.setdefault("height", 1920 if vertical else 1080)
    o.setdefault("fps", 24)
    if o["width"] % 2 or o["height"] % 2:
        raise AcrtError("largura e altura precisam ser pares")
    brief["source_silent"] = bool((analysis.get("audio_analysis") or {"silent": True})["silent"])
    if brief["mode"] == "reality-swap" and len(brief["transform"].get("camera") or []) > 1:
        raise AcrtError("reality-swap mantem a sequencia original: use um unico movimento de camera continuo")
    moves = brief["transform"].get("camera")
    camera.validate(moves, b - a)
    if not brief["transform"].get("environment") and any(m.get(k, {}).get("drop") for m in moves or [] for k in ("from", "to")):
        raise AcrtError("drop so funciona com cenario substituido")
    return brief


def chunks(a, b, scenes, limit):
    """Divide em trechos <= limit, preferindo cortes existentes."""
    out, t = [], a
    cuts = [s["end"] for s in scenes if a < s["end"] < b] + [b]
    while t < b - 1e-6:
        inside = [c for c in cuts if t < c <= t + limit]
        e = max(inside) if inside else min(t + limit, b)
        if 0 < b - e < 2:                                  # modelos exigem ao menos 2 s
            e = b - 2 if b - t > limit else b
        out.append([round(t, 3), round(e, 3)])
        t = e
    return out


def cost(rate, seconds):
    return math.ceil(max(rate.get("min", 0), (rate["per_second"] + rate.get("input_per_second", 0)) * seconds))


def build(brief, analysis, caps):
    check_rights(brief)
    brief = normalize(brief, analysis)
    t, (a, b) = brief["transform"], brief["trim"]
    routes, gen = [], []

    def route(module, engine, how):
        routes.append({"module": module, "engine": engine, "how": how})

    if t.get("person"):
        gen.append("person"); route("A pessoa", "runway", "troca de personagem com atuacao preservada")
    wd = t.get("wardrobe")
    if wd and wd["type"] == "recolor":
        route("B figurino", "local", "troca de cor preservando dobras e sombras")
    elif wd:
        gen.append("wardrobe"); route("B figurino", "runway", "troca de peca (novo corte e caimento)")
    env = t.get("environment")
    if env and env.get("plate") and not t.get("person"):
        route("C cenario", "local", "recorte + cenario 3D/imagem com paralaxe")
    elif env:
        gen.append("environment"); route("C cenario", "runway", "gerado junto com a pessoa, para luz e contato coerentes")
    if t.get("objects"):
        gen.append("objects"); route("D objetos", "runway", "substituicao com interacao de maos")
    if t.get("audio"):
        route("E voz e som", "local", "conversao vocal sem mudar duracao; sincronismo original mantido")
    hard = [m for m in t.get("camera") or [] if m["move"] in camera.GENERATIVE]
    if hard:
        gen.append("camera"); route("F camera", "runway", "nova perspectiva exige geometria que nao existe na gravacao: " + ", ".join(m["move"] for m in hard))
    elif t.get("camera"):
        route("F camera", "local", "camera 2.5D: " + ", ".join(m["move"] for m in t["camera"]))
    if t.get("lighting") or t.get("atmosphere") or t.get("grade"):
        route("G luz e atmosfera", "local", "reiluminacao, nevoa, particulas e cor")
    if t.get("vfx"):
        gen.append("vfx"); route("H efeitos", "runway", "; ".join(v["narrative_reason"] for v in t["vfx"]))

    calls = _calls(brief, analysis, caps, gen) if gen else []
    total = sum(c["credits"] for c in calls)
    blockers = []
    if gen and not caps["video_available"]:
        blockers.append(f"o plano atual do Runway nao libera video (exige {caps['minimum_plan']})")
    if total > caps["credits"]:
        blockers.append(f"faltam creditos: precisa de ~{total}, ha {caps['credits']}")
    return {"mode": brief["mode"], "request": brief.get("request"), "routes": routes, "generative_modules": gen,
            "calls": calls, "estimated_credits": total, "available_credits": caps["credits"], "blockers": blockers,
            "requires_user_authorization": bool(calls), "capabilities_checked_at": caps["checked_at"],
            "capabilities_stale": (date.today() - date.fromisoformat(caps["checked_at"])).days > 14, "brief": brief}


def _calls(brief, analysis, caps, gen):
    t, r = brief["transform"], caps["rates"]
    person = bool(t.get("person"))
    if person:
        tool, name = "swap_character", "seedance-2.5"
    elif "camera" in gen or "vfx" in gen:
        tool, name = "generate_video", "seedance-2.6"
    else:
        tool, name = "edit_video", "aleph-2"
    want = []
    if person:
        want.append(f"Replace the person with the character in image 1: {t['person']['description']}.")
    if "wardrobe" in gen:
        want.append(f"Change the outfit to {t['wardrobe']['description']}, with natural drape following the body.")
    if "environment" in gen:
        want.append(f"Replace the location with {t['environment']['description']}, relighting the subject to match.")
    want += [f"Replace {o['from']} with {o['to']}." for o in t.get("objects") or []]
    want += [f"Camera: {m['move']}." for m in t.get("camera") or [] if m["move"] in camera.GENERATIVE]
    want += [v["description"] + "." for v in t.get("vfx") or []]
    want.append("Keep the original performance, gestures, expression, mouth movement and timing.")
    out = []
    if person or "environment" in gen:
        out.append({"step": "referencia visual (aprovar antes do video)", "tool": "generate_image", "model": "nano-banana-3",
                    "prompt": " ".join(want[:-1]), "credits": r["nano-banana-3"]["per_image"]})
    for a, b in chunks(*brief["trim"], analysis["scenes"], 30):
        args = {"promptText": " ".join(want)}
        if tool == "generate_video":
            args |= {"model": name, "referenceVideoMode": "edit", "resolution": "720p"}
        if tool != "edit_video":
            args["generateAudio"] = False
        out.append({"step": "video", "tool": tool, "model": name, "range": [a, b], "arguments": args, "credits": cost(r[name], b - a)})
    return out
