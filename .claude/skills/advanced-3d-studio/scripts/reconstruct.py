"""Motor de reconstrução imagem -> mundo: adaptadores, calibração de câmera por geometria e rastreio de proveniência.

  python reconstruct.py status [--json]                       o que existe NESTA máquina, etapa por etapa, e como instalar o resto
  python reconstruct.py calibrate linhas.json --out cam.json  câmera (foco, orientação, altura) a partir de linhas da foto + uma medida conhecida
  python reconstruct.py ground cam.json 812,640 1020,655      pixels no chão -> posição em metros
  python reconstruct.py run ETAPA --provider P --input X --out DIR [--prompt "..."]
  python reconstruct.py provenance mundo.json                 confere que todo objeto declara observado | inferido | gerado

Nenhum adaptador simula resultado: sem o modelo, sai com código 69 e diz o que falta. Não precisa de Blender.
"""
import argparse, importlib.util as iu, json, math, os, shutil, subprocess, sys
import numpy as np

mod = lambda *n: all(iu.find_spec(x) is not None for x in n)
def need_mod(*n): return lambda: (mod(*n), "pacotes Python: " + ", ".join(x for x in n if iu.find_spec(x) is None))
def need_cmd(*n): return lambda: (any(shutil.which(x) for x in n), "comando ausente: " + " ou ".join(n))
def need_dir(env, f): return lambda: (bool(os.environ.get(env)) and os.path.exists(os.path.join(os.environ[env], f)), f"defina {env} apontando para o repositório clonado (precisa conter {f})")
def session(what): return lambda: (None, what)
HF = "pip install transformers torch pillow  (baixa pesos de huggingface.co no primeiro uso)"

# etapa -> [(provedor, checagem, licença/observação, instalação)]
P = {
 "segmentation": [("sam", need_mod("transformers", "torch"), "SAM 2, Apache-2.0", HF), ("rembg", need_mod("rembg"), "só objeto principal x fundo, MIT", "pip install rembg"), ("vision", session("o próprio Claude, olhando a imagem com Read e anotando polígonos"), "sem instalação", "")],
 "identification": [("grounding-dino", need_mod("transformers", "torch"), "Apache-2.0; detecção por texto", HF), ("vision", session("o próprio Claude identifica objetos, materiais e medidas prováveis"), "sem instalação", "")],
 "depth": [("depth-anything-v2", need_mod("transformers", "torch"), "modelo Small: Apache-2.0; Base/Large: CC-BY-NC", HF), ("calibrate", lambda: (True, ""), "geometria exata para pontos no chão e em planos conhecidos", "incluído")],
 "geometry": [("triposr", need_dir("TRIPOSR_DIR", "run.py"), "MIT; um objeto por imagem", "clone github.com/VAST-AI-Research/TripoSR e siga o README"), ("blender-modeling", lambda: (True, ""), "modelagem por objeto com as medidas calibradas (rota padrão, malha limpa)", "incluído"), ("runway-3d", session("ferramenta MCP generate_3d_model, se conectada; consome créditos: peça confirmação antes"), "serviço externo pago", "")],
 "multiview": [("colmap", need_cmd("colmap"), "BSD; 20+ fotos com sobreposição", "https://colmap.github.io/install.html"), ("splatfacto", need_cmd("ns-train"), "nerfstudio, Apache-2.0; gaussian splatting, exige CUDA", "https://docs.nerf.studio/quickstart/installation.html")],
 "materials": [("material-presets", lambda: (True, ""), "PBR por classe de material, ajustado contra a foto", "incluído")],
 "lighting": [("sun-sky", lambda: (True, ""), "sol pelo ângulo das sombras + céu físico; painéis por reflexos visíveis", "incluído")],
 "expansion": [("procedural", lambda: (True, ""), "extensão com a mesma gramática construtiva; sempre marcada como gerada", "incluído")],
}
def rows():
    for st, L in P.items():
        for n, chk, lic, ins in L: ok, why = chk(); yield {"etapa": st, "provedor": n, "estado": "disponível" if ok else "na sessão" if ok is None else "ausente", "detalhe": why if not ok else "", "nota": lic, "instalar": "" if ok is not False else ins}
def die(m, c=69): print("reconstruct: " + m, file=sys.stderr); sys.exit(c)

