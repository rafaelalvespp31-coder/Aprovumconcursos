"""ASSET RECONSTRUCTION. Extrai ou vetoriza elementos da referência preservando forma e cor.

  assets.py palette TRABALHO --at 10,60,120 [-k 6]            cores dominantes, com a área de cada uma
  assets.py cutout  TRABALHO --at 60 --bbox x,y,w,h --name logo       PNG com transparência (fundo liso)
  assets.py vector  TRABALHO --at 60 --bbox x,y,w,h --name logo       SVG por contorno subpixel, uma cor por camada
  assets.py plate   TRABALHO --from 0 --to 80 --name fundo            fundo limpo, sem os elementos que passam
"""
from __future__ import annotations

import argparse

import cv2
import numpy as np
from skimage.measure import approximate_polygon, find_contours

from common import Project, parse_box, save_json
from track import border_color

hexc = lambda bgr: "#%02x%02x%02x" % tuple(int(np.clip(round(float(v)), 0, 255)) for v in bgr[::-1])


def quantize(px, k):
    lab = cv2.cvtColor((px.reshape(-1, 1, 3) / 255).astype(np.float32), cv2.COLOR_BGR2LAB).reshape(-1, 3)
    k = min(k, len(np.unique(px.astype(np.uint8), axis=0)))
    cv2.setRNGSeed(1)
    _, l, c = cv2.kmeans(lab, k, None, (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_MAX_ITER, 60, 0.1), 4, cv2.KMEANS_PP_CENTERS)
    l = l.ravel()
    # Funde tons indistinguíveis e usa a mediana real, não o centro: evita cor que não existe na imagem.
    merged = []
    for i in np.argsort(-np.bincount(l, minlength=k)):
        if not (l == i).any():
            continue
        j = next((m for m in merged if np.linalg.norm(m["lab"] - c[i]) < 5), None)
        if j:
            j["idx"].append(i)
        else:
            merged.append({"lab": c[i], "idx": [i]})
    return [(np.median(px[np.isin(l, m["idx"])], axis=0), float(np.isin(l, m["idx"]).mean())) for m in merged]


def palette(P, a):
    res = []
    for i in (int(v) for v in a.at.split(",")):
        f = P.frame(i, 400).reshape(-1, 3).astype(np.float32)
        cols = [{"hex": hexc(c), "share": s} for c, s in quantize(f, a.k)]
        res.append({"frame": i, "colors": cols})
        print(f"q{i}: " + "  ".join(f"{c['hex']} {c['share']:.0%}" for c in cols))
    save_json(P.analysis / "palette.json", res)


def crop(P, a):
    f = P.frame(a.at)
    x, y, w, h = (int(round(v)) for v in parse_box(a.bbox))
    x, y = max(x, 0), max(y, 0)
    bg, spread = border_color(f, (x, y, w, h))
    if spread > 14:
        raise SystemExit(f"O fundo em volta varia (desvio {spread:.0f}). Extração automática deixaria halo: escolha um quadro com fundo liso, obtenha o fundo com 'plate' ou recrie o elemento.")
    return f[y : y + h, x : x + w].astype(np.float32), bg, (x, y, w, h)


