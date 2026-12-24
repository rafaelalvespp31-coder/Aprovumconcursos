#!/usr/bin/env python3
"""Trilha sintética dos exemplos (sem amostras de terceiros).  python make_track.py [pasta]"""
import os, sys, wave
import numpy as np

SR = 44100


def write(path, x):
    x = np.tanh(x / max(np.abs(x).max(), 1e-9) * 1.4) * .82
    with wave.open(path, "wb") as w:
        w.setnchannels(2), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((x * 32767).astype("<i2").tobytes())


def track(path, bpm, secs, quiet=(0, 0), boom=(), chords=((55, 82.4, 110), (49, 73.4, 98)), seed=3):
    """quiet: trecho em que a bateria some e a harmonia segura; boom: golpes graves."""
    n, beat, rng = int(SR * secs), 60 / bpm, np.random.default_rng(seed)
    t, x = np.arange(n) / SR, np.zeros((n, 2))

    def put(at, s, pan=0.0):
        a = int(at * SR)
        s = s[:max(0, n - a)]
        x[a:a + len(s)] += s[:, None] * [1 - max(pan, 0), 1 + min(pan, 0)]
    k = np.arange(int(.45 * SR)) / SR
    kick = np.sin(2 * np.pi * (46 * k + 5.2 * (1 - np.exp(-k * 28)))) * np.exp(-k * 9) * .95
    hat = np.diff(rng.normal(size=int(.07 * SR)), prepend=0) * np.exp(-np.arange(int(.07 * SR)) / SR * 70) * .10
    clap = np.convolve(rng.normal(size=int(.2 * SR)), [1, .4, -.4, -1], "same") * np.exp(-np.arange(int(.2 * SR)) / SR * 22) * .10
    for i in range(int(secs / beat)):
        b = i * beat
        if quiet[0] <= b < quiet[1] - 1e-6:
            continue
        put(b, kick)
        put(b + beat / 2, hat, .3)
        put(b + beat * .75, hat * .5, -.4)
        if i % 4 == 2:
            put(b, clap, -.1)
    for c, notes in enumerate(chords * (int(secs / (beat * 8)) + 1)):  # um acorde a cada dois compassos
        a, d = c * beat * 8, beat * 8
        if a >= secs:
            break
        u = np.arange(int(d * SR)) / SR
        env = np.minimum(u / .12, 1) * np.minimum((d - u) / .25, 1)
        for j, f in enumerate(notes):
            s = sum(np.sin(2 * np.pi * f * h * (1 + .0016 * (j - 1)) * u + h) / h ** 1.7 for h in range(1, 7))
            put(a, s * env * .075, .25 * (j - 1))
    if quiet[1] > quiet[0]:  # respiro: a nota sobe e devolve a batida
        u = np.arange(int((quiet[1] - quiet[0]) * SR)) / SR
        q = u / u[-1]
        put(quiet[0], np.sin(2 * np.pi * np.cumsum(220 * 2 ** q) / SR) * q ** 2 * .10)
        put(quiet[0], rng.normal(size=len(u)) * q ** 3 * .07)
    for b in boom:
        u = np.arange(int(1.6 * SR)) / SR
        put(b, np.sin(2 * np.pi * (34 * u + 3 * (1 - np.exp(-u * 12)))) * np.exp(-u * 2.6) * 1.1)
    write(path, x)


if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
    track(os.path.join(out, "queda.wav"), 120, 10.5, quiet=(7, 8.5), boom=(.5, 6, 8.5))
    track(os.path.join(out, "travessia.wav"), 108, 14, boom=(0,), chords=((65.4, 98, 130.8), (58.3, 87.3, 116.5)))
