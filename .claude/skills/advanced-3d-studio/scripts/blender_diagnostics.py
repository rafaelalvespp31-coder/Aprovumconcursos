"""Diagnóstico do ambiente 3D. Só lê; não instala nem altera nada.

  python3 blender_diagnostics.py [--json] [--project DIR]
Funciona com Python puro (3.8+), mesmo sem Blender. Saída 0 = pode renderizar; 2 = modo parcial (sem Blender).
"""
import argparse
import glob
import json
import os
import platform
import shutil
import subprocess
import sys
import tempfile

HOME = os.environ.get("A3D_HOME") or os.path.expanduser("~/.local/share/advanced-3d-studio")
PROBE = r'''
import json, bpy, addon_utils
addon_utils.enable("cycles")
import _cycles
o = bpy.app.build_options; gpus = {}
p = bpy.context.preferences.addons["cycles"].preferences
for b in ("OPTIX", "CUDA", "HIP", "METAL", "ONEAPI"):
    try:
        p.compute_device_type = b; p.refresh_devices()
        d = [x.name for x in p.devices if x.type == b]
        if d: gpus[b] = d
    except Exception: pass
print("@@" + json.dumps({"version": bpy.app.version_string, "cycles": True, "gpus": gpus,
  "embree": getattr(_cycles, "with_embree", None), "denoiser_oidn": getattr(_cycles, "with_openimagedenoise", None),
  "path_guiding": getattr(_cycles, "with_path_guiding", None), "osl": getattr(_cycles, "with_osl", None),
  "fluid_mantaflow": getattr(o, "fluid", None), "bullet": getattr(o, "bullet", None), "openvdb": getattr(o, "openvdb", None),
  "opensubdiv": getattr(o, "opensubdiv", None), "ffmpeg_interno": getattr(o, "codec_ffmpeg", None),
  "export": [x for x in ("gltf", "fbx") if hasattr(bpy.ops.export_scene, x)] + [x[:-7] for x in ("obj_export", "usd_export", "stl_export", "ply_export", "alembic_export") if hasattr(bpy.ops.wm, x)]}))
'''


def run(cmd, timeout=90):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout, errors="replace")
        return r.returncode, r.stdout + r.stderr
    except (OSError, subprocess.TimeoutExpired) as e:
        return -1, str(e)


def ram_gb():
    try:
        return round(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 2**30, 1)
    except (ValueError, OSError, AttributeError):
        pass
    if os.name == "nt":
        import ctypes

        class M(ctypes.Structure):
            _fields_ = [("l", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(f"f{i}", ctypes.c_ulonglong) for i in range(7)]
        m = M(); m.l = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m))
        return round(m.f0 / 2**30, 1)


def blenders():
    """(rótulo, comando que recebe um script) de cada Blender utilizável."""
    out, sysname = [], platform.system()
    c = [os.environ.get("BLENDER_BIN"), shutil.which("blender")]
    c += {"Windows": glob.glob(r"C:\Program Files\Blender Foundation\Blender*\blender.exe"),
          "Darwin": ["/Applications/Blender.app/Contents/MacOS/Blender"]}.get(sysname, glob.glob("/opt/blender*/blender") + glob.glob("/snap/bin/blender"))
    for p in dict.fromkeys(x for x in c if x and os.path.exists(x)):
        out.append(("aplicativo", p, [p, "-b", "--factory-startup", "--python"]))
    for p in dict.fromkeys(filter(None, [os.environ.get("A3D_PYTHON"), f"{HOME}/venv/bin/python", f"{HOME}\\venv\\Scripts\\python.exe"])):
        if os.path.exists(p):
            out.append(("módulo bpy", p, [p]))
    return out


