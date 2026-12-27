"""MOTION DNA. Consolida as medições em uma assinatura técnica e nos documentos A a I, já com os números preenchidos.

  dna.py build TRABALHO     gera motion-dna.json e docs/*.md (não sobrescreve documento já editado; use --force)
  dna.py check TRABALHO     recusa a entrega enquanto houver [OBSERVAR] ou documento, render ou QA faltando
"""
from __future__ import annotations

import argparse
import hashlib
from collections import Counter
from pathlib import Path

import numpy as np

from common import Project, load_json, save_json, tc

OBS = "[OBSERVAR]"
DOCS = ["A-reference-breakdown", "B-scene-timeline", "C-typography-map", "D-motion-map", "E-camera-map", "F-transition-map", "G-sound-map", "H-asset-manifest", "I-reconstruction-plan"]


def med(v):
    return float(np.median(v)) if len(v) else None


def tracks(P):
    return [load_json(p) for p in sorted((P.analysis / "tracks").glob("*.json"))]


def curves(tr):
    return [(t, ch, e) for t in tr for ch, L in t["phases"].items() for e in L if e["kind"] == "curva"]


def entrance(t):
    s = [e["start_time"] for L in t["phases"].values() for e in L if e["kind"] == "curva" and not e.get("truncated")]
    return min(s) if s else None


def build_dna(P):
    fr, cam, au = P.load("frames.json"), P.load("camera.json"), P.load("audio.json")
    if not fr or not cam or not au:
        raise SystemExit("Faltam análises: rode frames.py analyze, camera.py e audio.py antes")
    tr, pal = tracks(P), P.load("palette.json")
    cv = curves(tr)
    # Curva de confiança baixa é ruído na assinatura; continua visível no Motion Map.
    cv = [c for c in cv if c[2]["confidence"] != "baixa"]
    fam = Counter(e["ease"].split("(")[0] for _, _, e in cv)
    st = sorted(x for x in (entrance(t) for t in tr) if x is not None)
    gaps = [b - a for a, b in zip(st, st[1:]) if 0 < b - a < 0.4]
    fonts = [load_json(p) for p in sorted((P.analysis / "fonts").glob("*.json"))]
    seg = fr["segments"]
    dna = {
        "version": 1, "source_sha256": P.meta["sha256"],
        "format": {k: P.meta[k] for k in ("width", "height", "aspect", "fps", "frames", "duration")},
        "rhythm": {"scenes": len(fr["scenes"]), "cuts_per_minute": 60 * len(fr["cuts"]) / P.meta["duration"], "median_scene_s": med([s["duration"] for s in fr["scenes"]]),
                   "moving_share": fr["moving_share"], "median_move_s": med([s["duration"] for s in seg]), "micro_events": len(fr["micro_events"]), "median_hold_s": med([h["duration"] for h in fr["holds"]]),
                   "effective_fps": fr["effective_fps"], "cadence": fr["cadence"], "median_peak_position": med([s["peak_position"] for s in seg if s["frames"] > 4])},
        "easing": {"families": dict(fam.most_common()), "median_duration_s": med([e["duration"] for _, _, e in cv]), "median_overshoot": med([e["overshoot"] for _, _, e in cv]),
                   "overshoot_share": float(np.mean([e["overshoot"] > 0.015 for _, _, e in cv])) if cv else None, "measured_curves": len(cv)},
        "stagger_s": {"median": med(gaps), "values": gaps},
        "camera": {"share": cam["share"], "moves": [{k: s[k] for k in ("from", "to", "name", "dx", "dy", "scale", "rotation", "parallax", "target")} | {"easing": {c: e.get("ease") for c, e in s["easing"].items() if e}} for s in cam["segments"]]},
        "transitions": [{k: t.get(k) for k in ("from", "to", "duration", "type", "hypothesis")} for t in fr["transitions"]],
        "typography": [{"name": f["name"], "text": f["text"], "verdict": f["verdict"], **{k: f["candidates"][0][k] for k in ("font", "score", "size_px", "tracking_em")}} for f in fonts],
        "palette": pal, "sound": {"present": au["present"]} if not au["present"] or au.get("silent") else
        {"present": True, "bpm": (au["tempo"] or {}).get("bpm"), "bpm_confidence": (au["tempo"] or {}).get("confidence"), "lufs": au["loudness"]["integrated_lufs"],
         "events": dict(Counter(e["label"] for e in au["events"])), "sync_share": au["sync_share"]},
        "elements": [{"name": t["name"], "kind": t["kind"], "mode": t["mode"], "phases": {ch: [{k: e.get(k) for k in ("ease", "css", "start_time", "duration", "from", "to", "confidence", "alternatives", "kind")} for e in L] for ch, L in t["phases"].items()}} for t in tr],
    }
    save_json(P.root / "motion-dna.json", dna)
    return dna, fr, cam, au, tr, fonts


