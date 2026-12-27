"""Autoteste com gabarito. Sintetiza uma referência de valores conhecidos e mede o erro de cada módulo.

  selftest.py [--keep PASTA] [--only medir|comparar]

Rode depois de alterar qualquer script ou ao estranhar uma medição.
"""
from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cv2
import numpy as np
from scipy.io import wavfile

from common import Project, load_json
from easing import NAMED, back_out, bezier, css_of

HERE = Path(__file__).parent
W, H, FPS, N = 960, 540, 30, 170
CUT, ZOOM, DISS, POP = 60, (70, 100), (112, 126), 150
CLICKS, WHOOSH = (0.5, 2.0, 5.0), (3.0, 3.5)


def ease(name, t, t0, d):
    return float(NAMED[name](np.clip((t - t0) / d, 0, 1)))


def put(canvas, img, alpha, cx, cy, sx, sy, op):
    """Compõe com subpixel e antisserrilhado (superamostragem 4x)."""
    if sx < 1e-3 or sy < 1e-3 or op <= 0:
        return canvas
    h, w = alpha.shape
    S = 2
    M = np.array([[sx * S, 0, (cx - w * sx / 2) * S], [0, sy * S, (cy - h * sy / 2) * S]], np.float32)
    a = cv2.warpAffine(alpha.astype(np.float32), M, (W * S, H * S), flags=cv2.INTER_LINEAR)
    a = cv2.resize(a, (W, H), interpolation=cv2.INTER_AREA)[..., None] * op
    return canvas * (1 - a) + np.array(img, np.float32) * a


def title():
    m = np.zeros((90, 420), np.uint8)
    cv2.putText(m, "MOTION", (12, 70), cv2.FONT_HERSHEY_DUPLEX, 2.8, 255, 9, cv2.LINE_AA)
    return m.astype(np.float32) / 255


def world():
    rng = np.random.default_rng(7)
    t = cv2.GaussianBlur(rng.uniform(0, 255, (H * 2, W * 2, 3)).astype(np.float32), (0, 0), 5)
    t = (t - t.mean()) * 5 + 110
    for _ in range(90):
        x, y = rng.integers(0, W * 2), rng.integers(0, H * 2)
        cv2.rectangle(t, (int(x), int(y)), (int(x + rng.integers(20, 90)), int(y + rng.integers(20, 90))), tuple(float(v) for v in rng.integers(20, 235, 3)), -1)
    return np.clip(t, 0, 255)


def frame(i, T, B):
    bg1 = np.full((H, W, 3), (40, 24, 16), np.float32)
    if i < CUT:
        # Título: sobe 160 px com fade, power3.out, de 10.4 a 34.4. Quadro laranja: escala back.out(1.7), de 26 a 44.
        k = ease("power3.out", i, 10.4, 24)
        f = put(bg1, (255, 255, 255), T, 480, 360 - 160 * k, 1, 1, float(np.clip((i - 10.4) / 12, 0, 1)))
        p = np.clip((i - 26) / 18, 0, 1)
        s = float(back_out(p, 1.7)) if i > 26 else 0
        return put(f, (0, 120, 255), np.ones((100, 100), np.float32), 480, 400, s, s, 1)
    z = 1 + 0.4 * ease("power2.inOut", i, ZOOM[0], ZOOM[1] - ZOOM[0])
    f2 = cv2.warpAffine(B, np.array([[z, 0, W / 2 - W * z], [0, z, H / 2 - H * z]], np.float32), (W, H), flags=cv2.INTER_AREA)
    f3 = np.full((H, W, 3), (225, 235, 240), np.float32)
    if POP <= i < POP + 3:
        f3 = put(f3, (60, 60, 220), np.ones((80, 80), np.float32), 700, 270, 1, 1, 1)
    q = float(np.clip((i - DISS[0]) / (DISS[1] - DISS[0]), 0, 1))
    return f2 * (1 - q) + f3 * q


def sound(path):
    sr = 48000
    x = np.zeros(int(sr * N / FPS))
    rng = np.random.default_rng(3)
    for c in CLICKS:
        t = np.arange(int(0.4 * sr)) / sr
        x[int(c * sr) : int(c * sr) + len(t)] += 0.6 * np.sin(TAU * 60 * t) * np.exp(-t * 11) + 0.25 * rng.normal(size=len(t)) * np.exp(-t * 300)
    a, b = (int(v * sr) for v in WHOOSH)
    n = rng.normal(size=b - a)
    n = np.convolve(n, [1, -0.95], "same") * np.sin(np.linspace(0, np.pi, b - a)) ** 2
    x[a:b] += 0.12 * n
    wavfile.write(path, sr, (np.clip(x, -1, 1) * 32767).astype(np.int16))


