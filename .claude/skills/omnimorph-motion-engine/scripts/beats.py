#!/usr/bin/env python3
"""Ouve a trilha: andamento, batidas e ataques, para ancorar o movimento no som.
  python beats.py musica.mp3 [--bpm 120]     (precisa de ffmpeg)
beat:0 é a primeira batida; bar:n é a batida 4n. O script acha batidas, não sabe onde começa o compasso: confira e use `first` se precisar."""
import argparse, json, subprocess, sys
import numpy as np

SR, HOP, WIN = 22050, 256, 1024


def pcm(path):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True)
    if r.returncode or not r.stdout:
        raise ValueError(f"não consegui ler o som de {path}: {r.stderr.decode()[-200:]}")
    return np.frombuffer(r.stdout, np.float32)


def onset(x, low=False):
    """Quanto de energia nova aparece a cada instante (fluxo espectral). low: só os graves, onde o bumbo marca o tempo."""
    x = np.r_[np.zeros(WIN // 2, np.float32), x, np.zeros(WIN, np.float32)]
    n = 1 + (len(x) - WIN) // HOP
    out, prev, w = np.zeros(n), None, np.hanning(WIN)
    for i in range(0, n, 2048):
        idx = np.arange(i, min(i + 2048, n))
        S = np.log1p(80 * np.abs(np.fft.rfft(x[idx[:, None] * HOP + np.arange(WIN)] * w, axis=1)))[:, :8 if low else None]
        P = np.vstack([S[:1] if prev is None else prev, S])
        out[idx] = np.maximum(np.diff(P, axis=0), 0).mean(1)
        prev = S[-1:]
    k = int(.5 * SR / HOP)
    out = np.maximum(out - np.convolve(out, np.ones(2 * k + 1) / (2 * k + 1), "same"), 0)
    return out / (out.std() + 1e-9)


def listen(path, bpm=None, first=None):
    x = pcm(path)
    fr, o, g = SR / HOP, onset(x), onset(x, True)
    o = o + 2 * g if g.max() > 4 else o  # chimbal no contratempo tem mais ataque que o bumbo: sem isto a batida cai no lugar errado
    o = o / o.std()
    dur = len(x) / SR
    lags = np.arange(int(fr * 60 / 200), int(fr * 60 / 50) + 1)
    same = lambda q: np.array([np.dot(q[l:], q[:-l]) / (len(q) - l) for l in lags]) / (np.dot(q, q) / len(q) + 1e-9)
    ac = same(o) + (same(g) if g.max() > 4 else 0)
    score = ac * np.exp(-.5 * (np.log2(60 * fr / lags / 120) / .9) ** 2)  # entre dobro e metade, prefere o andamento que se bate com o pé
    j = int(score.argmax())
    lag = lags[j] + (0 if j in (0, len(lags) - 1) else .5 * (ac[j - 1] - ac[j + 1]) / (ac[j - 1] - 2 * ac[j] + ac[j + 1] - 1e-12))
    clear = float(same(o)[j])
    if bpm:
        lag = fr * 60 / bpm
    C, back, r = o.copy(), np.full(len(o), -1), np.arange(int(-2 * lag), int(-lag / 2))  # programação dinâmica: ataques fortes a passo regular
    pen = -90 * np.log(-r / lag) ** 2
    for i in range(int(lag / 2) + 1, len(o)):
        q = i + r
        ok = q >= 0
        if ok.any():
            s = C[q[ok]] + pen[ok]
            m = int(s.argmax())
            if s[m] > 0:
                C[i], back[i] = o[i] + s[m], q[ok][m]
    i = max(0, len(C) - int(lag)) + int(C[-int(lag):].argmax())
    B = []
    while i >= 0:
        B.append(i)
        i = back[i]
    B = np.array(B[::-1]) / fr + WIN / 4 / SR  # a janela de análise enxerga o ataque um pouco antes
    hit = np.array([o[max(0, int(t * fr) - 2):int(t * fr) + 3].max() for t in B])
    strong = B[hit > .35 * np.median(hit)]  # antes da música começar não há batida, só o passo regular do algoritmo
    if len(strong):
        B = B[(B >= strong[0] - 1e-6) & (B <= strong[-1] + 1e-6)]
    if len(B) > 2:  # um golpe forte pode abafar as primeiras batidas: se já há som, o pulso já corria
        loud = np.sqrt(np.convolve(x * x, np.ones(1024) / 1024, "same"))[::256]
        t0, step = float(np.argmax(loud > .15 * np.sqrt((x * x).mean()))) * 256 / SR, float(np.median(np.diff(B)))
        while B[0] - step > t0 - .06:
            B = np.r_[max(B[0] - step, 0), B]
    if first is not None:
        B = B[B >= first - .06]
    pk = [k for k in range(1, len(o) - 1) if o[k] > 2 and o[k] == o[max(0, k - 8):k + 9].max()]
    return {"duration": round(dur, 3), "bpm": round(60 / float(np.polyfit(np.arange(len(B)), B, 1)[0]), 2) if len(B) > 2 else None, "clareza": round(clear, 2),
            "beats": [round(float(t), 3) for t in B], "onsets": [round(k / fr + WIN / 4 / SR, 3) for k in pk]}


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("audio")
    ap.add_argument("--bpm", type=float)
    a = ap.parse_args()
    print(json.dumps(listen(a.audio, a.bpm), ensure_ascii=False))