def gpu_info():
    """[(nome, vram_gb ou None)] pelo sistema; None quando a VRAM não é informada (nunca estimada)."""
    if shutil.which("nvidia-smi"):
        code, t = run(["nvidia-smi", "--query-gpu=name,memory.total", "--format=csv,noheader,nounits"], 15)
        g = [l.rsplit(",", 1) for l in t.splitlines() if "," in l] if code == 0 else []
        if g: return [(n.strip(), round(float(m) / 1024, 1)) for n, m in g]
    if platform.system() == "Darwin":
        t = run(["system_profiler", "SPDisplaysDataType"], 30)[1]
        return [(l.split(":", 1)[1].strip(), None) for l in t.splitlines() if "Chipset Model" in l]
    if platform.system() == "Windows":
        t = run(["powershell", "-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController).Name"], 30)[1]
        return [(l.strip(), None) for l in t.splitlines() if l.strip()]
    if platform.system() == "Linux":
        out = []
        for d in sorted(glob.glob("/sys/class/drm/card[0-9]/device")):
            try: v = round(int(open(d + "/mem_info_vram_total").read()) / 2**30, 1)
            except (OSError, ValueError): v = None
            try: out.append((os.path.basename(os.path.realpath(d + "/driver")), v))
            except OSError: pass
        return out
    return []


PROFILES = {   # perfil de produção: o que o pipeline deve usar nesta máquina (a resolução do monitor não entra na conta)
    "BASIC": {"preview": "640x360", "still": "1280x720", "animacao": "854x480, 5 s", "samples_still": 64, "tri_max_M": 3, "textura_max": 2048, "web": "BASIC/STANDARD"},
    "STANDARD": {"preview": "960x540", "still": "1920x1080", "animacao": "960x540 a 1280x720, 5-10 s", "samples_still": 192, "tri_max_M": 12, "textura_max": 4096, "web": "até HIGH"},
    "HIGH": {"preview": "1280x720", "still": "3840x2160", "animacao": "1920x1080, 10-20 s", "samples_still": 384, "tri_max_M": 40, "textura_max": 8192, "web": "até MAXIMUM"},
    "MAXIMUM": {"preview": "1920x1080", "still": "3840x2160+", "animacao": "3840x2160", "samples_still": 768, "tri_max_M": 120, "textura_max": 8192, "web": "até MAXIMUM"}}


def capacity(R):
    """Perfil pelo recurso mais fraco, com o motivo. GPU sem VRAM informada conta como 6 GB."""
    ram, cpu, b = R["ram_gb"] or 8, R["cpu_threads"] or 4, R["blender"]; why = []
    if b and b["gpus"]:
        v = max([g["vram_gb"] or 0 for g in R["gpu"]] or [0]) or 6; i = 3 if v >= 16 else 2 if v >= 8 else 1; why.append(f"GPU no Cycles, ~{v} GB de VRAM")
    else:
        i = 1 if cpu >= 12 else 0; why.append(f"sem GPU no Cycles; {cpu} threads de CPU")
    cap = 0 if ram < 12 else 1 if ram < 24 else 2 if ram < 48 else 3
    if cap < i: i = cap; why.append(f"limitado por {ram} GB de RAM")
    return list(PROFILES)[i], "; ".join(why)


