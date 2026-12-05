"""Gera os assets otimizados do menu glass em public/menu/glass a partir das artes originais (intactas) desta pasta.
Ícones, rótulos e separadores vêm com o "borrão de vidro" cinza embutido; aqui só o branco do desenho é mantido
(alfa = quanto o pixel é claro), para o vidro ser feito de verdade com backdrop-filter. As artes de vidro viram
máscaras (alfa reforçado) que dão o formato com bordas dissolvidas ao desfoque."""
import os, cv2, numpy as np
from PIL import Image
AQUI = os.path.dirname(os.path.abspath(__file__)); DST = os.path.join(AQUI, "../../public/menu/glass")
def salvar(arr, rel):
    o = os.path.join(DST, rel); os.makedirs(os.path.dirname(o), exist_ok=True)
    Image.fromarray(arr.clip(0, 255).astype(np.uint8), "RGBA").save(o, "WEBP", quality=92, alpha_quality=100, method=6)
def branco(path, lo=150, hi=235):
    a = np.array(Image.open(path).convert("RGBA")).astype(float); lum = a[..., :3].mean(2)
    al = np.clip((lum - lo) / (hi - lo), 0, 1) * (a[..., 3] / 255)
    out = np.zeros(a.shape, float); out[..., :3] = 255; out[..., 3] = al * 255; return out
for pasta, dst in (("02_ICONES", "icones"), ("03_TEXTOS", "textos")):
    for f in os.listdir(os.path.join(AQUI, pasta)): salvar(branco(os.path.join(AQUI, pasta, f)), f"{dst}/{f[:-4]}.webp")
for f in os.listdir(os.path.join(AQUI, "07_SEPARADORES")): salvar(branco(os.path.join(AQUI, "07_SEPARADORES", f), 120, 200), f"separadores/{f[:-4]}.webp")
