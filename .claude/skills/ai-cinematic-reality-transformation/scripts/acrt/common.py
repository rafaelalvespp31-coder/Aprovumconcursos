"""Utilitarios compartilhados: ffmpeg, modelos, JSON."""
import json
import os
import subprocess
import urllib.request
from fractions import Fraction
from pathlib import Path

CACHE = Path(os.environ.get("ACRT_CACHE", Path.home() / ".cache" / "acrt"))
_B = "https://storage.googleapis.com/mediapipe-models"
MODELS = {
    "segmenter": f"{_B}/image_segmenter/selfie_multiclass_256x256/float32/latest/selfie_multiclass_256x256.tflite",
    "face": f"{_B}/face_landmarker/face_landmarker/float16/latest/face_landmarker.task",
    "hand": f"{_B}/hand_landmarker/hand_landmarker/float16/latest/hand_landmarker.task",
}


class AcrtError(RuntimeError):
    """Erro com mensagem destinada ao usuario."""


def run(cmd, **kw):
    r = subprocess.run([str(c) for c in cmd], capture_output=True, **kw)
    if r.returncode:
        raise AcrtError(f"{cmd[0]} falhou:\n{r.stderr.decode(errors='replace')[-1500:]}")
    return r


def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))


def save(path, data):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def model(name):
    dest = CACHE / MODELS[name].rsplit("/", 1)[1]
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_suffix(".part")
        urllib.request.urlretrieve(MODELS[name], tmp)
        tmp.rename(dest)
    return str(dest)


def probe(path):
    if not Path(path).is_file():
        raise AcrtError(f"video nao encontrado: {path}")
    d = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", path]).stdout)
    v = next((s for s in d["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in d["streams"] if s["codec_type"] == "audio"), None)
    if not v:
        raise AcrtError(f"{path} nao tem faixa de video")
    turn = next((x["rotation"] for x in v.get("side_data_list", []) if "rotation" in x), 0)
    w, h = (v["height"], v["width"]) if abs(int(turn)) % 180 == 90 else (v["width"], v["height"])   # celular em pe
    return {
        "width": w, "height": h,
        "fps": round(float(Fraction(v["avg_frame_rate"])), 3),
        "duration": round(float(v.get("duration") or d["format"]["duration"]), 3),
        "video_codec": v["codec_name"], "pix_fmt": v.get("pix_fmt"),
        "audio": None if not a else {
            "codec": a["codec_name"], "sample_rate": int(a["sample_rate"]), "channels": a["channels"],
            "duration": round(float(a.get("duration") or d["format"]["duration"]), 3)},
    }


def smoothstep(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def hex_bgr(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (4, 2, 0))