# ------------------------------------------------------------------ calibração por pontos de fuga
def calibrate(d):
    """d = {size:[w,h], x:[[x0,y0,x1,y1],...], y:[[...]], vertical?:[[...]], known:{base:[u,v], top:[u,v], height: metros}}
    Linhas x e y: arestas paralelas a duas direções horizontais perpendiculares. Mundo: Z para cima, câmera em (0,0,altura)."""
    w, h = d["size"]; pp = np.array(d.get("principal", [w / 2, h / 2]), float); s = max(w, h)
    def vp(L):
        if len(L) < 2: die("são precisas ao menos 2 linhas por direção", 65)
        A = []
        for x0, y0, x1, y1 in L: n = np.cross([(x0 - pp[0]) / s, (y0 - pp[1]) / s, 1], [(x1 - pp[0]) / s, (y1 - pp[1]) / s, 1]); A.append(n / np.linalg.norm(n[:2]))
        v = np.linalg.svd(np.array(A))[2][-1]; return v, float(np.abs(np.array(A) @ (v / np.linalg.norm(v))).max())
    vx, ex = vp(d["x"]); vy, ey = vp(d["y"])
    if "focal_px" in d: f = d["focal_px"] / s
    else:
        if abs(vx[2]) < 1e-6 or abs(vy[2]) < 1e-6: die("um ponto de fuga está no infinito (vista frontal): informe focal_px", 65)
        f2 = -(vx[0] * vy[0] + vx[1] * vy[1]) / (vx[2] * vy[2])
        if f2 <= 0: die("linhas incompatíveis com duas direções perpendiculares (f² negativo); revise as marcações", 65)
        f = math.sqrt(f2)
    ray = lambda v: np.array([v[0] / f, v[1] / f, v[2]]) / np.linalg.norm([v[0] / f, v[1] / f, v[2]])        # eixos da câmera: x direita, y para baixo, z frente
    X, Y = ray(vx), ray(vy); Y = Y - X * (X @ Y); Y /= np.linalg.norm(Y); Z = np.cross(X, Y)
    if Z[1] > 0: Y, Z = -Y, -Z                                                                               # Z do mundo aponta para cima na imagem
    R = np.stack([X, Y, Z]); fpx = f * s; cam = {"size": [w, h], "focal_px": fpx, "principal": pp.tolist(), "R_cam_to_world": R.tolist(), "height": 1.0, "lens_mm_36": fpx / w * 36, "residual": max(ex, ey), "scale": "arbitrária: altura da câmera = 1"}
    k = d.get("known")
    if k:
        b = to_ground(cam, *k["base"])
        if b is None: die("a base da medida conhecida está acima do horizonte", 65)
        r = R @ np.array([(k["top"][0] - pp[0]) / fpx, (k["top"][1] - pp[1]) / fpx, 1]); u = b[:2] @ r[:2] / (r[:2] @ r[:2]); t = 1 + u * r[2]
        if t <= 0: die("medida conhecida inconsistente (topo abaixo do chão)", 65)
        cam["height"] = k["height"] / t; cam["scale"] = f"métrica, por {k.get('what', 'medida conhecida')} = {k['height']} m"
    fw = R @ np.array([0, 0, 1.]); cam["pitch_deg"] = math.degrees(math.asin(fw[2])); up = R @ np.array([0, -1., 0]); right = R @ np.array([1., 0, 0]); cam["blender_matrix"] = np.vstack([np.c_[right, up, -fw, [0, 0, cam["height"]]], [0, 0, 0, 1]]).tolist(); return cam
def to_ground(cam, u, v):
    r = np.array(cam["R_cam_to_world"]) @ np.array([(u - cam["principal"][0]) / cam["focal_px"], (v - cam["principal"][1]) / cam["focal_px"], 1])
    return None if r[2] >= -1e-6 else np.array([0, 0, cam["height"]]) + r * (-cam["height"] / r[2])