def install_help():
    py = "3.13"
    lines = ["Opção A — aplicativo completo (recomendado em computador pessoal): https://www.blender.org/download/lts/"]
    lines.append({"Windows": "  ou: winget install BlenderFoundation.Blender",
                  "Darwin": "  ou: brew install --cask blender"}.get(platform.system(), "  ou: sudo snap install blender --classic"))
    lines += [f"Opção B — módulo oficial `bpy` isolado, sem admin e sem tocar no sistema (exige Python {py} para a série 5.2):",
              f"  python{py} -m venv {HOME}/venv && {HOME}/venv/bin/pip install 'bpy==5.2.*' pillow scipy"]
    return lines


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--json", action="store_true"); ap.add_argument("--project", default="."); ap.add_argument("--profile", choices=list(PROFILES), help="força o perfil em vez do automático")
    a = ap.parse_args(); R = {}
    R["sistema"] = f"{platform.system()} {platform.release()} {platform.machine()}"
    R["python"] = {"versao": platform.python_version(), "caminho": sys.executable}
    R["cpu_threads"], R["ram_gb"] = os.cpu_count(), ram_gb()
    proj = os.path.abspath(a.project); probe_dir = proj if os.path.isdir(proj) else os.path.dirname(proj)
    R["disco_livre_gb"] = round(shutil.disk_usage(probe_dir).free / 2**30, 1)
    try:
        with tempfile.TemporaryFile(dir=probe_dir):
            R["projeto_gravavel"] = True
    except OSError:
        R["projeto_gravavel"] = False

    R["blender"] = None; R["blender_erros"] = []
    for label, path, cmd in blenders():
        with tempfile.NamedTemporaryFile("w", suffix=".py", delete=False) as fh:
            fh.write(PROBE)
        code, txt = run(cmd + [fh.name]); os.unlink(fh.name)
        hit = [l for l in txt.splitlines() if l.startswith("@@")]
        if hit:
            R["blender"] = {"tipo": label, "caminho": path, **json.loads(hit[0][2:])}; break
        R["blender_erros"].append({"caminho": path, "saida": txt.strip()[-400:]})

    ff = shutil.which("ffmpeg"); R["ffmpeg"] = None
    if ff:
        ver = run([ff, "-version"])[1].splitlines()[0]; enc = run([ff, "-hide_banner", "-encoders"])[1]
        R["ffmpeg"] = {"caminho": ff, "versao": ver, "encoders": [e for e in ("libx264", "libx265", "prores_ks", "libvpx-vp9", "libsvtav1") if e in enc], "ffprobe": bool(shutil.which("ffprobe"))}
    ae = glob.glob("/Applications/Adobe After Effects*") + glob.glob(r"C:\Program Files\Adobe\Adobe After Effects*")
    R["after_effects"] = ae or None
    R["composicao"] = "compositor do Blender" if R["blender"] else None

    b = R["blender"]; R["gpu"] = [{"nome": n, "vram_gb": v} for n, v in gpu_info()]; auto, why = capacity(R); nm = a.profile or auto
    R["capacidade"] = {"perfil": nm, "motivo": f"escolhido à mão (automático: {auto})" if a.profile else why, **PROFILES[nm]}
    wm = os.path.join(HOME, "web/node_modules"); R["engine_b"] = {"node": (run(["node", "--version"])[1].strip() if shutil.which("node") else None), "bibliotecas_web": os.path.exists(wm + "/three/package.json"), "webgl2_webgpu": "medidos no navegador do usuário, pelo próprio viewer (painel Dispositivo)"}
    if not b:
        prof = "parcial"
    elif b["gpus"]:
        prof = "gpu"
    else:
        prof = "cpu"
    ram = R["ram_gb"] or 8
    R["perfil"] = {"modo": prof, **({"preset_animacao": "animation_hd", "preset_still": "product_still / glass_still"} if prof == "gpu" else
                   {"preset_animacao": "animation_cpu", "preset_still": "lookdev -> glass_still num still por vez"} if prof == "cpu" else {}),
                   "limite_triangulos_sugerido": int(min(max(ram - 4, 1) * 1.5e6, 6e7))}
    if prof != "parcial":
        R["perfil"]["obrigatorio"] = "medir com render_scene.py --estimate antes de prometer prazo"
    lim = []
    if not b: lim.append("Sem Blender: só planejamento, scripts, specs e montagem de sequências já existentes.")
    elif prof == "cpu": lim.append("Sem GPU: animação em 1080p custa horas. Reduza resolução/duração ou peça uma máquina com GPU.")
    if b and prof == "cpu" and platform.system() == "Linux" and not os.environ.get("DISPLAY"): lim.append("Sem tela/GPU: EEVEE provavelmente não renderiza; use Cycles também nas prévias.")
    if not ff: lim.append("Sem FFmpeg: saída só em sequência de imagens (ou vídeo pelo FFmpeg interno do Blender).")
    if not ae: lim.append("After Effects ausente: entregar EXR/PNG para composição externa, nunca afirmar que há projeto AE.")
    if ram < 16: lim.append(f"{ram} GB de RAM: Subdivision com 'use_limit_surface' desligado e malhas abaixo do limite sugerido.")
    R["limitacoes"] = lim
    if not b: R["como_instalar"] = install_help()

    if a.json:
        print(json.dumps(R, ensure_ascii=False, indent=1))
    else:
        for k, v in R.items():
            if isinstance(v, dict):
                print(f"{k}:"); [print(f"   {x}: {y}") for x, y in v.items()]
            elif isinstance(v, list):
                print(f"{k}:" + (" nenhum" if not v else "")); [print(f"   - {x}") for x in v]
            else:
                print(f"{k}: {v}")
    sys.exit(0 if b else 2)


main()
