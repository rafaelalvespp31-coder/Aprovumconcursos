"""Gera as texturas PBR ladrilháveis do mundo (fonte única para master e web)."""
import os, sys
from concurrent.futures import ProcessPoolExecutor
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import world_def as D, worldlib as W
from PIL import Image
OUT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "textures"))
JOBS = {"stone": W.tex_limestone, "mortar": W.tex_mortar, "terracotta": W.tex_terracotta, "wood": W.tex_wood, "dirt": W.tex_dirt, "grass": W.tex_grass, "rock": W.tex_rock, "bark": W.tex_bark, "leaf_olive": lambda: W.tex_sprig("olive"), "leaf_cypress": lambda: W.tex_sprig("cypress")}
def run(k):
    d = JOBS[k]()
    for m in ("base", "normal", "orm"): Image.fromarray(d[m]).save(f"{OUT}/{k}_{m}.png")
    return k, d["size_m"], d["base"].shape
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(2) as ex:
        for r in ex.map(run, JOBS): print(*r, flush=True)
