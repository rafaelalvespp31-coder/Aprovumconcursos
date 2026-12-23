"""Etapas 2-4 do pipeline: propriedades, cenas, pessoas, audio."""
import math
import re
import subprocess

import cv2
import numpy as np

from . import vision
from .common import probe


def scenes(path, duration, thr=10):
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(path), "-an", "-vf", f"scale=320:-2,scdet=t={thr}",
                          "-f", "null", "-"], capture_output=True, text=True).stderr
    cuts = [float(x) for x in re.findall(r"lavfi\.scd\.time: ([\d.]+)", log)]
    edges = [0.0] + [c for c in cuts if 0.2 < c < duration - 0.2] + [duration]
    return [{"id": i + 1, "start": round(a, 3), "end": round(b, 3)} for i, (a, b) in enumerate(zip(edges, edges[1:]))]


def audio_stats(path):
    import parselmouth
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1", "-ar", "16000", "-f", "f32le", "-"],
                         capture_output=True).stdout
    x = np.frombuffer(raw, np.float32)
    if not x.size or np.sqrt(np.mean(x ** 2)) < 1e-4:
        return {"silent": True}
    f0 = parselmouth.Sound(x.astype(np.float64), 16000).to_pitch(pitch_floor=65, pitch_ceiling=450).selected_array["frequency"]
    voiced = f0[f0 > 0]
    return {"silent": False, "rms_db": round(20 * math.log10(float(np.sqrt(np.mean(x ** 2)))), 1),
            "voiced_ratio": round(len(voiced) / max(len(f0), 1), 3),
            "f0_median_hz": round(float(np.median(voiced)), 1) if len(voiced) else None}


def analyze(path, samples=24):
    info = probe(path)
    cap = cv2.VideoCapture(str(path))
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    seen, prev = [], None
    with vision.face_landmarker() as face, vision.hand_landmarker() as hand, vision.segmenter() as seg:
        for k, idx in enumerate(np.linspace(0, max(n - 2, 0), min(samples, n)).astype(int)):
            cap.set(cv2.CAP_PROP_POS_FRAMES, int(idx))
            ok, fr = cap.read()
            if not ok:
                continue
            fr = cv2.resize(fr, None, fx=min(1, 960 / fr.shape[1]), fy=min(1, 960 / fr.shape[1]))
            img = vision.mp_image(fr)
            alpha = vision.segment(seg, fr, k * 1000, vision.face_seeds(face, fr))[0]
            gray = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY)
            bg = alpha < 0.05
            seen.append({"t": round(idx / info["fps"], 2), "faces": len(face.detect(img).face_landmarks),
                         "hands": len(hand.detect(img).hand_landmarks), "subject_area": round(float((alpha > .5).mean()), 3),
                         "luma": round(float(gray.mean()), 1), "sharpness": round(float(cv2.Laplacian(gray, cv2.CV_64F).var()), 1),
                         "bg_change": None if prev is None or not (bg & prev[1]).any()
                         else round(float(np.abs(gray.astype(float) - prev[0])[bg & prev[1]].mean()), 2)})
            prev = (gray.astype(float), bg)
    bgc = [s["bg_change"] for s in seen if s["bg_change"] is not None]
    static = bool(bgc) and float(np.median(bgc)) < 5
    warn = []
    if min(info["width"], info["height"]) < 720:
        warn.append("resolucao abaixo de 720p: o resultado final sera ampliado, sem detalhe novo")
    if info["fps"] < 23:
        warn.append(f"{info['fps']} fps: abaixo do padrao de cinema (24); exige interpolacao")
    if not static:
        warn.append("camera ou fundo em movimento: recorte local menos preciso; preferir rota generativa")
    people = max((s["faces"] for s in seen), default=0)
    if people > 1:
        warn.append("mais de uma pessoa: o motor local trata todas como um unico primeiro plano")
    return {"source": str(path), **info, "max_faces": people, "max_hands": max((s["hands"] for s in seen), default=0),
            "static_background": static, "scenes": scenes(path, info["duration"]),
            "audio_analysis": audio_stats(path) if info["audio"] else None, "warnings": warn, "samples": seen}
