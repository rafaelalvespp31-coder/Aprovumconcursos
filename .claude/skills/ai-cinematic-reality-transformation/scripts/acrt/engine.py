"""Motor local: recorte, figurino (cor), cenario, luz, camera, atmosfera e finalizacao."""
import multiprocessing
import os
import subprocess
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import cv2
import numpy as np

from . import camera, vision, voice
from .common import AcrtError, hex_bgr, load, probe, run, save

PREP_VERSION = 8   # subir ao mudar prepare(): invalida o cache
G = {}      # estado de cada processo de composicao


def lin(x):
    return np.power(np.clip(x, 0, None), 2.2, dtype=np.float32)


def srgb(x):
    return np.power(np.clip(x, 0, 1), 1 / 2.2, dtype=np.float32)


def luma(x):
    return x[..., 0] * .0722 + x[..., 1] * .7152 + x[..., 2] * .2126


def blur(x, sigma):
    """Gaussiana grande em resolucao reduzida (rapida e visualmente igual)."""
    f = max(1, int(sigma / 4))
    if f == 1:
        return cv2.GaussianBlur(x, (0, 0), sigma)
    h, w = x.shape[:2]
    s = cv2.resize(x, (max(w // f, 2), max(h // f, 2)), interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(s, (0, 0), sigma / f), (w, h), interpolation=cv2.INTER_LINEAR)


def prepare(brief, work):
    """Passo 1, sequencial: quadros na cadencia final, recorte estavel no tempo e fundo limpo."""
    src, (t0, t1) = brief["source"], brief["trim"]
    fps = brief["output"]["fps"]
    info = probe(src)
    key = [PREP_VERSION, str(Path(src).resolve()), Path(src).stat().st_mtime, t0, t1, fps, brief["output"]["height"], bool(brief["transform"].get("color_matte"))]
    if (work / "prep.json").exists() and load(work / "prep.json")["key"] == key:
        return load(work / "prep.json")["meta"]
    (work / "prep.json").unlink(missing_ok=True)
    clip = work / "work.mkv"
    vf = [f"minterpolate=fps={fps}:mi_mode=mci:mc_mode=aobmc:vsbmc=1"] if info["fps"] < fps - 0.5 else [f"fps={fps}"]
    if info["height"] > brief["output"]["height"]:
        vf.append(f"scale=-2:{brief['output']['height']}")
    run(["ffmpeg", "-v", "error", "-y", "-ss", t0, "-t", t1 - t0, "-i", src, "-an", "-vf", ",".join(vf),
         "-c:v", "ffv1", "-pix_fmt", "yuv420p", clip])
    cap = cv2.VideoCapture(str(clip))
    w, h = int(cap.get(3)), int(cap.get(4))
    n = round((t1 - t0) * fps)
    frames = np.lib.format.open_memmap(work / "frames.npy", "w+", np.uint8, (n, h, w, 3))
    masks = np.lib.format.open_memmap(work / "masks.npy", "w+", np.uint8, (n, h, w, 4))
    flow_eng = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_FAST)
    gy, gx = np.mgrid[0:h, 0:w].astype(np.float32)
    prev, jitter, r = None, [], max(3, round(h / 110))
    with vision.segmenter() as seg, vision.face_landmarker() as fl, vision.hand_landmarker() as hl:
        fr, seeds, hands = None, [], []
        for i in range(n):
            ok, new = cap.read()
            fr = new if ok else fr
            if fr is None:
                raise AcrtError("nenhum quadro decodificado")
            gray = cv2.cvtColor(fr, cv2.COLOR_BGR2GRAY)
            if i % 4 == 0:
                seeds = vision.face_seeds(fl, fr) or seeds
                hands = vision.hand_seeds(hl, fr)
            a, c, head, hair = vision.segment(seg, fr, int(i * 1000 / fps), seeds + hands)
            if brief["transform"].get("color_matte"):
                a, c = vision.color_matte(fr, a, c, head)
            if prev is not None:
                f = flow_eng.calc(gray, prev[0], None)
                back = lambda m: cv2.remap(m, gx + f[..., 0], gy + f[..., 1], cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
                pa, pc = back(prev[1]), back(prev[2])
                same = np.exp(-cv2.absdiff(gray, back(prev[0])).astype(np.float32) / 12) * 0.6   # confia no passado so onde o fluxo fecha
                a, c = a * (1 - same) + pa * same, c * (1 - same) + pc * same
                band = (a > .1) & (a < .9)
                jitter.append(float(np.abs(a - pa)[band].mean()) if band.any() else 0.0)
            prev = (gray, a, c)
            g = gray.astype(np.float32) / 255
            fine = vision.edge_refine(g, a, hair, r, not brief["transform"].get("color_matte"))
            frames[i] = fr
            masks[i, ..., 0] = np.clip((fine - .14) / .72, 0, 1) * 255
            masks[i, ..., 1] = vision.guided(g, c, r, 1e-3) * 255
            masks[i, ..., 2] = head * 255
            masks[i, ..., 3] = hair * 255
    pick = np.linspace(0, n - 1, min(n, 32)).astype(int)
    stack = np.array(frames[pick], np.float32)
    dirty = cv2.dilate(np.moveaxis(masks[pick, ..., 0], 0, -1), np.ones((9, 9))) > 8
    stack[np.moveaxis(dirty, -1, 0)] = np.nan
    with np.errstate(all="ignore"):
        import warnings
        warnings.simplefilter("ignore", RuntimeWarning)
        clean = np.nanmedian(stack, 0)
    known = np.isfinite(clean[..., 0]).astype(np.float32)
    clean = np.nan_to_num(clean)
    for s in (6, 25, 90):                                  # regioes nunca vistas: extrapola a partir das bordas
        k = blur(known, s)[..., None]
        fill = blur(clean * known[..., None], s) / np.maximum(k, 1e-4)
        hole = (known < .5) & (k[..., 0] > .02)
        clean[hole] = fill[hole]
        known[hole] = 1
    np.save(work / "clean.npy", clean.astype(np.float32) / 255)
    ys, blacks, heads, hairs = [], [], [], []
    for i in pick:
        y = luma(lin(frames[i].astype(np.float32) / 255))
        body, cl = masks[i, ..., 0] > 250, masks[i, ..., 1] > 200
        if cl.any():
            ys.append(np.median(y[cl]))
        if body.any():
            blacks.append(np.percentile(y[body], 1))
        hd = body & (masks[i, ..., 2] > 200)
        if hd.sum() > 500:
            heads.append(np.percentile(y[hd], 3))
        hr = body & (masks[i, ..., 3] > 200)
        if hr.sum() > 300:
            hairs.append(np.percentile(y[hr], 8))
    meta = {"n": n, "w": w, "h": h, "cloth_y": float(np.median(ys)) if ys else 0.1,
            "black": float(np.median(blacks)) if blacks else 0.0,
            "black_head": float(np.median(heads)) if heads else None,
            "black_hair": float(np.median(hairs)) if hairs else None, "matte_jitter": float(np.mean(jitter or [0]))}
    save(work / "prep.json", {"key": key, "meta": meta})
    return meta


def _init(work, brief, meta):
    cv2.setNumThreads(1)
    G.update(brief=brief, meta=meta, frames=np.load(work / "frames.npy", mmap_mode="r"),
             masks=np.load(work / "masks.npy", mmap_mode="r"), clean=np.load(work / "clean.npy"))
    env = brief["transform"].get("environment") or {}
    if env.get("plate"):
        p = cv2.imread(env["plate"], cv2.IMREAD_UNCHANGED)
        if p is None:
            raise AcrtError(f"cenario nao encontrado: {env['plate']}")
        G["plate"] = lin(p[..., :3].astype(np.float32) / (65535 if p.dtype == np.uint16 else 255)) * env.get("gain", 1.0)


def foreground(i):
    t, m = G["brief"]["transform"], G["meta"]
    img = lin(G["frames"][i].astype(np.float32) / 255)
    a = G["masks"][i, ..., 0].astype(np.float32) / 255
    c = G["masks"][i, ..., 1].astype(np.float32) / 255
    if t.get("environment"):                               # retira a cor do fundo antigo das bordas e fios de cabelo
        B = lin(G["clean"])
        F = (img - (1 - a[..., None]) * B) / np.maximum(a[..., None], .55 if t.get("color_matte") else .15)
        edge = ((a > .02) & (a < .985))[..., None]
        img = np.where(edge, np.clip(F, 0, 1), img)
    bm = t.get("black_match", .85 if t.get("environment") else 0)     # camera simples lava os pretos (veu de luz)
    lift = m["black"] * bm
    veil = np.full(a.shape, lift, np.float32)
    for ch, k in ((2, "black_head"), (3, "black_hair")):               # o veu costuma ser mais forte na cabeca que na roupa
        if m[k]:
            w = np.clip(blur(G["masks"][i, ..., ch].astype(np.float32) / 255, a.shape[0] * .012) * 1.3, 0, 1)
            veil = veil + np.maximum(m[k] * bm - veil, 0) * w
    veil = veil[..., None]
    img = np.clip(img - veil, 0, None) / (1 - veil)
    wd = t.get("wardrobe")
    if wd and wd["type"] == "recolor":
        col = lin(np.array(hex_bgr(wd["color"]), np.float32))
        shade = np.power(np.maximum(luma(img), 1e-4) / max(m["cloth_y"] - lift, 1e-3), wd.get("contrast", 1.0))
        k = np.clip((c - .25) / .5, 0, 1)[..., None]
        img = img * (1 - k) + col * np.clip(shade, 0, 6)[..., None] * k
    L = t.get("lighting")
    if L:
        h = a.shape[0]
        hgt = blur(a, h * .05) * .6 + blur(a, h * .015) * .4   # volume aproximado a partir da silhueta
        nx = -cv2.Sobel(hgt, cv2.CV_32F, 1, 0, ksize=3) * h / 60
        ny = -cv2.Sobel(hgt, cv2.CV_32F, 0, 1, ksize=3) * h / 60
        nz = 1 / np.sqrt(nx * nx + ny * ny + 1)
        nx, ny = nx * nz, ny * nz
        light = np.array(hex_bgr(L.get("ambient", "#ffffff")), np.float32) * L.get("ambient_level", .5) * np.ones((*a.shape, 1), np.float32)
        kd = np.array(L.get("key_dir", [.6, -.4, .6]), np.float32)
        kd /= np.linalg.norm(kd)
        xx = np.linspace(-1, 1, a.shape[1], dtype=np.float32)[None]
        lam = np.clip(nx * kd[0] + ny * kd[1] + nz * kd[2], 0, 1) * (1 + .35 * np.sign(kd[0]) * xx)
        light = light + np.array(hex_bgr(L.get("key", "#ffffff")), np.float32) * L.get("key_level", .8) * lam[..., None]
        img = img * light
        inner = np.clip(a - blur(a, h * .012), 0, 1) * a
        side = np.clip(-nx * np.sign(kd[0]) + .15, 0, 1)
        albedo = np.clip(.06 + luma(img) * 2.5, 0, 1)           # cabelo e tecido escuros refletem menos: nao lavar
        img = img + (inner * side * albedo * L.get("rim_level", .5))[..., None] * np.array(hex_bgr(L.get("rim", "#88aaff")), np.float32)
    return np.dstack([img * a[..., None], a]).astype(np.float32)


def dust(img, t, amount, seed=5):
    h, w = img.shape[:2]
    rng = np.random.default_rng(seed)
    layer = np.zeros((h, w), np.float32)
    for x, y, vx, vy, s, ph in rng.uniform(0, 1, (int(60 * amount), 6)):
        px = ((x + (vx - .5) * .03 * t) % 1) * w
        py = ((y - vy * .02 * t) % 1) * h
        cv2.circle(layer, (int(px * 8), int(py * 8)), int((.6 + 2.2 * s) * h / 720 * 8),
                   float((.3 + .7 * np.sin(t * .8 + ph * 6.28) ** 2) * (.5 - .35 * s)), -1, cv2.LINE_AA, 3)
    return img + (blur(layer, h / 720 * 1.6) * .22)[..., None] * np.array([.55, .75, 1], np.float32)


def finish(img, i, g):
    h, w = img.shape[:2]
    if g.get("bloom"):
        img = img + blur(np.clip(img - .55, 0, 4), h * .02) * g["bloom"]
    img = srgb(img * g.get("exposure", 1.0))
    y = luma(img)[..., None]
    img = y + (img - y) * g.get("saturation", 1.0)
    tint = np.array(hex_bgr(g.get("shadows", "#808080")), np.float32) - .5
    warm = np.array(hex_bgr(g.get("highlights", "#808080")), np.float32) - .5
    img = img + tint * (1 - y) ** 2 * .35 + warm * y ** 2 * .35
    k = g.get("contrast", 0)
    img = np.clip(img, 0, 1)
    img = img * (1 - k) + img * img * (3 - 2 * img) * k
    if g.get("vignette"):
        yy, xx = np.ogrid[-1:1:h * 1j, -1:1:w * 1j]
        img = img * (1 - g["vignette"] * np.clip((xx * xx + yy * yy) / 2, 0, 1) ** 1.3)[..., None].astype(np.float32)
    if g.get("grain"):
        n = np.random.default_rng(i).standard_normal((h // 2 + 1, w // 2 + 1)).astype(np.float32)
        img = img + (cv2.resize(n, (w, h)) * g["grain"])[..., None] * (1 - np.abs(2 * y - 1) * .6)
    if g.get("letterbox"):
        bar = max(0, int((h - w / g["letterbox"]) / 2))
        if bar:
            img[:bar] = 0
            img[-bar:] = 0
    return (np.clip(img, 0, 1) * 255 + .5).astype(np.uint8)


def compose(i):
    b, m, t = G["brief"], G["meta"], G["brief"]["transform"]
    W, H, sec = b["output"]["width"], b["output"]["height"], i / b["output"]["fps"]
    cam = camera.pose(t.get("camera") or [], sec, t.get("handheld", 0))
    Mf = np.float32(camera.fg_matrix(cam, m["w"], m["h"], W, H))
    fg = cv2.warpAffine(foreground(i), Mf, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT)
    a = np.clip(fg[..., 3:], 0, 1)
    if "plate" in G:
        p = G["plate"]
        bg = cv2.warpAffine(p, np.float32(camera.bg_matrix(cam, p.shape[1], p.shape[0], W, H)), (W, H),
                            flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        cs = t["environment"].get("contact_shadow")             # {"level", "top"}: sombra da pessoa no encosto, abaixo de top (0..1)
        if cs:
            below = np.clip((np.linspace(0, 1, H, dtype=np.float32)[:, None] - cs["top"]) / .06, 0, 1)
            bg = bg * (1 - cs["level"] * np.clip(blur(a[..., 0], H * .022) * 1.5, 0, 1) * below)[..., None]
        wrap = blur(bg, H * .03) * (blur(1 - a[..., 0], H * .012)[..., None] * a) * t["environment"].get("light_wrap", .35)
        img = np.clip(fg[..., :3], 0, None) + bg * (1 - a) + wrap
    else:
        orig = lin(G["frames"][i].astype(np.float32) / 255)
        img = np.clip(fg[..., :3], 0, None) + cv2.warpAffine(orig, Mf, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE) * (1 - a)
    atm = t.get("atmosphere") or {}
    if atm.get("haze"):
        ramp = np.linspace(.4, 1, H, dtype=np.float32)[:, None, None]
        img = img + np.array(hex_bgr(atm.get("haze_color", "#6080b0")), np.float32) * atm["haze"] * ramp * (1 - a * .8)
    if atm.get("dust"):
        img = dust(img, sec, atm["dust"])
    return finish(img, i, t.get("grade") or {}).tobytes(), Mf.tolist()


def render(brief, job):
    work = job / "work"
    work.mkdir(parents=True, exist_ok=True)
    meta = prepare(brief, work)
    o, t = brief["output"], brief["transform"]
    dur = meta["n"] / o["fps"]
    info = probe(brief["source"])
    track = voice.build_track(brief["source"], bool(info["audio"]) and not brief.get("source_silent"), brief["trim"][0], dur,
                              t.get("audio") or {}, work) if t.get("audio") or info["audio"] else None
    final = job / "final.mp4"
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{o['width']}x{o['height']}", "-r", str(o["fps"]), "-i", "-"]
    if track:
        cmd += ["-i", str(track), "-c:a", "aac", "-b:a", "192k"]
    cmd += ["-vf", "scale=out_color_matrix=bt709:out_range=tv", "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p",
            "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", "-t", f"{dur:.4f}", str(final)]
    enc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)
    mats = []
    # spawn: fork depois das threads do MediaPipe trava os processos filhos
    ctx = multiprocessing.get_context("spawn")
    with ProcessPoolExecutor(os.cpu_count() or 2, mp_context=ctx, initializer=_init, initargs=(work, brief, meta)) as ex:
        for k in range(0, meta["n"], 32):                  # lotes: memoria limitada
            for raw, M in ex.map(compose, range(k, min(k + 32, meta["n"]))):
                enc.stdin.write(raw)
                mats.append(M)
    _, err = enc.communicate()
    if enc.returncode:
        raise AcrtError(err.decode()[-1500:])
    save(job / "render.json", {**meta, "fps": o["fps"], "affine": mats, "final": str(final)})
    return final
