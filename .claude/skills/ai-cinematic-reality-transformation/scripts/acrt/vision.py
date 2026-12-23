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
    rosto ou a uma mao confirmados pelos detectores."""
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


def hand_seeds(hl, bgr):
    """Centro da palma de cada mao detectada: mantem maos que entram em quadro sem ligacao visivel com o corpo."""
    return [(min(max(h[9].x, 0), 1), min(max(h[9].y, 0), 1)) for h in hl.detect(mp_image(bgr)).hand_landmarks]


def color_matte(bgr, a, c, head):
    """Decide por cor (GrabCut) as areas em que o segmentador hesita: ombro, tatuagem, roupa atras da mao.
    So vale perto do corpo e fora da cabeca. Exige fundo de cor diferente da pessoa. Devolve (alpha, roupa)."""
    h, w = a.shape
    k = 480 / max(h, w)
    img = cv2.resize(bgr, None, fx=k, fy=k, interpolation=cv2.INTER_AREA)
    sz = (img.shape[1], img.shape[0])
    sa, sc, sh = (cv2.resize(x, sz, interpolation=cv2.INTER_AREA) for x in (a, c, head))
    sure = cv2.erode((sa > .93).astype(np.uint8), np.ones((5, 5)))
    if sure.sum() < 500:
        return a, c
    dist = cv2.distanceTransform(1 - sure, cv2.DIST_L2, 5)
    tri = np.where(sa > .5, cv2.GC_PR_FGD, cv2.GC_PR_BGD).astype(np.uint8)
    tri[dist > max(sz) * .11] = cv2.GC_BGD
    tri[sure > 0] = cv2.GC_FGD
    cv2.setRNGSeed(1)
    cv2.grabCut(img, tri, None, np.zeros((1, 65)), np.zeros((1, 65)), 3, cv2.GC_INIT_WITH_MASK)
    fg = np.isin(tri, (cv2.GC_FGD, cv2.GC_PR_FGD)).astype(np.uint8)
    fg = cv2.morphologyEx(cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((3, 3))), cv2.MORPH_CLOSE, np.ones((3, 3)))
    _, comp = cv2.connectedComponents(fg)
    fg = np.isin(comp, np.unique(comp[sure > 0])[np.unique(comp[sure > 0]) > 0]).astype(np.float32)
    near_head = np.clip(cv2.GaussianBlur(sh, (0, 0), max(sz) * .008) * 3, 0, 1)
    new = cv2.GaussianBlur(fg, (0, 0), .8) * (1 - near_head) + sa * near_head
    gain = np.clip(new - sa, 0, 1)                           # o que entrou de novo e escuro/colorido como a roupa vizinha conta como roupa
    grow = np.minimum(gain, cv2.dilate(sc, np.ones((3, 3)), iterations=12))
    up = lambda x: np.clip(cv2.resize(x, (w, h), interpolation=cv2.INTER_CUBIC), 0, 1)
    keep = up(near_head)
    return up(new) * (1 - keep) + a * keep, np.maximum(c, up(grow))


def guided(guide, src, r, eps):
    """Filtro guiado (He et al.): encosta a mascara nas bordas reais da imagem."""
    k = (2 * r + 1, 2 * r + 1)
    mI, mp_ = cv2.blur(guide, k), cv2.blur(src, k)
    a = (cv2.blur(guide * src, k) - mI * mp_) / (cv2.blur(guide * guide, k) - mI * mI + eps)
    b = mp_ - a * mI
    return np.clip(cv2.blur(a, k) * guide + cv2.blur(b, k), 0, 1)


def edge_refine(guide, a, hair, r, body_guided=True):
    """Detalhe fino so no cabelo; no resto a borda fica perto do recorte, para textura do fundo nao virar fiapo."""
    fine = guided(guide, a, r, 2e-4)
    k = np.ones((2 * (r // 3) + 1,) * 2)
    lo, hi = (cv2.GaussianBlur(f(a, k), (0, 0), r / 5) for f in (cv2.erode, cv2.dilate))
    w = np.clip(cv2.GaussianBlur(hair, (0, 0), r * 1.5) * 2.5, 0, 1)
    if body_guided:
        body = np.clip(fine, lo, hi)
    else:                                                  # recorte por cor ja segue a borda real: so firma e encolhe um pouco
        body = np.clip((cv2.GaussianBlur(a, (0, 0), r / 9) - .42) / .4, 0, 1) * .72 + .14
    return fine * w + body * (1 - w)


def face_points(res, w, h):
    if not res.face_landmarks:
        return None
    big = max(res.face_landmarks, key=lambda f: max(p.x for p in f) - min(p.x for p in f))
    return np.array([[p.x * w, p.y * h] for p in big], np.float32)