def table(head, rows):
    return ["| " + " | ".join(head) + " |", "|" + "---|" * len(head), *("| " + " | ".join(str(c).replace("|", "/") for c in r) + " |" for r in rows)] if rows else ["Nada medido.", ""]


def render_docs(P, dna, fr, cam, au, tr, fonts):
    s3 = lambda v: "-" if v is None else f"{v:.3f}s"
    m, rh, ez = P.meta, dna["rhythm"], dna["easing"]
    D = {}
    D[DOCS[0]] = ["# A. Reference Breakdown", "", f"- Origem: `{Path(m['source']).name}` ({m['kind']}, {m['codec']})", f"- Formato: {m['width']}x{m['height']} ({m['aspect']}), {m['fps']:.3f} qps, {m['frames']} quadros, {m['duration']:.3f}s",
                  f"- Cadência real: {rh['effective_fps']:.2f} qps (imagem nova a cada {rh['cadence']} quadro(s))", f"- Cenas: {rh['scenes']} · cortes por minuto: {rh['cuts_per_minute']:.1f} · em movimento {rh['moving_share']:.0%} do tempo",
                  f"- Curvas medidas: {ez['measured_curves']} · famílias: {', '.join(f'{k} ({v})' for k, v in ez['families'].items()) or 'nenhuma'}", *(f"- Aviso da ingestão: {w}" for w in m["warnings"]), "",
                  "## Como esta peça funciona", "", f"{OBS} Em um parágrafo: a lógica que gera o movimento, não a lista do que aparece.", "", "## Composição, luz e materiais", "", f"{OBS} Camadas, profundidade, hierarquia, direção da luz, sombras, texturas, desfoques.", "", "## 2D ou 3D", "", f"{OBS} Para cada elemento de aparência 3D, a evidência que decide entre geometria real e truque 2D."]
    D[DOCS[1]] = ["# B. Scene Timeline", "", *table(["Cena", "Quadros", "Início", "Fim", "Duração", "O que acontece"], [[s["id"], f"{s['from']}-{s['to']}", tc(s["from"], P.fps), tc(s["to"] + 1, P.fps), s3(s["duration"]), OBS] for s in fr["scenes"]]), "",
                  "## Movimentos dentro das cenas", "", *table(["#", "Cena", "Quadros", "Início", "Duração", "Pico", "Região (px)", "Elemento"], [[s["id"], s["scene"], f"{s['from']}-{s['to']}", s3(s["start"]), s3(s["duration"]), f"q{s['peak_frame']}", s["region"], OBS] for s in fr["segments"]]), "",
                  "## Microeventos (até 4 quadros)", "", *table(["Quadros", "Motivo", "O que é"], [[f"{x['from']}-{x['to']}", x["why"], OBS] for x in fr["micro_events"]])]
    D[DOCS[2]] = ["# C. Typography Map", "", *table(["Texto", "Fonte", "Semelhança", "Tamanho", "Tracking", "Veredito", "Entrada, permanência e saída"], [[f["text"], f["candidates"][0]["font"], f"{f['candidates'][0]['score']:.3f}", f"{f['candidates'][0]['size_px']:.1f}px", f"{f['candidates'][0]['tracking_em']:+.3f}em", f["verdict"], OBS] for f in fonts]), "",
                  "## Textos sem medição", "", f"{OBS} Liste cada texto não medido (perspectiva, deformação, manuscrito) e como foi identificado. Escreva \"nenhum\" se não houver."]
    D[DOCS[3]] = ["# D. Motion Map", "", "Tempo em segundos da referência. A curva é a que melhor explica os quadros medidos.", ""]
    for t in tr:
        D[DOCS[3]] += [f"## {t['name']} ({t['kind']}, modo {t['mode']})", "", *table(["Canal", "De", "Para", "Início", "Duração", "Curva", "CSS", "RMSE", "Confiança"],
                       [[ch, f"{e['from']:.2f}", f"{e['to']:.2f}", s3(e.get("start_time")), s3(e.get("duration")), e.get("ease", e["kind"]) + (f" (ou {', '.join(e['alternatives'])})" if e.get("alternatives") else ""), e.get("css") or "não cabe em CSS", f"{e['rmse']:.3f}" if "rmse" in e else "-", e.get("confidence", "-")] for ch, L in t["phases"].items() for e in L]), ""]
    D[DOCS[3]] += ["## Transformações entre elementos", "", f"{OBS} Forma inicial, intermediária e final, trajetória, deformação e sobreposição de cada uma. Escreva \"nenhuma\" se não houver.", "", "## Movimentos não rastreados", "", f"{OBS} Todo movimento da Scene Timeline sem faixa acima, com o motivo."]
    D[DOCS[4]] = ["# E. Camera Map", "", "Origem do movimento: " + " · ".join(f"{k} {v:.0%}" for k, v in cam["share"].items()), "",
                  *table(["Quadros", "Movimento", "dx", "dy", "Escala", "Rotação", "Paralaxe", "Curva"], [[f"{s['from']}-{s['to']}", s["name"], f"{s['dx']:+.1f}", f"{s['dy']:+.1f}", f"{s['scale']:.3f}", f"{s['rotation']:+.2f}°", "sim" if s["parallax"] else "não", "; ".join(f"{c}: {e.get('ease', e['kind'])}" for c, e in s["easing"].items() if e)] for s in cam["segments"]]), "",
                  "## Leitura", "", f"{OBS} Confirme ou corrija os rótulos (pan x truck, zoom x dolly), profundidade de campo e foco. Trechos indeterminados: diga o que a inspeção visual mostrou."]
    D[DOCS[5]] = ["# F. Transition Map", ""]
    for t in dna["transitions"]:
        D[DOCS[5]] += [f"## q{t['from']}-{t['to']} · {tc(t['from'], P.fps)} · {t['duration']:.3f}s", "", f"- Hipótese medida: {t['type']}, {t['hypothesis']}", f"- Mecanismo observado: {OBS}", f"- Como será refeita: {OBS}", ""]
    if not dna["transitions"]:
        D[DOCS[5]] += ["Nenhuma transição detectada."]
    ev = au.get("events", [])
    if not au["present"] or au.get("silent"):
        D[DOCS[6]] = ["# G. Sound Map", "", "A referência não tem som audível. Qualquer trilha seria acréscimo e depende de pedido do usuário."]
    else:
        T, L = au["tempo"], au["loudness"]
        D[DOCS[6]] = ["# G. Sound Map", "", f"- Volume: {L['integrated_lufs']} LUFS, pico {L['true_peak_db']} dBFS, faixa dinâmica {L['range_lu']} LU", f"- Pulso: {T['bpm']:.1f} BPM, confiança {T['confidence']} (meio e dobro são leituras possíveis; compasso não medido)" if T else "- Pulso: sem regularidade mensurável",
                      f"- Eventos sincronizados com a imagem: {au['sync_share']:.0%}" if au["sync_share"] is not None else "- Sincronia não calculada", "", "Os rótulos vêm do espectro, não de escuta.", "",
                      *table(["Tempo", "Candidato", "Nível", "Imagem mais próxima", "Diferença", "Reconstrução"], [[tc(e["time"] * P.fps, P.fps), e["label"], f"{e['level_db']:.1f} dB", e.get("nearest_visual", {}).get("what", "-"), f"{e['nearest_visual']['offset_frames']:+.1f} q" if "nearest_visual" in e else "-", OBS] for e in ev]), "",
                      "## Música", "", f"{OBS} Identidade, variações, clímax e encerramento, com a origem e a licença do que será usado."]
    files = sorted(p for p in (P.root / "assets").rglob("*") if p.is_file()) if (P.root / "assets").exists() else []
    D[DOCS[7]] = ["# H. Asset Manifest", "", *table(["Arquivo", "Origem (extraído, vetorizado, recriado, fornecido)", "Direitos ou licença"], [[f"`{p.relative_to(P.root)}`", OBS, OBS] for p in files]), "", "## Falta obter", "", f"{OBS} O que só o usuário pode fornecer, e o substituto usado enquanto isso. Escreva \"nada\" se estiver completo."]
    D[DOCS[8]] = ["# I. Reconstruction Plan", "", f"- Ferramenta escolhida e motivo: {OBS}", f"- Saída: {m['width']}x{m['height']}, {m['fps_fraction']} qps, {m['frames']} quadros", "", "## Ordem de construção", "", f"{OBS} Camadas do fundo para a frente, depois câmera, transições, efeitos e som.", "", "## Limitações previstas", "", f"{OBS} O que não será idêntico, por quê, e a melhor alternativa. Escreva \"nenhuma\" se não houver."]
    return D


