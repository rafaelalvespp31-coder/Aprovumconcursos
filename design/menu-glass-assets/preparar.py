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
# Máscara do vidro: faixa com bordas dissolvidas (mesma geometria e proporção das artes de vidro: 824 x 230 px)
def ss(x): x = np.clip(x, 0, 1); return x * x * (3 - 2 * x)
for lado in ("esquerdo", "direito"):
    h, w = 230, 824; y = np.arange(h)[:, None]; x = np.arange(w)[None, :]
    vert = ss((y - 12) / 46) * ss((h - 12 - y) / 46)
    ext = ss(x / 170); inter = ss((w - x) / 70)
    al = vert * ext * inter
    if lado == "direito": al = al[:, ::-1]
    out = np.zeros((h, w, 4), float); out[..., :3] = 255; out[..., 3] = al * 255; salvar(out, f"vidro/mascara_{lado}.webp")
# Botão central: a arte traz o brilho vermelho embutido nas laterais; fica só o disco com aro (corte circular), o brilho é feito em CSS
for f in ("botao_central_completo", "aro_metalico_e_contorno"):
    a = np.array(Image.open(os.path.join(AQUI, f"04_BOTAO_CENTRAL/{f}.png")).convert("RGBA")).astype(float)
    h, w = a.shape[:2]; y, x = np.mgrid[0:h, 0:w]; r = np.hypot(x - w * 0.505, y - h * 0.5)
    a[..., 3] *= np.clip((139 - r) / 4, 0, 1)
    salvar(a, f"botao/{f}.webp")
