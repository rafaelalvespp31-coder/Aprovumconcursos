"""Identificação tipográfica por comparação de forma, não por palpite.

  fonts.py fetch inter anton bebas-neue --dest fontes/        baixa do registro npm (pacotes @fontsource, licença aberta)
  fonts.py match TRABALHO --at 60 --bbox 200,400,680,120 --text "TEXTO" --fonts fontes/ [--fonts /usr/share/fonts]

Recorte UMA linha de texto, em repouso e sem perspectiva. O texto precisa ser idêntico ao da imagem, com maiúsculas e acentos.
"""
from __future__ import annotations

import argparse
import io
import json
import re
import tarfile
import urllib.request
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from common import Project, contact_sheet, parse_box, save_json
from track import border_color, weights

EXT = {".ttf", ".otf", ".woff", ".woff2", ".ttc"}
SIZE = 220
REG = "https://registry.npmjs.org"


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "font-fetch"}), timeout=60) as r:
        return r.read()


def fetch(names, dest):
    for n in names:
        slug = re.sub(r"[^a-z0-9]+", "-", n.lower()).strip("-")
        got = 0
        for scope in ("@fontsource-variable", "@fontsource"):
            try:
                meta = json.loads(get(f"{REG}/{scope}/{slug}/latest"))
                blob = get(meta["dist"]["tarball"])
            except Exception as e:
                if "404" not in str(e):
                    print(f"{n}: {scope} falhou ({e})")
                continue
            out = dest / slug
            out.mkdir(parents=True, exist_ok=True)
            with tarfile.open(fileobj=io.BytesIO(blob)) as t:
                for m in t.getmembers():
                    name = Path(m.name).name
                    # Só arquivos de fonte latina, gravados pelo nome base: nada do pacote é executado.
                    keep = name.endswith(".woff2") and re.search(r"-latin(-ext)?-", name) and not re.search(r"-(opsz|slnt|wdth|full|standard)-", name)
                    if m.isfile() and (keep or name == "LICENSE"):
                        (out / name).write_bytes(t.extractfile(m).read())
                        got += name != "LICENSE"
            if got:
                break
        print(f"{n}: {got} arquivos em {dest / slug}" if got else f"{n}: não encontrada no Fontsource")


def draw(font, text, tracking=0.0):
    """Máscara do texto. Com tracking, posiciona glifo a glifo mantendo o kerning da fonte."""
    if abs(tracking) < 1e-6:
        x0, y0, x1, y1 = font.getbbox(text)
        im = Image.new("L", (max(1, x1 - x0) + 8, max(1, y1 - y0) + 8))
        ImageDraw.Draw(im).text((4 - x0, 4 - y0), text, font=font, fill=255)
    else:
        size = font.size
        im = Image.new("L", (int(font.getlength(text) + max(0, tracking) * size * len(text) + size * 2), int(size * 2.4)))
        d = ImageDraw.Draw(im)
        for k, ch in enumerate(text):
            d.text((size * 0.5 + font.getlength(text[: k + 1]) - font.getlength(ch) + k * tracking * size, size * 0.4), ch, font=font, fill=255)
    return trim(np.asarray(im, np.float32) / 255)


def trim(m, thr=0.3):
    ys, xs = np.where(m > thr)
    return m[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1] if len(xs) else None


def score(target, m):
    h, w = target.shape
    r = cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA if m.shape[0] > h else cv2.INTER_LINEAR)
    best = 0
    for dx in (-1, 0, 1):
        for dy in (-1, 0, 1):
            q = np.roll(r, (dy, dx), (0, 1))
            best = max(best, float(np.minimum(q, target).sum() / max(np.maximum(q, target).sum(), 1e-6)))
    return best


