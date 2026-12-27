"""Inspeção técnica de renders (PNG/EXR/JPG): um arquivo ou uma pasta de sequência.

  a3d inspect_render.py still.png
  a3d inspect_render.py renders/frames/shot01 --start 1 --end 120 --sheet prancha.png
Mede defeitos objetivos. NÃO substitui olhar a imagem: abra o arquivo (ou a prancha) antes de aprovar.
Saída 1 se houver erro.
"""
import argparse
import glob
import json
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.realpath(__file__)))
import bpy
import numpy as np
import common as A

EXT = (".png", ".exr", ".jpg", ".jpeg", ".tif", ".tiff")


def load(path):
    im = bpy.data.images.load(path, check_existing=False)
    if not path.lower().endswith(".exr"):
        im.colorspace_settings.name = "Non-Color"       # valores de exibição; sem isso PNG 16 bits vira linear
    if not im.has_data and not len(im.pixels):
        raise ValueError("imagem ilegível")
    w, h, c = im.size[0], im.size[1], im.channels; px = np.empty(w * h * c, np.float32); im.pixels.foreach_get(px)
    bpy.data.images.remove(im); px = px.reshape(h, w, c)
    return px[..., :3] if c >= 3 else np.repeat(px[..., :1], 3, 2)


def box3(x):
    p = np.pad(x, 1, mode="edge"); return sum(p[1 + i:p.shape[0] - 1 + i, 1 + j:p.shape[1] - 1 + j] for i in (-1, 0, 1) for j in (-1, 0, 1)) / 9


def analyse(px, exr):
    out, bad = {}, []
    if not np.isfinite(px).all(): bad.append(("erro", "pixels NaN/infinitos")); px = np.nan_to_num(px)
    L = px @ np.array([0.2126, 0.7152, 0.0722], np.float32); hi = 1.0 if exr else 0.995
    out.update(resolucao=[px.shape[1], px.shape[0]], media=round(float(L.mean()), 4), desvio=round(float(L.std()), 4),
               estourado_pct=round(float((px.min(2) >= hi).mean() * 100), 2), preto_pct=round(float((px.max(2) <= 0.004).mean() * 100), 2))
    if out["desvio"] < 0.004: bad.append(("erro", "imagem lisa/vazia (sem variação)"))
    elif out["media"] < 0.01: bad.append(("aviso", "imagem quase preta"))
    if out["estourado_pct"] > 4: bad.append(("aviso", f"{out['estourado_pct']}% de área estourada"))
    if out["preto_pct"] > 45: bad.append(("aviso", f"{out['preto_pct']}% em preto absoluto"))
    # ruído: resíduo de alta frequência nas regiões mais lisas
    res = L - box3(L); act = box3(np.abs(res)); flat = act <= np.quantile(act, 0.35)
    out["ruido_sigma"] = round(float(1.4826 * np.median(np.abs(res[flat]))), 5)
    if out["ruido_sigma"] > 0.012: bad.append(("aviso", "ruído visível em áreas lisas: mais amostras ou denoise"))
    ff = (res > 0.35) & (res > 10 * box3(act)); out["fireflies"] = int(ff.sum())
    if out["fireflies"] > px.shape[0] * px.shape[1] * 2e-5: bad.append(("aviso", f"{out['fireflies']} pixels isolados (fireflies)"))
    out["nitidez"] = round(float(np.quantile(np.abs(res), 0.99)), 4)
    if out["nitidez"] < 0.006: bad.append(("aviso", "sem detalhe fino em nenhum lugar: foco errado ou denoise excessivo"))
    return out, bad, L


