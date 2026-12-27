"""FASE 09 — Sintetiza efeitos originais e mixa a trilha a partir de uma lista de deixas.

  sound.py cues.json --out trilha.wav

cues.json: {"duration": 6.0, "target_lufs": -16, "bed": "musica_licenciada.wav", "bed_gain": -8, "cues": [
  {"t": 0.50, "type": "impact", "gain": -6, "dur": 0.6, "pitch": 55, "pan": 0},
  {"t": 1.20, "type": "whoosh", "gain": -14, "dur": 0.4, "peak": 0.55, "from": 500, "to": 5000, "pan": -0.4, "pan_to": 0.4},
  {"t": 2.00, "type": "file", "path": "clique.wav", "gain": -10}]}

Tipos: impact, bass, hit, click, tick, whoosh, sweep, riser, glitch, bell, pop, liquid, file.
"t" é o instante do ataque; em whoosh, sweep e riser é o início, e "peak" (0 a 1) diz onde está o auge.
Tudo é sintetizado aqui: não há material de terceiros a licenciar, exceto "file" e "bed", que são do usuário.
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt

from common import load_json, run

SR = 48000
TAU = 2 * np.pi


def band(x, lo, hi):
    return sosfilt(butter(2, [max(lo, 20), min(hi, SR / 2 - 200)], "band", fs=SR, output="sos"), x)


def swept(n, rng, f0, f1, q=0.9):
    """Ruído com banda que caminha de f0 a f1: filtra por blocos e emenda com janela."""
    noise, out, B = rng.normal(size=n + 4096), np.zeros(n + 4096), 2048
    win = np.hanning(B + 1)[:-1]
    for s in range(0, n + B, B // 2):
        f = f0 * (f1 / f0) ** min(1, s / max(n, 1))
        seg = noise[s : s + B]
        if len(seg) == B:
            F, fr = np.fft.rfft(seg), np.fft.rfftfreq(B, 1 / SR)
            out[s : s + B] += np.fft.irfft(F * np.exp(-0.5 * (np.log(np.maximum(fr, 1) / f) / q) ** 2), B) * win
    return out[:n]


def make(c, rng):
    k, d = c["type"], float(c.get("dur", 0))
    N = lambda s: np.arange(max(1, int(s * SR))) / SR
    if k in ("impact", "bass"):
        t = N(d or (0.6 if k == "impact" else 1.2))
        f = c.get("pitch", 55 if k == "impact" else 42)
        x = np.sin(TAU * (f * t + f * 1.6 * 0.035 * (1 - np.exp(-t / 0.035)))) * np.exp(-t * 5 / t[-1])
        if k == "impact":
            x += 0.35 * band(rng.normal(size=len(t)), 200, 6000) * np.exp(-t * 60)
    elif k == "hit":
        t = N(d or 0.25)
        x = band(rng.normal(size=len(t)), 300, 9000) * np.exp(-t * 6 / t[-1])
    elif k in ("click", "tick"):
        t = N(d or 0.03)
        x = np.sin(TAU * c.get("pitch", 2400 if k == "click" else 4200) * t) * np.exp(-t * 7 / t[-1])
        x[: SR // 1000] += 0.4 * rng.normal(size=SR // 1000)
    elif k in ("whoosh", "sweep", "riser"):
        dd = d or {"whoosh": 0.4, "sweep": 1.0, "riser": 2.0}[k]
        t = N(dd) / dd
        p = np.clip(c.get("peak", 0.95 if k == "riser" else 0.5), 0.02, 0.98)
        x = swept(len(t), rng, c.get("from", 400), c.get("to", 6000 if k == "riser" else 3000)) * np.where(t < p, (t / p) ** 2, ((1 - t) / (1 - p)) ** 1.6)
    elif k == "glitch":
        t = N(d or 0.2)
        g = np.repeat(rng.random(int(len(t) / 480) + 1) > 0.4, 480)[: len(t)]
        x = np.sign(np.sin(TAU * np.repeat(rng.uniform(200, 5000, len(g) // 480 + 1), 480)[: len(t)] * t)) * g * 0.5
    elif k == "bell":
        t = N(d or 1.2)
        f = c.get("pitch", 1320)
        x = sum(a * np.sin(TAU * f * r * t) * np.exp(-t * dk / t[-1]) for r, a, dk in ((1, 1, 5), (2.76, 0.5, 8), (5.4, 0.25, 12)))
    elif k in ("pop", "liquid"):
        t = N(d or (0.09 if k == "pop" else 0.22))
        f = c.get("pitch", 500)
        x = np.sin(TAU * np.cumsum(f * (1 + (1.6 if k == "pop" else 1.1) * t / t[-1] + (0.25 * np.sin(TAU * 18 * t) if k == "liquid" else 0))) / SR) * np.sin(np.pi * np.sqrt(t / t[-1]))
    else:
        raise SystemExit(f"Tipo desconhecido: {k}")
    x = x / (np.abs(x).max() + 1e-9)
    f = min(48, len(x) // 4)
    if f:
        x[-f:] *= np.linspace(1, 0, f)
    return np.stack([x, x], 1)


def read(path):
    raw = run(["ffmpeg", "-v", "error", "-i", str(path), "-f", "f32le", "-ar", str(SR), "-ac", "2", "-"]).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cues", type=Path)
    ap.add_argument("--out", type=Path, required=True)
    a = ap.parse_args()
    spec, base = load_json(a.cues), a.cues.parent
    n = int(round(spec["duration"] * SR))
    mix = np.zeros((n, 2))
    if spec.get("bed"):
        b = read(base / spec["bed"])[:n]
        mix[: len(b)] += b * 10 ** (spec.get("bed_gain", 0) / 20)
    for k, c in enumerate(spec["cues"]):
        x = read(base / c["path"]) if c["type"] == "file" else make(c, np.random.default_rng(1000 + k))
        pan = np.linspace(c.get("pan", 0), c.get("pan_to", c.get("pan", 0)), len(x))
        ang = (np.clip(pan, -1, 1) + 1) * np.pi / 4
        x = x * np.stack([np.cos(ang), np.sin(ang)], 1) * np.sqrt(2) * 10 ** (c.get("gain", -8) / 20)
        s = int(round(c["t"] * SR))
        if s < 0 or s >= n:
            raise SystemExit(f"Deixa {k} em t={c['t']} está fora da duração")
        e = min(n, s + len(x))
        mix[s:e] += x[: e - s]
    a.out.parent.mkdir(parents=True, exist_ok=True)
    tmp = a.out.with_suffix(".pre.wav")
    wavfile.write(tmp, SR, mix.astype(np.float32))
    if spec.get("target_lufs") is not None:
        # Ganho único e limitador: loudnorm dinâmico mudaria a relação entre os efeitos.
        from audio import loudness
        l = loudness(tmp)["integrated_lufs"]
        g = spec["target_lufs"] - l if l is not None and l > -69 else 0
        af = f"volume={g}dB,alimiter=limit=0.89:level=false:latency=1"
    else:
        af = "alimiter=limit=0.89:level=false:latency=1"
    run(["ffmpeg", "-y", "-v", "error", "-i", str(tmp), "-af", af, "-c:a", "pcm_s16le", "-ar", str(SR), str(a.out)])
    tmp.unlink()
    print(f"{a.out}: {len(spec['cues'])} deixa(s), {spec['duration']}s")


if __name__ == "__main__":
    main()
