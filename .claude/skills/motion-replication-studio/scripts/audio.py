"""FASE 05 — Análise de áudio: ritmo, eventos, intensidade e sincronia com a imagem.

  audio.py TRABALHO

Os rótulos de efeito (whoosh, impacto, riser...) são hipóteses tiradas do espectro e do envelope: o módulo
mede o som, não o escuta. Trate como candidatos.
"""
from __future__ import annotations

import argparse
import re

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, median_filter, uniform_filter1d
from scipy.signal import stft

from common import Project, run, runs, save_json, tc

HOP, NFFT = 480, 2048  # 10 ms a 48 kHz


def load(path):
    sr, x = wavfile.read(path)
    x = x.astype(np.float32) / 32768
    return sr, x if x.ndim == 2 else x[:, None]


def spectrum(m, sr):
    f, t, Z = stft(m, sr, nperseg=NFFT, noverlap=NFFT - HOP, boundary="zeros", padded=True)
    return f, t, np.abs(Z)


def onsets(m, sr):
    f, t, S = spectrum(m, sr)
    L = np.log1p(200 * S)
    flux = np.maximum(np.diff(L, axis=1, prepend=L[:, :1]), 0).mean(axis=0)
    base = median_filter(flux, 41)
    pk = (flux == maximum_filter1d(flux, 9)) & (flux > base * 1.8 + 0.012 + 0.08 * np.percentile(flux, 99))
    # Refina no envelope a 1 ms: o quadro espectral borra o ataque em dezenas de ms.
    env = uniform_filter1d(np.abs(m), 48)[::48]
    out = []
    for i in np.where(pk)[0]:
        c = int(i * HOP / 48)
        a, b = max(0, c - 40), min(len(env), c + 45)
        w = env[a:b]
        k = int(np.diff(w).argmax()) if len(w) > 1 else 0
        lo = w[max(0, k - 25) : k + 1].min() if len(w) else 0
        up = np.where(w[max(0, k - 25) : k + 2] > lo + 0.2 * (w[k : k + 12].max() - lo))[0] if len(w) else []
        out.append((a + max(0, k - 25) + int(up[0]) if len(up) else a + k) / 1000)
    keep = []
    for x in sorted(out):
        if not keep or x - keep[-1] > 0.045:
            keep.append(x)
    return keep, flux, (f, t, S)


def tempo(flux, sr):
    fr = sr / HOP
    x = flux - uniform_filter1d(flux, int(fr))
    if len(x) < fr * 4 or x.std() < 1e-4:
        return None
    ac = np.correlate(x, x, "full")[len(x) - 1 :]
    ac /= ac[0]
    lags = np.arange(int(fr * 60 / 200), min(int(fr * 60 / 50), len(ac) - 1))
    bpm = 60 * fr / lags
    score = ac[lags] * np.exp(-0.5 * (np.log2(bpm / 115) / 0.9) ** 2)
    k = int(score.argmax())
    l = lags[k]
    off = 0.0
    if 0 < k < len(lags) - 1:
        a, b, c = ac[l - 1], ac[l], ac[l + 1]
        off = 0.5 * (a - c) / (a - 2 * b + c) if a - 2 * b + c else 0
    per = (l + off) / fr
    phases = np.arange(0, per, 0.005)
    grid = [x[np.clip(((p + np.arange(0, len(x) / fr - p, per)) * fr).round().astype(int), 0, len(x) - 1)].mean() for p in phases]
    p0 = float(phases[int(np.argmax(grid))])
    conf = float(ac[l])
    return {"bpm": 60 / per, "confidence": "alta" if conf > 0.45 else "média" if conf > 0.22 else "baixa", "periodicity": conf, "first_beat": p0,
            "beats": list(np.arange(p0, len(x) / fr, per)), "note": "Meio ou dobro do BPM são leituras possíveis; o compasso não é medido."}