def sheet(items, path, cols=4, width=480):
    tiles = []
    for p in items:
        px = load(p)
        if p.lower().endswith(".exr"): px = np.clip(px, 0, 1) ** (1 / 2.2)
        s = max(px.shape[1] // width, 1); h, w = px.shape[0] // s * s, px.shape[1] // s * s
        tiles.append(px[:h, :w].reshape(h // s, s, w // s, s, 3).mean((1, 3)))
    h, w = tiles[0].shape[:2]; rows = -(-len(tiles) // cols); cv = np.full((rows * (h + 6), cols * (w + 6), 4), 0.12, np.float32); cv[..., 3] = 1
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols); y = (rows - 1 - r) * (h + 6) + 3; cv[y:y + h, c * (w + 6) + 3:c * (w + 6) + 3 + w, :3] = np.clip(t, 0, 1)
    im = bpy.data.images.new("sheet", cv.shape[1], cv.shape[0]); im.pixels.foreach_set(cv.ravel()); im.filepath_raw = os.path.abspath(path); im.file_format = "PNG"; im.save()


def main():
    ap = argparse.ArgumentParser(prog="inspect_render.py"); ap.add_argument("path"); ap.add_argument("--start", type=int); ap.add_argument("--end", type=int)
    ap.add_argument("--sheet"); ap.add_argument("--tiles", type=int, default=12); ap.add_argument("--json"); a = ap.parse_args(A.cli_args())
    p = os.path.abspath(a.path); probs, rep = [], {"alvo": p}
    if not os.path.exists(p): raise SystemExit(f"ERRO: não existe: {p}")
    if os.path.isfile(p):
        m, b, _ = analyse(load(p), p.endswith(".exr")); rep["metricas"] = m; probs = [(l, os.path.basename(p), t) for l, t in b]
        if a.sheet: sheet([p], a.sheet, 1, 1280)
    else:
        num = {}
        for f in glob.glob(p + "/*"):
            k = re.search(r"(\d+)\.\w+$", f)
            if f.lower().endswith(EXT) and ".part" not in f and k: num[int(k[1])] = f
        if not num: raise SystemExit("ERRO: nenhuma imagem numerada na pasta")
        f0, f1 = a.start or min(num), a.end or max(num); miss = [i for i in range(f0, f1 + 1) if i not in num]
        if miss: probs.append(("erro", "sequência", f"quadros ausentes: {miss[:20]}{'...' if len(miss) > 20 else ''} (total {len(miss)})"))
        ms, prev, keys = {}, None, sorted(k for k in num if f0 <= k <= f1)
        for k in keys:
            try: m, b, L = analyse(load(num[k]), num[k].endswith(".exr"))
            except (RuntimeError, ValueError) as e: probs.append(("erro", f"quadro {k}", f"ilegível: {e}")); continue
            m["dif"] = round(float(np.abs(L - prev).mean()), 5) if prev is not None and prev.shape == L.shape else None
            probs += [(l, f"quadro {k}", t) for l, t in b]; ms[k] = m; prev = L
        if len({tuple(m["resolucao"]) for m in ms.values()}) > 1: probs.append(("erro", "sequência", "resoluções diferentes entre quadros"))
        d = np.array([m["dif"] for m in ms.values() if m["dif"] is not None]); mu = np.array([m["media"] for m in ms.values()])
        if len(d) > 4:
            dup = [k for k, m in ms.items() if m["dif"] == 0]
            if dup: probs.append(("aviso", "sequência", f"quadros idênticos ao anterior: {dup[:10]}"))
            loc = np.array([np.median(d[max(0, i - 4):i + 5]) for i in range(len(d))]); sp = [keys[i + 1] for i in np.where(d > 2.5 * loc + 0.002)[0]]
            if sp: probs.append(("aviso", "sequência", f"saltos visuais em {sp[:10]} (corte, pop ou quadro defeituoso)"))
            fl = np.abs(mu[2:] - 2 * mu[1:-1] + mu[:-2]); rep["cintilacao_max"] = round(float(fl.max()), 5)
            if fl.max() > 0.01: probs.append(("aviso", "sequência", f"cintilação de luminância perto do quadro {keys[int(fl.argmax()) + 1]}"))
        rep.update(quadros=len(ms), intervalo=[f0, f1], resolucao=next(iter(ms.values()))["resolucao"], media=[round(float(mu.min()), 4), round(float(mu.max()), 4)],
                   ruido_sigma_max=max(m["ruido_sigma"] for m in ms.values()), estourado_pct_max=max(m["estourado_pct"] for m in ms.values()))
        if a.json: rep["por_quadro"] = ms
        if a.sheet: sheet([num[keys[i]] for i in np.unique(np.linspace(0, len(keys) - 1, min(a.tiles, len(keys))).round().astype(int))], a.sheet)
    if a.sheet: rep["prancha"] = os.path.abspath(a.sheet)
    seen = {}
    for l, w, t in probs: seen.setdefault((l, re.sub(r"[\d.]+", "#", t)), []).append((w, t))
    for (l, _), v in seen.items(): print(f"[{l.upper()}] {v[0][0]}: {v[0][1]}" + (f"  (+{len(v)-1} quadros)" if len(v) > 1 else ""))
    rep["problemas"] = [{"nivel": l, "onde": w, "mensagem": t} for l, w, t in probs]
    print(json.dumps({k: v for k, v in rep.items() if k not in ("problemas", "por_quadro")}, ensure_ascii=False)); print("Próximo passo obrigatório: abrir a imagem/prancha e julgar visualmente.")
    if a.json: json.dump(rep, open(a.json, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sys.exit(any(l == "erro" for l, *_ in probs))


main()