def matte(p, bg):
    """Alfa e cor sem o fundo: resolve C = a·F + (1-a)·B tomando F do interior mais próximo."""
    d = np.linalg.norm(p - bg, axis=2)
    solid = d > 0.75 * cv2.dilate(d.astype(np.float32), np.ones((5, 5), np.uint8))
    solid &= d > 18
    if not solid.any():
        raise SystemExit("O elemento não se destaca do fundo")
    core = cv2.erode(solid.astype(np.uint8), np.ones((3, 3), np.uint8))
    core = core if core.sum() > 0.1 * solid.sum() else solid.astype(np.uint8)
    _, lab = cv2.distanceTransformWithLabels(1 - core, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
    ys, xs = np.where(core > 0)
    F = p[core > 0][np.argsort(lab[ys, xs])][np.clip(lab - 1, 0, len(ys) - 1)]
    v = F - bg
    al = np.clip(((p - bg) * v).sum(2) / np.maximum((v * v).sum(2), 1), 0, 1)
    al[d < 6] = 0
    al[core > 0] = 1
    return al, F


def cutout(P, a):
    p, bg, box = crop(P, a)
    al, F = matte(p, bg)
    out = P.root / "assets" / f"{a.name}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out), np.dstack([np.where(al[..., None] >= 1, p, F), al * 255]).round().clip(0, 255).astype(np.uint8))
    err = np.abs(al[..., None] * np.where(al[..., None] >= 1, p, F) + (1 - al[..., None]) * bg - p).mean()
    print(f"{out}  {box[2]}x{box[3]} em ({box[0]},{box[1]})  erro ao recompor: {err:.2f}/255")
    if err > 3:
        print("AVISO: erro alto; há sombra, brilho ou transparência real. Trate esses efeitos como camadas próprias.")


def vector(P, a):
    p, bg, box = crop(P, a)
    al, F = matte(p, bg)
    h, w = al.shape
    fills = quantize(p[al > 0.98], a.k)
    fills = [c for c, s in fills if s > 0.01]
    d = np.stack([np.linalg.norm(F - c, axis=2) for c in fills])
    own = d.argmin(0)
    paths, pts = [], 0
    for k, c in enumerate(fills):
        m = al * (own == k)
        if len(fills) > 1:
            m = cv2.GaussianBlur(m.astype(np.float32), (0, 0), 0.6)
        D = ""
        # Margem para fechar o contorno de quem encosta na caixa.
        for ct in find_contours(np.pad(m, 1), 0.5):
            if len(ct) < 6:
                continue
            q = approximate_polygon(ct, a.tolerance) - 0.5
            pts += len(q)
            D += "M" + "L".join(f"{x:.2f},{y:.2f}" for y, x in q[:-1]) + "Z"
        if D:
            paths.append(f'<path fill="{hexc(c)}" fill-rule="evenodd" d="{D}"/>')
    out = P.root / "assets" / f"{a.name}.svg"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">\n' + "\n".join(paths) + "\n</svg>\n", "utf-8")
    print(f"{out}  {len(paths)} cor(es), {pts} pontos, origem ({box[0]},{box[1]})")
    if len(fills) >= a.k:
        print("AVISO: há mais cores do que camadas; gradiente ou textura não vetoriza bem. Considere cutout ou recriação.")


def plate(P, a):
    end = P.n - 1 if a.to is None else a.to
    ids = np.unique(np.linspace(a.start, end, min(41, end - a.start + 1)).round().astype(int))
    S = np.stack([P.frame(int(i)) for i in ids])
    med = np.median(S, axis=0).astype(np.uint8)
    agree = (np.abs(S.astype(np.int16) - med).max(axis=3) < 12).mean(axis=0)
    out = P.root / "assets" / f"{a.name}.png"
    out.parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(out), med)
    print(f"{out}  {len(ids)} quadros combinados · área confiável: {(agree > 0.55).mean():.0%}")
    if (agree <= 0.55).mean() > 0.01:
        cv2.imwrite(str(out.with_name(f"{a.name}_incerto.png")), ((agree <= 0.55) * 255).astype(np.uint8))
        print(f"  Onde ficou incerto: {a.name}_incerto.png (o fundo nunca aparece limpo ou a câmera se move)")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    for n in ("palette", "cutout", "vector", "plate"):
        s = sp.add_parser(n)
        s.add_argument("project")
        if n == "plate":
            s.add_argument("--from", dest="start", type=int, default=0)
            s.add_argument("--to", type=int)
        else:
            s.add_argument("--at", required=True, type=str if n == "palette" else int)
        if n in ("cutout", "vector"):
            s.add_argument("--bbox", required=True)
        if n != "palette":
            s.add_argument("--name", required=True)
        if n in ("palette", "vector"):
            s.add_argument("-k", type=int, default=6)
        if n == "vector":
            s.add_argument("--tolerance", type=float, default=0.25, help="desvio máximo do contorno, em px")
    a = ap.parse_args()
    {"palette": palette, "cutout": cutout, "vector": vector, "plate": plate}[a.cmd](Project(a.project), a)


if __name__ == "__main__":
    main()
