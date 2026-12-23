#!/usr/bin/env python3
"""AI Cinematic Reality Transformation: CLI. Nenhum comando gasta creditos nem envia arquivos."""
import argparse
import importlib.util
import os
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from acrt.common import MODELS, AcrtError, load, model, probe, run, save  # noqa: E402

CAPS = HERE.parent / "references" / "runway-capabilities.json"


def audit(a):
    mods = {"numpy": "numpy", "opencv": "cv2", "mediapipe": "mediapipe", "praat": "parselmouth", "blender (opcional)": "bpy"}
    rep = {"cpus": os.cpu_count(), "gpu_nvidia": bool(shutil.which("nvidia-smi")),
           "ffmpeg": bool(shutil.which("ffmpeg")), "ffprobe": bool(shutil.which("ffprobe")),
           "python": {k: importlib.util.find_spec(v) is not None for k, v in mods.items()}, "models": {}}
    for m in MODELS:
        try:
            rep["models"][m] = Path(model(m)).stat().st_size > 0
        except OSError as e:
            rep["models"][m] = f"falhou: {e}"
    try:                                                    # carregar de verdade: o pacote pode existir sem libEGL/libGLES no sistema
        from acrt import vision
        with vision.segmenter(), vision.face_landmarker(), vision.hand_landmarker():
            rep["visao_carrega"] = True
    except Exception as e:
        rep["visao_carrega"] = f"falhou: {e}"
    c = load(CAPS)
    rep["runway"] = {k: c[k] for k in ("checked_at", "video_available", "minimum_plan", "credits")}
    need = [k for k, v in rep["python"].items() if not v and "opcional" not in k] + [k for k in ("ffmpeg", "ffprobe") if not rep[k]] \
        + [k for k, v in rep["models"].items() if v is not True] \
        + ([] if rep["visao_carrega"] is True else ["visao (no Debian/Ubuntu: apt-get install libegl1 libgles2)"])
    rep["motor_local_pronto"], rep["faltando"] = not need, need
    return rep


def analyze(a):
    from acrt.analyze import analyze as f
    r = f(a.video)
    save(Path(a.job) / "analysis.json", r)
    return {k: v for k, v in r.items() if k != "samples"}


def plan(a):
    from acrt.plan import build
    job, bp = Path(a.job), Path(a.brief).resolve()
    brief, an = load(bp), load(job / "analysis.json")
    brief["source"] = an["source"]
    env = brief.get("transform", {}).get("environment") or {}
    if env.get("plate"):
        env["plate"] = str((bp.parent / os.path.expandvars(env["plate"])).resolve())
        if not Path(env["plate"]).is_file():
            raise AcrtError(f"cenario nao encontrado: {env['plate']}")
    p = build(brief, an, load(a.capabilities or CAPS))
    save(job / "plan.json", p)
    return {k: v for k, v in p.items() if k != "brief"}


def render(a):
    from acrt.engine import render as f
    job = Path(a.job)
    p = load(job / "plan.json")
    if p["generative_modules"] and not a.partial and not p["brief"].get("generated"):
        raise AcrtError("o plano exige geracao externa (" + ", ".join(p["generative_modules"]) + "). Execute as chamadas autorizadas e use 'ingest', "
                        "ou passe --partial para renderizar so a parte local (os modulos omitidos ficam registrados)")
    out = f(p["brief"], job)
    r = load(job / "render.json")
    r["skipped"] = [] if p["brief"].get("generated") else p["generative_modules"]
    save(job / "render.json", r)
    return {"final": str(out), "quadros": r["n"], "modulos_nao_executados": r["skipped"]}


def ingest(a):
    """Junta os trechos gerados fora, devolve a voz original e deixa o motor local finalizar (som, camera, cor)."""
    job = Path(a.job)
    p, an = load(job / "plan.json"), load(job / "analysis.json")
    parts = [c for c in p["calls"] if c["step"] == "video"]
    if len(a.clips) != len(parts):
        raise AcrtError(f"o plano tem {len(parts)} trecho(s), recebidos {len(a.clips)}")
    b = p["brief"]
    fps, (t0, t1), ins, fc = b["output"]["fps"], b["trim"], [], ""
    size = probe(a.clips[0])
    for i, (clip, c) in enumerate(zip(a.clips, parts)):
        want, got = c["range"][1] - c["range"][0], probe(clip)["duration"]
        if abs(want - got) / want > 0.08:
            raise AcrtError(f"{clip} tem {got}s, o trecho pedia {want}s: a boca sairia do sincronismo")
        ins += ["-i", clip]
        fc += f"[{i}:v]setpts=(PTS-STARTPTS)*{want / got:.6f},fps={fps},scale={size['width']}:{size['height']},setsar=1[v{i}];"
    fc += "".join(f"[v{i}]" for i in range(len(parts))) + f"concat=n={len(parts)}:v=1:a=0[v]"
    out = job / "generated.mkv"
    aud = [] if not an["audio"] else ["-ss", t0, "-t", t1 - t0, "-i", an["source"]]
    run(["ffmpeg", "-v", "error", "-y", *ins, *aud, "-filter_complex", fc, "-map", "[v]", *(["-map", f"{len(parts)}:a"] if aud else []),
         "-c:v", "ffv1", "-c:a", "pcm_s16le", out])
    done = set(p["generative_modules"])
    for k, m in (("person", "person"), ("wardrobe", "wardrobe"), ("objects", "objects"), ("vfx", "vfx"), ("environment", "environment")):
        if m in done:
            b["transform"].pop(k, None)
    if "environment" in done:
        b["transform"].pop("lighting", None)
    if "camera" in done:
        b["transform"].pop("camera", None)
    b.update(source=str(out), trim=[0, round(t1 - t0, 3)], generated=True)
    save(job / "plan.json", p)
    return {"origem_nova": str(out), "proximo": "render"}


def qc(a):
    from acrt.qc import evaluate
    return evaluate(Path(a.job))


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("audit").set_defaults(f=audit)
    s = sp.add_parser("analyze"); s.add_argument("video"); s.add_argument("job"); s.set_defaults(f=analyze)
    s = sp.add_parser("plan"); s.add_argument("brief"); s.add_argument("job"); s.add_argument("--capabilities"); s.set_defaults(f=plan)
    s = sp.add_parser("ingest"); s.add_argument("job"); s.add_argument("clips", nargs="+"); s.set_defaults(f=ingest)
    s = sp.add_parser("render"); s.add_argument("job"); s.add_argument("--partial", action="store_true"); s.set_defaults(f=render)
    s = sp.add_parser("qc"); s.add_argument("job"); s.set_defaults(f=qc)
    a = ap.parse_args()
    import json
    try:
        r = a.f(a)
    except (AcrtError, FileNotFoundError) as e:
        sys.exit(f"ERRO: {e}")
    print(json.dumps(r, ensure_ascii=False, indent=2))
    if a.cmd == "qc" and r["veredito"] != "APROVADO":
        sys.exit(2)


if __name__ == "__main__":
    main()