def describe(S, f, i0, i1):
    seg = S[:, i0:i1] ** 2
    tot = seg.sum() + 1e-12
    band = lambda a, b: float(seg[(f >= a) & (f < b)].sum() / tot)
    p = seg.sum(1) + 1e-12
    sel = (f > 100) & (f < 12000)
    flat = float(np.exp(np.log(p[sel]).mean()) / p[sel].mean())
    cen = (seg * f[:, None]).sum(0) / (seg.sum(0) + 1e-12)
    return {"low": band(20, 150), "mid": band(150, 2000), "high": band(2000, 20000), "flatness": flat, "centroid": float((f * p).sum() / p.sum()), "centroid_path": cen}


def events(m, sr, ons, spec):
    f, t, S = spec
    fr = sr / HOP
    E = np.sqrt((S**2).sum(0))
    db = 20 * np.log10(E / (E.max() + 1e-12) + 1e-9)
    ev = []
    for k, x in enumerate(ons):
        i = int(x * fr)
        nxt = int(ons[k + 1] * fr) if k + 1 < len(ons) else len(E)
        j = i + int(np.argmax(E[i : min(i + 12, nxt)])) if i < len(E) - 1 else i
        # O decaimento é medido no envelope: a janela do espectro alargaria cliques.
        env = maximum_filter1d(np.abs(m[int(x * sr) : int(min(x + 2, nxt / fr) * sr)]), int(0.018 * sr))
        if not len(env):
            continue
        pk = int(env.argmax())
        below = np.where(env[pk:] < env[pk] * 0.1)[0]
        dec = float(below[0] / sr) if len(below) else float(len(env) - pk) / sr
        d = describe(S, f, i, max(i + 2, min(nxt, i + 1 + int(max(dec, 0.03) * fr))))
        if d["low"] > 0.45 and dec > 0.09:
            lab = "impacto grave / bass drop" if dec > 0.35 else "impacto / kick"
        elif dec < 0.06:
            lab = "clique / tick" if d["centroid"] > 900 else "toque curto"
        elif d["flatness"] < 0.02 and d["high"] > 0.3:
            lab = "metálico / sino"
        elif d["flatness"] > 0.12:
            lab = "ruído percussivo / hit"
        else:
            lab = "nota ou ataque musical"
        ev.append({"time": x, "kind": "ataque", "label": lab, "level_db": float(db[j]), "decay": dec, "centroid_hz": d["centroid"], "low_share": d["low"]})
    # Whoosh, sweep e riser não têm ataque: aparecem como morros lentos de ruído entre 400 Hz e 9 kHz.
    b = (f > 400) & (f < 9000)
    B = uniform_filter1d(np.sqrt((S[b] ** 2).mean(0)), 5)
    thr = max(B.max() * 0.06, 1e-5)
    for a, z in runs(B > np.maximum(thr, median_filter(B, 301, mode="constant") * 1.7)):
        dur = (z - a) / fr
        if not 0.12 < dur < 6:
            continue
        pk = a + int(B[a : z + 1].argmax())
        rise = (pk - a) / fr
        d = describe(S, f, a, z + 1)
        if rise < 0.05 or d["flatness"] < 0.04:
            continue
        c = d["centroid_path"]
        third = max(1, len(c) // 3)
        slope = float(np.median(c[-third:]) - np.median(c[:third]))
        lab = "riser" if dur > 0.8 and rise > 0.65 * dur else "whoosh" if dur < 0.9 else "sweep / passagem de ar"
        ev.append({"time": a / fr, "end": z / fr, "peak": pk / fr, "kind": "passagem", "label": lab, "level_db": float(db[pk]), "duration": dur, "centroid_slope_hz": slope, "flatness": d["flatness"]})
    return sorted(ev, key=lambda e: e["time"])


def analyze_file(path):
    sr, x = load(path)
    m = x.mean(1)
    if np.abs(m).max() < 1e-4:
        return {"silent": True, "duration": len(m) / sr}
    ons, flux, spec = onsets(m, sr)
    env = np.sqrt(uniform_filter1d(m**2, 960)[::480])
    return {"silent": False, "sr": sr, "duration": len(m) / sr, "onsets": ons, "tempo": tempo(flux, sr), "events": events(m, sr, ons, spec), "envelope_10ms": env}


def loudness(path):
    err = run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path), "-af", "ebur128=peak=true", "-f", "null", "-"]).stderr.decode()
    tail = err[err.rfind("Summary:") :]
    g = lambda pat: (lambda r: float(r.group(1)) if r else None)(re.search(pat, tail))
    return {"integrated_lufs": g(r"I:\s+(-?[\d.]+) LUFS"), "range_lu": g(r"LRA:\s+(-?[\d.]+) LU"), "true_peak_db": g(r"Peak:\s+(-?[\d.]+) dBFS")}