TAU = 2 * np.pi


def write(path, audio=None, mutate=None):
    T, B = title(), world()
    cmd = ["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-"]
    if audio:
        cmd += ["-i", str(audio), "-c:a", "aac", "-b:a", "192k"]
    cmd += ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", str(path)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for i in range(N):
        f = frame(i, T, B)
        if mutate:
            f = mutate(i, f, T, B)
        p.stdin.write(np.clip(f + 0.5, 0, 255).astype(np.uint8).tobytes())
    p.stdin.close()
    if p.wait():
        raise SystemExit("ffmpeg falhou ao gerar a referência de teste")


class Report:
    def __init__(self):
        self.bad = 0

    def __call__(self, name, ok, got):
        self.bad += not ok
        print(f"  {'ok   ' if ok else 'FALHA'} {name}: {got}")


def py(script, *args):
    p = subprocess.run([sys.executable, str(HERE / script), *map(str, args)], capture_output=True, text=True)
    if p.returncode:
        raise SystemExit(f"{script} falhou:\n{p.stdout[-800:]}\n{p.stderr[-2500:]}")
    return p.stdout


def compare_checks(R, root, P):
    """Uma cópia fiel precisa passar, e cada defeito plantado precisa derrubar a dimensão certa."""
    T0 = {"texto": [{"name": "titulo", "type": "texto", "from": 36, "to": 58, "bbox": [260, 150, 440, 100]}]}["texto"]
    (root / "regions.json").write_text(json.dumps(T0), "utf-8")
    quiet = root / "b.wav"
    sr, x = wavfile.read(root / "a.wav")
    wavfile.write(quiet, sr, np.roll(x, int(0.2 * sr)))
    bg = np.array((40, 24, 16), np.float32)

    def no_title(i, f, T, B):
        if i < CUT:
            f = f.copy()
            f[:340] = bg
        return f

    cases = {
        "fiel": (None, "a.wav"),
        "sem_titulo": (no_title, "a.wav"),
        "atrasado_4q": (lambda i, f, T, B: frame(max(0, i - 4), T, B), "a.wav"),
        "cor_errada": (lambda i, f, T, B: f * np.array((1.25, 1.0, 0.72), np.float32), "a.wav"),
        "sem_zoom": (lambda i, f, T, B: frame(65, T, B) if CUT <= i < DISS[0] else f, "a.wav"),
        "som_fora": (None, "b.wav"),
    }

    def one(k):
        mut, au = cases[k]
        write(root / f"{k}.mp4", root / au, mut)
        d = root / f"proj_{k}"
        shutil.rmtree(d, ignore_errors=True)
        shutil.copytree(P, d, ignore=shutil.ignore_patterns("sheets", "qa"))
        py("compare.py", d, root / f"{k}.mp4", "--regions", root / "regions.json", "--no-video")
        return load_json(d / "qa/fidelity.json")

    print("COMPARAÇÃO")
    with ThreadPoolExecutor(3) as ex:
        res = dict(zip(cases, ex.map(one, cases)))
    show = lambda k: {d: round(v) for d, v in res[k]["scores"].items()}
    R("cópia fiel aprovada", res["fiel"]["passed"], show("fiel"))
    for k, dim in (("sem_titulo", "tipografia"), ("atrasado_4q", "tempo"), ("cor_errada", "cores"), ("sem_zoom", "câmera"), ("som_fora", "som")):
        s = res[k]["scores"]
        R(f"defeito '{k}' reprova em {dim}", dim in s and s[dim] < res[k]["targets"][dim], show(k))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--keep", type=Path)
    ap.add_argument("--only", choices=["medir", "comparar"], help="roda só uma metade; as duas são independentes")
    a = ap.parse_args()
    root = a.keep or Path(tempfile.mkdtemp(prefix="mrs-selftest-"))
    root.mkdir(parents=True, exist_ok=True)
    R = Report()
    sound(root / "a.wav")
    write(root / "ref.mp4", root / "a.wav")
    P = root / "ref"

    print("INGESTÃO")
    py("ingest.py", root / "ref.mp4", "--out", P)
    m = load_json(P / "analysis/ingest.json")
    R("quadros e taxa", m["frames"] == N and m["fps"] == FPS, f"{m['frames']} quadros a {m['fps']}")

    py("frames.py", "analyze", P)
    if a.only == "comparar":
        py("camera.py", P)
        compare_checks(R, root, P)
        finish(R, root)
    print("QUADRO A QUADRO")
    P_ = Project(P)
    seq = {i: f for i, f in P_.frames()}
    R("acesso direto = leitura em sequência", all(np.array_equal(P_.frame(i), seq[i]) for i in (0, 59, 60, 5, 169, 100, 101, 149)), "8 quadros fora de ordem")
    fr = load_json(P / "analysis/frames.json")
    R("corte exato", fr["cuts"] == [CUT], fr["cuts"])
    ds = [t for t in fr["transitions"] if "dissolução" in t["hypothesis"]]
    R("dissolução reconhecida", len(ds) == 1 and abs(ds[0]["from"] - DISS[0]) <= 2 and abs(ds[0]["to"] - DISS[1]) <= 2, [(t["from"], t["to"], t["hypothesis"]) for t in fr["transitions"]])
    R("evento de 3 quadros encontrado", any(x["from"] <= POP <= x["to"] + 1 for x in fr["micro_events"]), [(x["from"], x["to"], x["why"]) for x in fr["micro_events"]])

    with ThreadPoolExecutor(4) as ex:
        jobs = [ex.submit(py, "camera.py", P), ex.submit(py, "audio.py", P),
                ex.submit(py, "track.py", P, "--name", "titulo", "--at", 50, "--bbox", "260,150,440,100", "--from", 0, "--to", 59, "--roi", "0,0,960,345"),
                ex.submit(py, "track.py", P, "--name", "quadro", "--at", 55, "--bbox", "425,345,110,110", "--from", 20, "--to", 59, "--color", "#ff7800")]
        [j.result() for j in jobs]

    print("CÂMERA x OBJETO")
    c = load_json(P / "analysis/camera.json")
    s = c["segments"]
    R("um único movimento de câmera", len(s) == 1, [(x["from"], x["to"], x["name"]) for x in s])
    if s:
        e = s[0]["easing"].get("scale") or {}
        R("zoom total (1,400)", abs(s[0]["scale"] - 1.4) < 0.01, f"{s[0]['scale']:.4f}")
        R("curva do zoom", e.get("ease") in ("power2.inOut", "cubic-bezier") and abs(e["duration_frames"] - 30) < 3, f"{e.get('ease')} {e.get('duration_frames'):.1f} quadros {e.get('alternatives')}")

    print("RASTREAMENTO E CURVAS")
    y = [q for q in load_json(P / "analysis/tracks/titulo.json")["phases"].get("y", []) if q["kind"] == "curva"]
    R("título: curva de entrada", bool(y) and (y[-1]["ease"] == "power3.out" or "power3.out" in y[-1]["alternatives"]), [(q["ease"], round(q["rmse"], 4)) for q in y])
    sc = [q for q in load_json(P / "analysis/tracks/quadro.json")["phases"].get("scale_x", []) if q["kind"] == "curva"]
    ok = bool(sc) and sc[0]["ease"].startswith("back.out") and abs(float(sc[0]["ease"][9:-1]) - 1.7) < 0.25 and abs(sc[0]["duration_frames"] - 18) < 1.5
    R("quadro: back.out(1.7) em 18 quadros", ok, [(q["ease"], round(q["start_frame"], 2), round(q["duration_frames"], 2)) for q in sc])

    t = np.linspace(0, 1, 60)
    worst = max(((css_of(k)[1], k) for k in (*NAMED, "back.out(1.7)", "back.in(1.7)")), key=lambda q: q[0])
    R("CSS equivalente à curva nomeada", worst[0] < 0.03 and np.abs(bezier(t, *css_of("power2.out")[0]) - NAMED["power2.out"](t)).max() < 0.02, f"pior erro {worst[0]:.4f} em {worst[1]}")

    print("ÁUDIO")
    au = load_json(P / "analysis/audio.json")
    err = [min((abs(o - c) for o in au["onsets"]), default=9) for c in CLICKS]
    R("ataques em até 20 ms", max(err) < 0.02, [f"{x * 1000:.0f} ms" for x in err])
    R("sem ataques inventados", len(au["onsets"]) <= len(CLICKS) + 1, [round(o, 3) for o in au["onsets"]])
    R("whoosh reconhecido", any(e["label"] == "whoosh" and abs(e["peak"] - np.mean(WHOOSH)) < 0.1 for e in au["events"]), [(round(e["time"], 2), e["label"]) for e in au["events"]])

    if a.only != "medir":
        compare_checks(R, root, P)
    finish(R, root)


def finish(R, root):
    print(f"\n{'TUDO CERTO' if not R.bad else str(R.bad) + ' FALHA(S)'} · {root}")
    sys.exit(bool(R.bad))


if __name__ == "__main__":
    main()
