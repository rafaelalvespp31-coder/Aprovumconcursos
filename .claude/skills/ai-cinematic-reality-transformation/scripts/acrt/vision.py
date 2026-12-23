"""Leitura do video: recorte por classe, rosto e maos (MediaPipe, CPU)."""
import cv2
import mediapipe as mp
import numpy as np
from mediapipe.tasks import python as mpt
from mediapipe.tasks.python import vision as mpv

from .common import model

BG, HAIR, BODY_SKIN, FACE_SKIN, CLOTHES, OTHER = range(6)


def mp_image(bgr):
    return mp.Image(image_format=mp.ImageFormat.SRGB, data=cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))


def segmenter():
    return mpv.ImageSegmenter.create_from_options(mpv.ImageSegmenterOptions(
        base_options=mpt.BaseOptions(model_asset_path=model("segmenter")),
        running_mode=mpv.RunningMode.VIDEO, output_confidence_masks=True, output_category_mask=False))


def face_landmarker(num_faces=4):
    return mpv.FaceLandmarker.create_from_options(mpv.FaceLandmarkerOptions(
        base_options=mpt.BaseOptions(model_asset_path=model("face")),
        running_mode=mpv.RunningMode.IMAGE, num_faces=num_faces, output_face_blendshapes=True))


def hand_landmarker():
    return mpv.HandLandmarker.create_from_options(mpv.HandLandmarkerOptions(
        base_options=mpt.BaseOptions(model_asset_path=model("hand")),
        running_mode=mpv.RunningMode.IMAGE, num_hands=4))


def segment(seg, bgr, t_ms, seeds=()):
    """(alpha, roupa, cabeca, cabelo) em 0..1 no tamanho do quadro."""
    r = seg.segment_for_video(mp_image(bgr), t_ms)
    m = [np.squeeze(c.numpy_view()).astype(np.float32) for c in r.confidence_masks]
    m[BG] = 1 - (1 - m[BG]) * people_only(m, seeds)
    h, w = bgr.shape[:2]
    up = [cv2.resize(m[i], (w, h), interpolation=cv2.INTER_CUBIC) for i in (BG, CLOTHES)]
    head = cv2.resize(m[HAIR] + m[FACE_SKIN], (w, h), interpolation=cv2.INTER_LINEAR)
    hair = cv2.resize(m[HAIR], (w, h), interpolation=cv2.INTER_LINEAR)
    alpha = 1 - np.clip(up[0], 0, 1)
    return alpha, np.clip(up[1], 0, 1), np.clip(head, 0, 1) * alpha, np.clip(hair, 0, 1) * alpha


def people_only(m, seeds):
    """Descarta manchas do cenario (o segmentador ve "rosto" em parede): so fica o que esta ligado a um
    rosto confirmado pelo detector. Custo conhecido: mao solta, sem ligacao com o corpo, tambem sai."""
    _, lab, st, _ = cv2.connectedComponentsWithStats((1 - m[BG] > .35).astype(np.uint8))
    h, w = lab.shape
    ids = {int(lab[min(int(y * h), h - 1), min(int(x * w), w - 1)]) for x, y in seeds} - {0}
    if not ids and len(st) > 1:
        ids = {1 + int(np.argmax(st[1:, cv2.CC_STAT_AREA]))}
    keep = cv2.dilate(np.isin(lab, list(ids)).astype(np.float32), np.ones((9, 9)))
    return cv2.GaussianBlur(keep, (5, 5), 0)


def face_seeds(fl, bgr):
    """Centro (0..1) de cada rosto detectado."""
    return [(min(max(f[1].x, 0), 1), min(max(f[1].y, 0), 1)) for f in fl.detect(mp_image(bgr)).face_landmarks]


def guided(guide, src, r, eps):
    """Filtro guiado (He et al.): encosta a mascara nas bordas reais da imagem."""
    k = (2 * r + 1, 2 * r + 1)
    mI, mp_ = cv2.blur(guide, k), cv2.blur(src, k)
    a = (cv2.blur(guide * src, k) - mI * mp_) / (cv2.blur(guide * guide, k) - mI * mI + eps)
    b = mp_ - a * mI
    return np.clip(cv2.blur(a, k) * guide + cv2.blur(b, k), 0, 1)


def face_points(res, w, h):
    if not res.face_landmarks:
        return None
    big = max(res.face_landmarks, key=lambda f: max(p.x for p in f) - min(p.x for p in f))
    return np.array([[p.x * w, p.y * h] for p in big], np.float32)
