"""FASE 01 — Ingestão. Normaliza vídeo, GIF, gravação de tela ou sequência de imagens.

Gera um master RGB sem perdas, todo intra e com taxa constante, para que "quadro N" signifique
a mesma coisa em todos os módulos. Também extrai o áudio alinhado ao primeiro quadro.

  ingest.py referencia.mp4 --out trabalho/
  ingest.py pasta_de_quadros/ --fps 30 --out trabalho/
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
from fractions import Fraction
from pathlib import Path

import numpy as np

from common import run, save_json

IMG = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}
COMMON_FPS = [Fraction(24000, 1001), 24, 25, Fraction(30000, 1001), 30, 48, 50, Fraction(60000, 1001), 60, 120]


def snap(f):
    best = min(COMMON_FPS, key=lambda c: abs(float(c) - f))
    return Fraction(best) if abs(float(best) - f) / f < 0.004 else Fraction(f).limit_denominator(1001)


def probe(path):
    return json.loads(run(["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(path)]).stdout)


def deltas(path):
    out = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "packet=pts_time", "-of", "csv=p=0", str(path)]).stdout.decode()
    pts = sorted(float(x) for x in re.findall(r"-?\d+\.\d+", out))
    return np.diff(pts) if len(pts) > 1 else np.array([])


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("input", type=Path)
    ap.add_argument("--out", type=Path, required=True, help="pasta de trabalho")
    ap.add_argument("--fps", type=str, help="obrigatório para sequência de imagens; força a taxa nos demais")
    ap.add_argument("--bg", default="white", help="fundo sob transparência (GIF/PNG com alfa)")
    ap.add_argument("--audio", type=Path, help="áudio separado, se a referência não o contém")
    ap.add_argument("--start", type=float, help="início do trecho, em segundos")
    ap.add_argument("--duration", type=float, help="duração do trecho, em segundos")
    a = ap.parse_args()
    if not a.input.exists():
        raise SystemExit(f"Não existe: {a.input}")

    ref, ana = a.out / "reference", a.out / "analysis"
    ref.mkdir(parents=True, exist_ok=True)
    ana.mkdir(parents=True, exist_ok=True)
    warn, trim = [], []
    if a.start is not None:
        trim += ["-ss", str(a.start)]
    if a.duration is not None:
        trim += ["-t", str(a.duration)]

    if a.input.is_dir():
        files = sorted((p for p in a.input.iterdir() if p.suffix.lower() in IMG),
                       key=lambda p: [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", p.name)])
        if not files:
            raise SystemExit("A pasta não contém imagens")
        if not a.fps:
            raise SystemExit("Sequência de imagens não informa taxa. Pergunte ao usuário ou passe --fps e registre como suposição.")
        fps, kind, vfr, src_fps = Fraction(a.fps).limit_denominator(1001), "sequência de imagens", False, None
        lst = ref / "sequence.txt"
        esc = [str(p.resolve()).replace("'", "'\\''") for p in files]
        lst.write_text("".join(f"file '{p}'\nduration {float(1 / fps):.9f}\n" for p in esc), "utf-8")
        src = ["-f", "concat", "-safe", "0", "-i", str(lst)]
        info = probe(files[0])
        digest = hashlib.sha256(b"".join(hashlib.sha256(p.read_bytes()).digest() for p in files)).hexdigest()
        warn.append(f"Taxa de {float(fps):g} qps informada por parâmetro: a sequência não a registra.")
    else:
        info = probe(a.input)
        src = ["-i", str(a.input)]
        kind = "GIF" if a.input.suffix.lower() == ".gif" else "vídeo"
        d = deltas(a.input)
        d = d[d > 1e-6]
        med = float(np.median(d)) if len(d) else 1 / 30
        vfr = bool(len(d) and (np.abs(d - med) > 0.25 * med).mean() > 0.01)
        src_fps = float(1 / d.mean()) if len(d) else None
        if a.fps:
            fps = Fraction(a.fps).limit_denominator(1001)
        elif vfr:
            fps = snap(min(60.0, 1 / float(np.percentile(d, 5))))
            warn.append(f"Taxa variável (média {src_fps:.2f} qps). Normalizado para {float(fps):.3f} qps; quadros repetidos podem ser artefato da captura.")
        else:
            fps = snap(src_fps or 30)
        digest = hashlib.sha256(a.input.read_bytes()).hexdigest()

    vs = next((s for s in info["streams"] if s["codec_type"] == "video"), None)
    if not vs:
        raise SystemExit("O arquivo não tem faixa de vídeo")
    aus = next((s for s in info["streams"] if s["codec_type"] == "audio"), None)

    pix = vs.get("pix_fmt", "")
    has_alpha = bool(re.search(r"rgba|bgra|argb|abgr|yuva|gbrap|ya8|ya16|pal8", pix))
    is_rgb = bool(re.search(r"rgb|bgr|gbr|pal8|gray|mono|ya", pix))
    transfer = vs.get("color_transfer", "")
    if transfer in ("smpte2084", "arib-std-b67"):
        warn.append(f"Fonte HDR ({transfer}): convertida sem mapeamento de tons. Cores medidas são aproximadas.")
    matrix = vs.get("color_space")
    if not is_rgb and matrix in (None, "unknown", "reserved"):
        matrix = "bt709" if int(vs["height"]) >= 720 else "smpte170m"
        warn.append(f"Matriz de cor não declarada; assumida {matrix} pela altura do quadro.")
    in_mat = {"bt470bg": "bt601", "smpte170m": "bt601", "bt2020nc": "bt2020"}.get(matrix, matrix)

    vf = ["scale=w='trunc(iw*if(sar,sar,1)/2+0.5)*2':h='trunc(ih/2+0.5)*2'" + ("" if is_rgb else f":in_color_matrix={in_mat}") + ":flags=accurate_rnd+full_chroma_int+bicubic",
          "setsar=1"]
    cfr = not vfr and not a.fps and not a.input.is_dir()
    # Em taxa constante, renumera sem descartar nem duplicar: cada quadro decodificado é um quadro do master.
    vf.append(f"setpts=N/({fps})/TB" if cfr or a.input.is_dir() else f"fps={fps}")
    chain = ",".join(vf)
    if has_alpha:
        fc = f"[0:v]{chain},format=rgba,split[a][b];[a]drawbox=c={a.bg}:t=fill:replace=1,format=rgb24[bg];[bg][b]overlay=format=rgb:shortest=1,format=rgb24[v]"
        warn.append(f"Fonte com transparência possível, composta sobre {a.bg}.")
    else:
        fc = f"[0:v]{chain},format=rgb24[v]"
    out = ref / "master.mkv"
    run(["ffmpeg", "-y", "-v", "error", *trim, *src, "-filter_complex", fc, "-map", "[v]", "-r", str(fps), "-c:v", "libx264rgb",
         "-qp", "0", "-preset", "ultrafast", "-g", "1", str(out)])
    n = int(run(["ffprobe", "-v", "error", "-count_packets", "-select_streams", "v:0", "-show_entries", "stream=nb_read_packets", "-of", "csv=p=0", str(out)]).stdout.decode().strip().strip(","))
    size = json.loads(run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", str(out)]).stdout)["streams"][0]
    if (size["width"], size["height"]) != (vs["width"], vs["height"]):
        warn.append(f"Dimensão {vs['width']}x{vs['height']} ajustada para {size['width']}x{size['height']} (rotação, pixel não quadrado ou lado ímpar).")

    audio = None
    if a.audio or aus:
        audio = ref / "audio.wav"
        if a.audio:
            af, asrc = "aresample=async=1:first_pts=0", ["-i", str(a.audio)]
        else:
            t0 = float(info["format"].get("start_time") or 0)
            voff = max(0.0, float(vs.get("start_time") or t0) - t0) if a.start is None else 0.0
            af, asrc = f"aresample=async=1:first_pts=0,atrim=start={voff},asetpts=PTS-STARTPTS", trim + ["-i", str(a.input)]
        run(["ffmpeg", "-y", "-v", "error", *asrc, "-map", "0:a:0", "-af", af, "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le", str(audio)])

    meta = {
        "source": str(a.input.resolve()), "sha256": digest, "kind": kind, "video": "reference/master.mkv",
        "audio": "reference/audio.wav" if audio else None, "fps": float(fps), "fps_fraction": str(fps), "source_mean_fps": src_fps,
        "vfr": vfr, "frames": n, "duration": n / float(fps), "width": size["width"], "height": size["height"],
        "aspect": str(Fraction(size["width"], size["height"])), "codec": vs.get("codec_name"), "pix_fmt": pix,
        "bit_rate": info.get("format", {}).get("bit_rate"), "color_matrix": matrix, "color_transfer": transfer or None,
        "trim": {"start": a.start, "duration": a.duration}, "warnings": warn,
    }
    save_json(ana / "ingest.json", meta)
    print(f"{kind}: {meta['width']}x{meta['height']} · {float(fps):.3f} qps · {n} quadros · {meta['duration']:.3f}s · áudio: {'sim' if audio else 'não'}")
    for w in warn:
        print("AVISO:", w)
    print("Espaço livre:", shutil.disk_usage(a.out).free // 2**30, "GB")


if __name__ == "__main__":
    main()
