#!/usr/bin/env python3
"""Autoteste da engine: o que deve passar passa, e o que está errado de propósito é reprovado.  python selftest.py  (2D, cerca de 1 min; não precisa de bpy)"""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import channels as ch
import engine as en

D = tempfile.mkdtemp(prefix="motion-engine-")
EX = "$STUDIO/examples/2d/"
BALL = {"points": [[round(np.cos(a), 4), round(np.sin(a), 4)] for a in np.linspace(0, 2 * np.pi, 36, False)]}


def scene(name, bg="#ffffff", color="#204080", at=(320, 180), h=120, **k):
    json.dump({"meta": {"fps": 24, "duration": 2, "resolution": [640, 360], "bg": bg}, "actors": [{"id": "o", "stages": [{"shape": BALL, "at": list(at), "height": h, "color": color}]}], **k}, open(f"{D}/{name}.scene.json", "w"))


def film(name, shots, **k):
    p = f"{D}/{name}.motion.json"
    json.dump({"meta": {"fps": 24, "resolution": [640, 360]}, "concept": "teste", "shots": shots, **k}, open(p, "w"))
    return p


def check(name, shots, **k):
    p = film(name, shots, **k)
    r = subprocess.run([sys.executable, os.path.join(ch.HERE, "engine.py"), "check", p], capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


scene("a"), scene("b", at=(120, 250), h=60), scene("blue", bg="#204080", color="#ffffff")
A, B = {"id": "a", "source": "a.scene.json", "duration": 1.5}, {"id": "b", "source": "b.scene.json", "duration": 2}
J = lambda **j: [{**A, "join": j}, B]
os.makedirs(f"{D}/seq")
for i in range(24):
    im = Image.new("RGB", (640, 360), "#ddd")
    ImageDraw.Draw(im).ellipse([i * 20, 100, i * 20 + 80, 180], fill="#a33")
    im.save(f"{D}/seq/{i:03d}.png")
json.dump({"meta": {"fps": 24, "duration": 2, "resolution": [640, 360]}, "worlds": [{"image": "m.png", "portal": {"x": .5, "y": .5, "w": .1}}, {"image": "m.png"}]}, open(f"{D}/zoom.journey.json", "w"))
Image.effect_noise((1280, 720), 60).convert("RGB").save(f"{D}/m.png")

# (nome, planos, extras, precisa passar?, texto que tem de aparecer)
CASES = [
    ("match casa posição, tamanho e velocidade", J(type="match", **{"from": "o", "to": "o"}), {}, True, '"posicao_%": 0.0'),
    ("chicote com a mesma velocidade dos dois lados", J(type="whip"), {}, True, "velocidade_%_do_quadro"),
    ("cobertura total na troca", J(type="cover", color="#111"), {}, True, '"coberto_%": 100.0'),
    ("mergulho na tinta certa", [{**A, "join": {"type": "dive", "into": "o"}}, {**B, "source": "blue.scene.json"}], {}, True, "diferenca_de_cor"),
    ("cena partida em dois planos emenda sozinha", [{"id": "x", "source": EX + "lua-mar.scene.json", "duration": 1, "clock": [[0, 1], [1, 2]], "join": {"type": "flow"}}, {"id": "y", "source": EX + "lua-mar.scene.json", "duration": 1, "clock": [[0, 2], [1, 3]]}], {"meta": {"fps": 24, "resolution": [960, 540]}}, True, "passo_na_emenda"),
    ("viagem de zoom do Studio", [{"id": "z", "source": "zoom.journey.json"}], {}, True, '"Zoom"'),
    ("quadros prontos em velocidade normal", [{"id": "f", "source": "seq"}], {}, True, '"Frames"'),
    ("salto com física declarada", [{**A, "channels": {"v": {"throw": {"at": [.2, 1], "from": [0, 0], "to": [80, 0], "height": 90, "bounce": .4}}}, "layers": [{"on": "o", "move": "v"}]}], {}, True, '"trancos": []'),
    ("REPROVA fusão entre planos", J(type="dissolve"), {}, False, "Fusão não liga planos"),
    ("REPROVA corte sem motivo", J(type="cut"), {}, False, "why"),
    ("REPROVA planos sem emenda", [A, B], {}, False, "join"),
    ("REPROVA flow entre cenas que não se encontram", J(type="flow"), {}, False, "o quadro salta na troca"),
    ("REPROVA chicote lento", J(type="whip", seconds=1.4, travel=.5), {}, False, "lento demais"),
    ("REPROVA mergulho em fundo de outra cor", J(type="dive", into="o"), {}, False, "não é a tinta"),
    ("REPROVA tranco de velocidade", [{**A, "layers": [{"on": "o", "move": [[0, [0, 0]], [.7, [200, 0], "linear"], [1.4, [200, 0], "linear"]]}]}], {}, False, "tranco de velocidade"),
    ("REPROVA salto de posição", [{**A, "layers": [{"on": "o", "move": {"keys": [{"at": 0, "v": [0, 0]}, {"at": .7, "v": [90, 0], "hold": True}]}}]}], {}, False, "tranco de posição"),
    ("REPROVA relógio para trás", [{**A, "clock": [[0, 0], [.7, 1], [1.5, .3]]}], {}, False, "para trás"),
    ("REPROVA pausa sem motivo", [{**A, "clock": [[0, 0], [.4, 1], [1.4, 1], [1.5, 1.2]]}], {}, False, "a cena para"),
    ("REPROVA sujeito fora do quadro", [{**A, "watch": "o", "layers": [{"on": "o", "move": [[0, [0, 0]], [1.4, [330, 0]]]}]}], {}, False, "sai do quadro"),
    ("REPROVA rápido demais para o olho", [{**A, "layers": [{"on": "o", "move": [[0, [-250, 0]], [.1, [250, 0]]]}]}], {}, False, "rápido demais"),
    ("REPROVA câmera lenta sobre quadros prontos", [{"id": "f", "source": "seq", "duration": 3}], {}, False, "repete imagens"),
    ("REPROVA campo desconhecido", [{**A, "easing": 1}], {}, False, "'easing' não existe"),
    ("REPROVA evento desconhecido", [{**A, "clock": [[0, 0], ["fase.fim", 1]]}], {}, False, "não sei quando"),
    ("REPROVA canais em círculo", [{**A, "channels": {"p": {"of": "q"}, "q": {"of": "p"}}, "layers": [{"on": "o", "move": "p"}]}], {}, False, "círculo"),
]


def run(c):
    name, shots, extra, good, text = c
    code, out = check(str(abs(hash(name))), shots, **extra)
    ok = (code == 0) == good and text in out
    return ok, name, "" if ok else out[-600:]


def exact():
    """Câmera lenta exata: o quadro do plano é o que o Studio desenha naquele instante, não uma mistura de vizinhos."""
    import sequence2d as sq
    src = os.path.join(ch.studio(), "examples/2d/lua-mar.scene.json")
    p = f"{D}/slow.motion.json"
    json.dump({"meta": {"fps": 24, "resolution": [1920, 1080], "shutter": 0}, "concept": "t", "shots": [{"id": "s", "source": src, "duration": 4, "clock": [[0, 1.5], [4, 2.1]]}]}, open(p, "w"))
    F = en.Film(p)
    s = F.shots[0]
    mine = [np.asarray(s.image(f, .25)).astype(int) for f in (31, 32)]
    cam = sq._camera0
    c = json.load(open(src))
    A = sq.stage(c)
    sq.camera = cam
    ref = [np.asarray(sq.paint(c, A, (1.5 + .15 * f / 24) / 6, .25, f)).astype(int) for f in (31, 32)]
    d = max(int(np.abs(a - b).max()) for a, b in zip(mine, ref))
    return d == 0 and np.abs(ref[0] - ref[1]).max() > 0, f"câmera lenta a 0,15x idêntica ao motor de origem (diferença {d}) e com quadros vizinhos distintos", ""


def again():
    """Mesmo filme, processos e divisão diferentes: mesmos bytes. E retomar não refaz nem mistura."""
    p = film("det", J(type="whip"))
    go = lambda out, jobs: subprocess.run([sys.executable, os.path.join(ch.HERE, "engine.py"), "render", p, "--out", f"{D}/{out}", "--scale", ".3", "--jobs", str(jobs)], capture_output=True, text=True, check=True).stdout
    go("r1", 1), go("r2", 3)
    N = sorted(f for f in os.listdir(f"{D}/r1") if f.endswith(".png"))
    same = N == sorted(f for f in os.listdir(f"{D}/r2") if f.endswith(".png")) and all(open(f"{D}/r1/{f}", "rb").read() == open(f"{D}/r2/{f}", "rb").read() for f in N)
    os.remove(f"{D}/r1/00040.png")
    log = go("r1", 2)
    return same and len(N) == 84 and "plano a: 0 quadros" in log and "plano b: 1 quadros" in log, "render repetível em 1 ou 3 processos, e retomada refaz só o que falta", log


if __name__ == "__main__":
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 2) - 1)) as ex:
        rs = list(ex.map(run, CASES)) + [exact(), again()]
    for ok, name, why in rs:
        print("ok   " if ok else "FALHA", name, why)
    print(f"{sum(r[0] for r in rs)} de {len(rs)}")
    sys.exit(any(not r[0] for r in rs))
