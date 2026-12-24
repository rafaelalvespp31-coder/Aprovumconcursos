#!/usr/bin/env python3
"""Mede o que este ambiente realmente tem. Uso: python detect_tools.py [--root PROJETO]
Imprime JSON: ferramentas encontradas, motores utilizáveis agora e o que instalaria o que falta.
MCPs de geração (vídeo, imagem) não são visíveis daqui: o Claude confere a própria lista de ferramentas."""
import argparse, glob, importlib.util, json, os, platform, shutil, subprocess

ap = argparse.ArgumentParser()
ap.add_argument("--root", default=".")
root = ap.parse_args().root


def ver(cmd):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=15)
        return (r.stdout or r.stderr).strip().splitlines()[0][:90] if r.returncode == 0 else None
    except Exception:
        return None


def app(*names, paths=()):
    for n in names:
        if shutil.which(n):
            return shutil.which(n)
    for p in paths:
        if glob.glob(p):
            return sorted(glob.glob(p))[-1]


has = lambda m: importlib.util.find_spec(m) is not None
pkg = {}
try:
    j = json.load(open(os.path.join(root, "package.json")))
    pkg = {**j.get("dependencies", {}), **j.get("devDependencies", {})}
except Exception:
    pass
node_browser = ver(["node", "-e", "require('playwright');console.log(1)"]) == "1"
tools = {
    "blender": app("blender", paths=["/Applications/Blender*.app/Contents/MacOS/Blender", "C:/Program Files/Blender Foundation/*/blender.exe"]),
    "bpy": has("bpy"), "pymunk": has("pymunk"), "numpy": has("numpy"), "pillow": has("PIL"),
    "ffmpeg": app("ffmpeg"), "node": app("node"), "playwright": node_browser,
    "three_no_projeto": pkg.get("three"), "r3f_no_projeto": pkg.get("@react-three/fiber"), "gsap_no_projeto": pkg.get("gsap"),
    "after_effects": app("aerender", paths=["/Applications/Adobe After Effects*/aerender", "C:/Program Files/Adobe/Adobe After Effects*/Support Files/aerender.exe"]),
    "cinema4d": app("c4dpy", "Commandline", paths=["/Applications/Maxon Cinema 4D*", "C:/Program Files/Maxon Cinema 4D*"]),
    "houdini": app("hython", "houdini", paths=["/opt/hfs*", "/Applications/Houdini/*"]),
    "unreal": app("UnrealEditor-Cmd", "UnrealEditor", paths=["/Users/Shared/Epic Games/UE_*", "C:/Program Files/Epic Games/UE_*"]),
    "gpu_nvidia": ver(["nvidia-smi", "--query-gpu=name", "--format=csv,noheader"]) if shutil.which("nvidia-smi") else None,
}
base = tools["numpy"] and tools["pillow"]
eng = {
    "morph2d.py (contorno 2D)": bool(base),
    "particles.py (partículas)": bool(base),
    "sequence2d.py (tipografia em cadeia)": bool(base),
    "kinetic2d.py (texto, cards, ícones e gráficos)": bool(base),
    "physics2d.py (colisão e chão 2D)": bool(base and tools["pymunk"]),
    "infinite_zoom.py (escala infinita)": bool(base),
    "morph3d.py (3D, volumes, tipografia espacial; Cycles)": bool(base and tools["bpy"]) or bool(tools["blender"]),
    "track_plane.py (texto em foto e vídeo)": bool(base and has("cv2")),
    "vídeo MP4": bool(tools["ffmpeg"]),
    "three.js determinístico (navegador)": bool(tools["playwright"]),
}
fix = []
if not base:
    fix.append("pip install numpy pillow")
if not (tools["bpy"] or tools["blender"]):
    fix.append("pip install bpy  (~1 GB em disco; em venv; exige a versão de Python que o wheel atual suporta)")
if not tools["pymunk"]:
    fix.append("pip install pymunk  (só para colisão entre letras e chão que racha em 2D)")
if not has("cv2"):
    fix.append("pip install opencv-python-headless  (só para track_plane.py)")
if not tools["ffmpeg"]:
    fix.append("instalar ffmpeg, ou entregar sequência PNG")
print(json.dumps({"sistema": f"{platform.system()} {platform.machine()}, Python {platform.python_version()}, {os.cpu_count()} CPUs",
                  "ferramentas": {k: v or False for k, v in tools.items()}, "motores_prontos": eng, "para_habilitar": fix}, ensure_ascii=False, indent=1))