def refine(target, make, size, track, text):
    """Ajuste fino de tamanho e tracking em escala real, sem esticar o molde para caber na caixa."""
    h, w = target.shape
    pad = 6
    T = np.pad(target, pad)

    def at(s, tr):
        m = draw(make(s), text, tr if abs(tr) > 1e-4 else 1e-5)
        if m is None or m.shape[0] > h + 2 * pad or m.shape[1] > w + 2 * pad:
            return 0.0
        c = np.zeros_like(T)
        y, x = (T.shape[0] - m.shape[0]) // 2, (T.shape[1] - m.shape[1]) // 2
        c[y : y + m.shape[0], x : x + m.shape[1]] = m
        (dx, dy), _ = cv2.phaseCorrelate(c.astype(np.float64), T.astype(np.float64))
        if abs(dx) > pad or abs(dy) > pad:
            dx = dy = 0
        c = cv2.warpAffine(c, np.array([[1, 0, dx], [0, 1, dy]], np.float32), (c.shape[1], c.shape[0]))
        return float(np.minimum(c, T).sum() / max(np.maximum(c, T).sum(), 1e-6))

    best = (at(size, track), size, track)
    for ds, dt in ((0.012, 0.012), (0.004, 0.004), (0.0015, 0.0015)):
        moved = True
        for _ in range(8):
            if not moved:
                break
            moved = False
            _, s0, t0 = best
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    q = (at(s0 * (1 + a * ds), t0 + b * dt), s0 * (1 + a * ds), t0 + b * dt)
                    if q[0] > best[0] + 1e-5:
                        best, moved = q, True
    return best


def variants(path):
    try:
        f = ImageFont.truetype(str(path), SIZE)
    except OSError:
        return
    try:
        axes = f.get_variation_axes()
    except OSError:
        axes = None
    if not axes:
        yield f, " ".join(f.getname()), None
        return
    names = [(a["name"].decode() if isinstance(a["name"], bytes) else a["name"]).lower() for a in axes]
    if "weight" not in names:
        yield f, " ".join(f.getname()), None
        return
    k = names.index("weight")
    for w in range(int(np.ceil(axes[k]["minimum"] / 100) * 100), int(axes[k]["maximum"]) + 1, 100):
        g = ImageFont.truetype(str(path), SIZE)
        ax = [a["default"] for a in axes]
        ax[k] = w
        g.set_variation_by_axes(ax)
        yield g, f"{f.getname()[0]} {w}{' Italic' if 'italic' in Path(path).name.lower() else ''}", ax


def covers(font, text):
    miss = font.getmask("\uffff")
    blank = (miss.size, bytes(miss))
    for ch in set(text) - {" "}:
        g = font.getmask(ch)
        if g.getbbox() is None or (g.size, bytes(g)) == blank:
            return False
    return True