def visual_events(P):
    fr = P.load("frames.json")
    if not fr:
        return []
    v = [(c / P.fps, f"corte q{c}") for c in fr["cuts"]]
    v += [(s["start"], f"início do movimento #{s['id']}") for s in fr["segments"]] + [(s["peak_frame"] / P.fps, f"pico do movimento #{s['id']}") for s in fr["segments"]]
    v += [((s["to"]) / P.fps, f"fim do movimento #{s['id']}") for s in fr["segments"]]
    return sorted(v)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("project")
    P = Project(ap.parse_args().project)
    if not P.audio:
        save_json(P.analysis / "audio.json", {"present": False})
        print("A referência não tem áudio. Pergunte ao usuário se quer trilha antes de criar uma.")
        return
    A = analyze_file(P.audio)
    A["present"] = True
    if A["silent"]:
        save_json(P.analysis / "audio.json", A)
        print("Há faixa de áudio, mas ela é silenciosa.")
        return
    A["loudness"] = loudness(P.audio)
    env = np.asarray(A["envelope_10ms"])
    db = 20 * np.log10(env / env.max() + 1e-6)
    A["silences"] = [{"from": a / 100, "to": b / 100} for a, b in runs(db < -50) if b - a > 12]
    A["intensity"] = [{"start": k * 0.5, "db": float(20 * np.log10(np.sqrt((env[k * 50 : k * 50 + 50] ** 2).mean()) / env.max() + 1e-6))} for k in range(int(np.ceil(len(env) / 50)))]
    vis = visual_events(P)
    tol = max(0.06, 2 / P.fps)
    hit = 0
    for e in A["events"]:
        t = e.get("peak", e["time"])
        if vis:
            v = min(vis, key=lambda q: abs(q[0] - t))
            e["nearest_visual"] = {"what": v[1], "time": v[0], "offset_frames": (t - v[0]) * P.fps, "synced": abs(t - v[0]) <= tol}
            hit += abs(t - v[0]) <= tol
    A["sync_share"] = hit / len(A["events"]) if A["events"] and vis else None
    save_json(P.analysis / "audio.json", A)
    run(["ffmpeg", "-y", "-v", "error", "-i", str(P.audio), "-lavfi", "showspectrumpic=s=1600x420:legend=1:scale=log:fscale=log", str(P.sheets / "auto_audio_spectrum.png")])
    L, T = A["loudness"], A["tempo"]
    print(f"Áudio {A['duration']:.3f}s · {L['integrated_lufs']} LUFS · pico {L['true_peak_db']} dBFS")
    print(f"Tempo: {T['bpm']:.1f} BPM (confiança {T['confidence']}), primeira batida {T['first_beat']:.3f}s" if T else "Tempo: sem pulso regular mensurável")
    for e in A["events"][:80]:
        v = e.get("nearest_visual")
        s = f"  <-> {v['what']} ({v['offset_frames']:+.1f} q)" if v and v["synced"] else ""
        print(f"  {tc(e['time'] * P.fps, P.fps)}  {e['label']:28} {e['level_db']:6.1f} dB{s}")
    if A["sync_share"] is not None:
        print(f"Eventos sonoros sincronizados com a imagem: {A['sync_share']:.0%}")


if __name__ == "__main__":
    main()