# ------------------------------------------------------------------ execução real dos provedores
def run(a):
    L = P.get(a.stage) or die(f"etapa desconhecida: {a.stage}; use {', '.join(P)}", 64); e = [x for x in L if x[0] == a.provider] or die(f"{a.stage} não tem o provedor {a.provider}; use {', '.join(x[0] for x in L)}", 64)
    ok, why = e[0][1]()
    if ok is None: die(f"{a.provider} roda na sessão do Claude, não por este script: {why}")
    if not ok: die(f"{a.provider} indisponível. Falta {why}. Instalação: {e[0][3]}\nNenhum resultado foi gerado.")
    if e[0][3] == "incluído": die(f"{a.provider} já faz parte da skill; siga workflows/image-to-world.md (não é um modelo a executar)")
    if not os.path.exists(a.input): die(f"entrada não encontrada: {a.input}", 66)
    os.makedirs(a.out, exist_ok=True); sh = lambda *c: subprocess.run([str(x) for x in c], check=True); j = lambda f: os.path.join(a.out, f)
    if a.provider == "depth-anything-v2":
        from transformers import pipeline; from PIL import Image
        r = pipeline("depth-estimation", model="depth-anything/Depth-Anything-V2-Small-hf")(Image.open(a.input).convert("RGB")); np.save(j("depth.npy"), r["predicted_depth"].squeeze().cpu().numpy()); r["depth"].save(j("depth.png")); print("profundidade RELATIVA (inversa, sem metros): use só como guia; a escala vem de `calibrate`")
    elif a.provider == "sam":
        from transformers import pipeline; from PIL import Image
        r = pipeline("mask-generation", model="facebook/sam2.1-hiera-large")(Image.open(a.input).convert("RGB"), points_per_batch=32); [Image.fromarray((np.asarray(m) * 255).astype(np.uint8)).save(j(f"mask_{i:03d}.png")) for i, m in enumerate(r["masks"])]; print(len(r["masks"]), "máscaras")
    elif a.provider == "rembg":
        from rembg import remove; from PIL import Image
        remove(Image.open(a.input)).save(j("cutout.png"))
    elif a.provider == "grounding-dino":
        from transformers import pipeline; from PIL import Image
        if not a.prompt: die("informe --prompt com os rótulos separados por vírgula", 64)
        r = pipeline("zero-shot-object-detection", model="IDEA-Research/grounding-dino-base")(Image.open(a.input).convert("RGB"), candidate_labels=[x.strip().rstrip(".") + "." for x in a.prompt.split(",")]); json.dump(r, open(j("detections.json"), "w"), indent=1); print(len(r), "detecções")
    elif a.provider == "triposr": sh(sys.executable, os.path.join(os.environ["TRIPOSR_DIR"], "run.py"), os.path.abspath(a.input), "--output-dir", os.path.abspath(a.out))
    elif a.provider == "colmap":
        db = j("db.db"); os.makedirs(j("sparse"), exist_ok=True); sh("colmap", "feature_extractor", "--database_path", db, "--image_path", a.input); sh("colmap", "exhaustive_matcher", "--database_path", db); sh("colmap", "mapper", "--database_path", db, "--image_path", a.input, "--output_path", j("sparse"))
        if not os.path.exists(j("sparse/0")): die("COLMAP não registrou as fotos: aumente a sobreposição", 1)
    elif a.provider == "splatfacto": sh("ns-process-data", "images", "--data", a.input, "--output-dir", j("data")); sh("ns-train", "splatfacto", "--data", j("data"), "--output-dir", j("train"))
    made = sum(len(f) for _, _, f in os.walk(a.out)); sys.exit(0 if made else die("o provedor terminou sem gravar arquivos", 1))

def provenance(path):
    """{objects:[{id, provenance: observed|inferred|generated, evidence, regions?:{traseira:'inferred'}}]}"""
    d = json.load(open(path)); O = d.get("objects", []); bad = [] if O else ["nenhum objeto declarado"]
    for o in O:
        k, i = o.get("provenance"), o.get("id", "?")
        if k not in ("observed", "inferred", "generated"): bad.append(f"{i}: provenance ausente ou inválida")
        elif k != "generated" and not o.get("evidence"): bad.append(f"{i}: falta evidence (onde aparece na imagem ou por que foi inferido)")
        if k == "observed" and not o.get("regions"): bad.append(f"{i}: declare regions, ao menos o lado que a foto não mostra")
    n = {k: sum(o.get("provenance") == k for o in O) for k in ("observed", "inferred", "generated")}; print(json.dumps(n)); [print("ERRO", b) for b in bad]; return 1 if bad else 0

def main():
    ap = argparse.ArgumentParser(prog="reconstruct.py", description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); sp = ap.add_subparsers(dest="cmd", required=True)
    s = sp.add_parser("status"); s.add_argument("--json", action="store_true"); s = sp.add_parser("calibrate"); s.add_argument("lines"); s.add_argument("--out"); s = sp.add_parser("ground"); s.add_argument("cam"); s.add_argument("px", nargs="+"); s = sp.add_parser("provenance"); s.add_argument("world")
    s = sp.add_parser("run"); s.add_argument("stage"); s.add_argument("--provider", required=True); s.add_argument("--input", required=True); s.add_argument("--out", required=True); s.add_argument("--prompt"); a = ap.parse_args()
    if a.cmd == "status":
        R = list(rows())
        if a.json: print(json.dumps(R, ensure_ascii=False, indent=1))
        else:
            for r in R: print(f"{r['etapa']:<15}{r['provedor']:<19}{r['estado']:<12}{r['detalhe'] or r['nota']}" + (f"\n{'':<34}instalar: {r['instalar']}" if r["instalar"] else ""))
    elif a.cmd == "calibrate":
        c = calibrate(json.load(open(a.lines))); t = json.dumps(c, indent=1, ensure_ascii=False); print(t)
        if a.out: open(a.out, "w").write(t)
    elif a.cmd == "ground":
        c = json.load(open(a.cam))
        for p in a.px: q = to_ground(c, *map(float, p.split(","))); print(p, "acima do horizonte" if q is None else np.round(q, 3).tolist())
    elif a.cmd == "provenance": sys.exit(provenance(a.world))
    else: run(a)
if __name__ == "__main__": main()