def match(P, a):
    f = P.frame(a.at)
    x, y, w, h = (int(round(v)) for v in parse_box(a.bbox))
    bg, _ = border_color(f, (x, y, w, h))
    # Uma caixa que corta a primeira letra derruba a nota da fonte certa: cresce até o texto caber inteiro.
    for _ in range(12):
        m = weights(f, bg, (x, y, w, h))
        thr = 0.3 * np.percentile(m, 99)
        L, R, T_, B = (bool((e > thr).any()) for e in (m[:, 0], m[:, -1], m[0], m[-1]))
        if not (L or R or T_ or B):
            break
        nx, ny = max(0, x - 6 * L), max(0, y - 6 * T_)
        w, h = min(P.w - nx, w + (x - nx) + 6 * R), min(P.h - ny, h + (y - ny) + 6 * B)
        x, y = nx, ny
    else:
        print("AVISO: há conteúdo encostado na caixa mesmo após ampliá-la. Outro elemento pode estar no recorte.")
    t = trim(np.clip(m / max(np.percentile(m[m > 20], 90) if (m > 20).any() else 1, 1), 0, 1))
    if t is None:
        raise SystemExit("O recorte não contém texto destacado do fundo")
    k = 120 / t.shape[0]
    T = cv2.resize(t, (max(2, round(t.shape[1] * k)), 120), interpolation=cv2.INTER_CUBIC if k > 1 else cv2.INTER_AREA).clip(0, 1)
    files = sorted({p for d in a.fonts for p in ([Path(d)] if Path(d).is_file() else Path(d).rglob("*")) if p.suffix.lower() in EXT})
    if not files:
        raise SystemExit("Nenhuma fonte candidata. Use fonts.py fetch ou aponte uma pasta.")
    res = []
    for p in files:
        for font, label, axes in variants(p):
            if not covers(font, a.text):
                break
            im = draw(font, a.text)
            if im is None:
                continue
            ratio = (T.shape[1] / T.shape[0]) / (im.shape[1] / im.shape[0])
            track = 0.0
            s0 = score(T, im) if 0.8 < ratio < 1.25 else 0
            if len(a.text) > 1 and 0.55 < ratio < 2.2:
                # Resolve o tracking que iguala a largura, sem esticar os glifos.
                goal = T.shape[1] / T.shape[0] * im.shape[0]
                tr = (goal - im.shape[1]) / ((len(a.text) - 1) * font.size)
                if abs(tr) > 0.004:
                    j = draw(font, a.text, tr)
                    s1 = score(T, j) if j is not None else 0
                    if s1 > s0 + 0.003:
                        s0, track, im = s1, tr, j
            res.append({"score": s0, "font": label, "file": str(p), "axes": axes, "tracking_em": track, "size_px": font.size * t.shape[0] / im.shape[0], "_im": im})
    if not res:
        raise SystemExit("Nenhuma candidata tem todos os caracteres do texto")
    res.sort(key=lambda r: -r["score"])
    top, seen = [], set()
    for r in res:
        if r["font"] not in seen:
            seen.add(r["font"])
            top.append(r)
    top = top[: a.top]
    for r in top[:4]:
        def make(s, r=r):
            f_ = ImageFont.truetype(r["file"], s)
            if r["axes"]:
                f_.set_variation_by_axes(r["axes"])
            return f_
        sc, size, tr = refine(t, make, r["size_px"], r["tracking_em"], a.text)
        if sc > 0.5:
            r["score"], r["size_px"], r["tracking_em"] = sc, size, tr
            r["_im"] = draw(make(SIZE), a.text, tr)
    top.sort(key=lambda r: -r["score"])
    white = lambda m: cv2.cvtColor((255 - np.clip(m, 0, 1) * 255).astype(np.uint8), cv2.COLOR_GRAY2BGR)
    size = (T.shape[1], T.shape[0])
    tiles = [("REFERENCIA", white(T))] + [(f"{r['score']:.3f} {r['font']}", white(cv2.resize(r["_im"], size, interpolation=cv2.INTER_AREA))) for r in top]
    img = contact_sheet(tiles, P.sheets / f"font_{a.name}.png", cols=2, cell_w=600)
    for r in top:
        del r["_im"]
    lead = top[0]["score"] - (top[1]["score"] if len(top) > 1 else 0)
    verdict = "correspondência forte" if top[0]["score"] > 0.9 else "parecida, mas não idêntica" if top[0]["score"] > 0.8 else "nenhuma candidata serve: amplie a lista"
    save_json(P.analysis / "fonts" / f"{a.name}.json", {"name": a.name, "text": a.text, "at": a.at, "bbox": [x, y, w, h], "verdict": verdict, "lead": lead, "candidates": top})
    print(f"{verdict} ({len(files)} arquivos testados)")
    for r in top:
        print(f"  {r['score']:.3f}  {r['font']:34} tamanho {r['size_px']:.1f}px  tracking {r['tracking_em']:+.3f}em")
    print(f"Confira a olho antes de aceitar: {img}")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    f = sp.add_parser("fetch")
    f.add_argument("names", nargs="+")
    f.add_argument("--dest", type=Path, required=True)
    m = sp.add_parser("match")
    m.add_argument("project")
    m.add_argument("--at", type=int, required=True)
    m.add_argument("--bbox", required=True)
    m.add_argument("--text", required=True)
    m.add_argument("--fonts", action="append", required=True)
    m.add_argument("--name", default="texto")
    m.add_argument("--top", type=int, default=7)
    a = ap.parse_args()
    fetch(a.names, a.dest) if a.cmd == "fetch" else match(Project(a.project), a)


if __name__ == "__main__":
    main()
