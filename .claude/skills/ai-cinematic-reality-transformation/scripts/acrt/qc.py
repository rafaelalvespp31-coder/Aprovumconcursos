"""Etapas 13-16: mede o que e mensuravel e exige olhar humano/visual para o resto. Nunca inventa nota."""
import re
import subprocess

import cv2
import numpy as np

from . import vision
from .common import load, probe, save

CRITERIA = ["realismo_humano", "figurino", "cenario", "objetos", "iluminacao", "camera", "voz", "sincronia_labial",
            "continuidade_temporal", "qualidade_cinematografica"]
APPROVE = 7


def score(value, good, bad):
    """10 em good, 0 em bad, linear."""
    return round(float(np.clip((bad - value) / (bad - good), 0, 1) * 10), 1)


def _env(path, start=0, dur=None):
    cmd = ["ffmpeg", "-v", "error", "-ss", str(start), *(["-t", str(dur)] if dur else []), "-i", str(path), "-vn", "-ac", "1", "-ar", "8000", "-f", "f32le", "-"]
    x = np.frombuffer(subprocess.run(cmd, capture_output=True).stdout, np.float32)
    k = 40                                                   # 5 ms
    return np.sqrt((x[:len(x) // k * k].reshape(-1, k) ** 2).mean(1))


def audio_lag_ms(src, final, start, dur):
    a, b = _env(src, start, dur), _env(final)
    n = min(len(a), len(b))
    if n < 100 or a.std() < 1e-5:
        return None
    a, b = (np.log(v[:n] + 1e-3) for v in (a, b))
    a, b = a - a.mean(), b - b.mean()
    c = np.correlate(a, b, "full")[n - 61:n + 60]
    return float((60 - np.argmax(c)) * 5)


def evaluate(job):
    plan, rend = load(job / "plan.json"), load(job / "render.json")
    brief, final = plan["brief"], job / "final.mp4"
    o, info = brief["output"], probe(final)
    frames = np.load(job / "work/frames.npy", mmap_mode="r")
    masks = np.load(job / "work/masks.npy", mmap_mode="r")
    n, hard = rend["n"], []
    cam = brief["transform"].get("camera") or []
    cuts = {round(m["start"] * o["fps"]) for m in cam[1:]}
    cap, small, cloth, lab_face, shape_err = cv2.VideoCapture(str(final)), [], [], [], []
    count, keep, motion = 0, {}, [0.0]
    for i in range(1, n):
        motion.append(float(cv2.absdiff(frames[i][::4, ::4], frames[i - 1][::4, ::4]).mean()))
    picks = {0, n // 4, n // 2, 3 * n // 4, n - 1, int(np.argmax(motion))} | {c for c in cuts} | {c - 1 for c in cuts}
    lost = 0
    shown = np.ones((o["height"], o["width"]), np.uint8)     # as tarjas nao sao camisa
    lb = (brief["transform"].get("grade") or {}).get("letterbox")
    bar = max(0, int((o["height"] - o["width"] / lb) / 2)) + 2 if lb else 0
    if bar:
        shown[:bar] = shown[-bar:] = 0
    with vision.face_landmarker(1) as fl:
        while True:
            ok, fr = cap.read()
            if not ok:
                break
            i = count
            count += 1
            if i >= n:
                continue
            M = np.float32(rend["affine"][i])
            g = cv2.resize(cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY), (32, 18), interpolation=cv2.INTER_AREA).astype(np.float32)
            small.append(g)
            if i % 3 == 0:
                inv = cv2.warpAffine(fr, cv2.invertAffineTransform(M), (rend["w"], rend["h"]), flags=cv2.INTER_AREA)
                c = masks[i, ..., 1] > 230
                lab = cv2.cvtColor(inv.astype(np.float32) / 255, cv2.COLOR_BGR2LAB)
                vis = cv2.warpAffine(shown, cv2.invertAffineTransform(M), (rend["w"], rend["h"])) > 0
                if (c & vis).sum() > 200:
                    cloth.append(np.median(lab[c & vis], 0))
                ps = vision.face_points(fl.detect(vision.mp_image(np.ascontiguousarray(frames[i]))), rend["w"], rend["h"])
                pf = vision.face_points(fl.detect(vision.mp_image(fr)), o["width"], o["height"])
                if ps is not None:
                    if pf is None:
                        lost += 1
                    else:
                        want = ps @ M[:, :2].T + M[:, 2]
                        shape_err.append(float(np.linalg.norm(want - pf, axis=1).mean() / np.ptp(want[:, 0])))
            if i in picks:
                keep[i] = fr
    s = np.array(small)
    second = np.abs(s[1:-1] - (s[:-2] + s[2:]) / 2).mean((1, 2))
    good = [k for k in range(len(second)) if not ({k, k + 1, k + 2} & cuts)]
    flick = float(np.mean(second[good])) if good else 0.0
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(final), "-vf", "blackdetect=d=0.1:pic_th=0.98,freezedetect=n=0.0003:d=0.5",
                          "-an", "-f", "null", "-"], capture_output=True, text=True).stderr
    for pat, msg in (("black_start", "quadros pretos"), ("freeze_start", "imagem congelada")):
        if pat in log:
            hard.append(f"{msg}: {len(re.findall(pat, log))} ocorrencia(s)")
    if count != n:
        hard.append(f"esperados {n} quadros, arquivo tem {count}")
    if (info["width"], info["height"]) != (o["width"], o["height"]) or abs(info["fps"] - o["fps"]) > .01:
        hard.append("resolucao ou fps diferente do pedido")
    if lost:
        hard.append(f"rosto deixou de ser detectado em {lost} amostras")
    lag = None
    if not brief.get("source_silent"):
        lag = audio_lag_ms(brief["source"], final, brief["trim"][0], n / o["fps"])
        if lag is not None and abs(lag) > 80:
            hard.append(f"audio fora de sincronia em {lag:.0f} ms")
    if info["audio"] and abs(info["audio"]["duration"] - info["duration"]) > .15:
        hard.append("audio e video com duracoes diferentes")
    cl = float(np.std(np.array(cloth), 0).mean()) if len(cloth) > 3 else None
    pe = float(np.mean(shape_err)) if shape_err else None
    metrics = {"frames": count, "duration": info["duration"], "flicker_luma": round(flick, 3), "matte_jitter": round(rend["matte_jitter"], 4),
               "wardrobe_drift_lab": None if cl is None else round(cl, 2), "performance_error": None if pe is None else round(pe, 4),
               "audio_lag_ms": lag}
    auto = {"continuidade_temporal": min(score(flick, .3, 3), score(rend["matte_jitter"], .02, .2)),
            "figurino": None if cl is None else score(cl, .8, 8),
            "realismo_humano": None if pe is None else score(pe, .015, .12),
            "sincronia_labial": None if lag is None else score(abs(lag), 20, 120)}
    sheet(job, keep, frames, rend, o)
    review = load(job / "review.json") if (job / "review.json").exists() else {}
    na = set(review.get("nao_se_aplica", []))
    notes = {}
    for c in CRITERIA:
        a, v = auto.get(c), review.get("notas", {}).get(c)
        notes[c] = {"automatica": a, "revisao_visual": v, "final": "nao se aplica" if c in na else None if v is None else min(x for x in (a, v) if x is not None)}
    pending = [c for c, x in notes.items() if x["final"] is None]
    low = [c for c, x in notes.items() if isinstance(x["final"], (int, float)) and x["final"] < APPROVE]
    verdict = "REPROVADO" if hard or low else "PENDENTE DE REVISAO VISUAL" if pending else "APROVADO"
    rep = {"veredito": verdict, "falhas_graves": hard, "abaixo_de_7": low, "sem_nota": pending, "notas": notes, "metricas": metrics,
           "modulos_nao_executados": rend.get("skipped", []), "observacoes": review.get("observacoes", [])}
    save(job / "qc.json", rep)
    return rep


def sheet(job, keep, frames, rend, o):
    rows, W = [], 960
    for i in sorted(keep):
        f = keep[i]
        h = round(W * o["height"] / o["width"])
        src = np.zeros((h, W, 3), np.uint8)
        k = min(W / rend["w"], h / rend["h"])
        im = cv2.resize(frames[i], None, fx=k, fy=k)[:h, :W]
        src[:im.shape[0], :im.shape[1]] = im
        row = np.hstack([src, cv2.resize(f, (W, h), interpolation=cv2.INTER_AREA)])
        cv2.putText(row, f"q{i} {i / rend['fps']:.2f}s", (12, 28), cv2.FONT_HERSHEY_SIMPLEX, .7, (0, 255, 255), 2, cv2.LINE_AA)
        rows.append(row)
    cv2.imwrite(str(job / "contact_sheet.jpg"), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
    mid = sorted(keep)[len(keep) // 2]
    cv2.imwrite(str(job / "detail.png"), keep[mid])