def build(P, force):
    parts = build_dna(P)
    d, reg = P.root / "docs", P.analysis / "docs.json"
    d.mkdir(exist_ok=True)
    old = load_json(reg) if reg.exists() else {}
    h = lambda s: hashlib.sha256(s.encode()).hexdigest()
    for name, lines in render_docs(P, *parts).items():
        p, txt = d / f"{name}.md", "\n".join(lines).rstrip() + "\n"
        if p.exists() and not force and h(p.read_text("utf-8")) != old.get(name):
            print(f"mantido (editado): {p.name}")
            continue
        p.write_text(txt, "utf-8")
        old[name] = h(txt)
        print(f"gerado: {p.name} · {txt.count(OBS)} ponto(s) a observar")
    save_json(reg, old)
    r, e = parts[0]["rhythm"], parts[0]["easing"]
    print(f"\nMotion DNA: {P.root / 'motion-dna.json'}")
    print(f"  ritmo {r['cuts_per_minute']:.1f} cortes/min · {r['moving_share']:.0%} em movimento · curvas {e['families'] or 'não medidas'} · excesso em {e['overshoot_share'] or 0:.0%} · stagger {parts[0]['stagger_s']['median']}")


def check(P):
    bad = []
    for name in DOCS:
        p = P.root / "docs" / f"{name}.md"
        if not p.exists():
            bad.append(f"falta docs/{name}.md")
        elif (k := p.read_text("utf-8").count(OBS)):
            bad.append(f"docs/{name}.md tem {k} {OBS} sem resposta")
    fr = P.load("frames.json")
    tr = tracks(P)
    seen = lambda s: any(t["from"] <= s["to"] and t["to"] >= s["from"] for t in tr)
    if fr and (k := [s["id"] for s in fr["segments"] if not seen(s)]):
        dm = P.root / "docs" / f"{DOCS[3]}.md"
        txt = dm.read_text("utf-8").split("## Movimentos não rastreados")[-1] if dm.exists() else ""
        miss = [i for i in k if f"#{i}" not in txt]
        if miss:
            bad.append("movimentos sem rastreamento nem justificativa no Motion Map: " + ", ".join(f"#{i}" for i in miss))
    q = P.root / "qa" / "fidelity.json"
    if not q.exists():
        bad.append("falta qa/fidelity.json: rode compare.py")
    else:
        Q = load_json(q)
        bad += [f"{k}: {v:.1f}, meta {Q['targets'][k]}" for k, v in Q["scores"].items() if v < Q["targets"][k]]
        if Q["not_measured"]:
            print("Não medido (declare na entrega): " + ", ".join(Q["not_measured"]))
    if bad:
        print("AINDA NÃO ENTREGAR COMO CONCLUÍDO:\n- " + "\n- ".join(bad))
        raise SystemExit(1)
    print("Documentos completos e metas medidas atingidas.")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["build", "check"])
    ap.add_argument("project")
    ap.add_argument("--force", action="store_true")
    a = ap.parse_args()
    P = Project(a.project)
    build(P, a.force) if a.cmd == "build" else check(P)


if __name__ == "__main__":
    main()
