#!/usr/bin/env python3
"""OMNIMORPH MOTION ENGINE: da cena pronta ao filme animado.
  engine.py events filme.json                    o que cada cena oferece para ancorar (fases, impactos, palavras, contatos)
  engine.py check  filme.json [--frames pasta]   auditoria: relógio, trancos, enquadramento, emendas, som. Sai com 1 se houver pendência
  engine.py sheet  filme.json --out folha.jpg    um punhado de quadros por plano e os dois lados de cada emenda
  engine.py render filme.json --out pasta [--mp4 filme.mp4] [--scale .5] [--samples 24] [--jobs 4] [--shots a,b]
  engine.py desk   filme.json --frames pasta --out mesa.html   filme, som e curvas no navegador, com quadros-chave que se arrastam
  engine.py bake   filme.json --out dados.json   todos os canais, quadro a quadro, e a folha de tempos
3D precisa de `bpy` no Python que roda isto."""
import argparse, glob, hashlib, json, math, os, re, shutil, subprocess, sys, time
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import channels as ch
import joins
import shots as sh

FILM = "meta concept audio shots notes"
META = "title fps resolution shutter samples"
AUDIO = "file offset bpm first fade why"


class Film:
    def __init__(s, path, bare=False):
        s.path = os.path.abspath(path)
        s.base = os.path.dirname(s.path)
        s.cfg = c = json.load(open(path))
        ch.known(c, FILM, "filme")
        if bare:  # só para listar eventos: o resto do filme pode ainda estar errado
            c["shots"] = [{**{k: d[k] for k in ("id", "source", "set") if k in d}, "join": {"type": "cut", "why": "-"}} for d in c["shots"]]
            c["shots"][-1].pop("join")
        ch.known(c["meta"], META, "meta")
        me = c["meta"]
        s.fps, s.res, s.shutter, s.samples = me["fps"], me["resolution"], me.get("shutter", .5), me.get("samples")
        s.beats, s.ear = [], None
        a = c.get("audio")
        if a:
            ch.known(a, AUDIO, "audio")
            s.audio = os.path.normpath(os.path.join(s.base, a["file"]))
            if not os.path.exists(s.audio):
                raise ValueError(f"som não encontrado: {s.audio}" + (" (rode examples/make_track.py)" if os.path.exists(os.path.join(s.base, "make_track.py")) else ""))
            import beats
            s.ear = beats.listen(s.audio, a.get("bpm"), a.get("first"))
            s.beats = [t - a.get("offset", 0) for t in s.ear["beats"] if t - a.get("offset", 0) >= -.02]
        s.clock_end, s.shots, s.joins = 0.0, [], []
        ids = [d["id"] for d in c["shots"]]
        if len(set(ids)) < len(ids):
            raise ValueError("dois planos com o mesmo id")
        for d in c["shots"]:
            q = sh.open_shot(d, s)
            q.f0 = round(s.clock_end * s.fps)
            q.join_in = q.join_out = None
            s.clock_end += q.dur
            s.shots.append(q)
        s.n = sum(q.n for q in s.shots)
        for a, b in zip(s.shots, s.shots[1:]):
            if "join" not in a.d:
                raise ValueError(f"plano {a.id}: diga como ele entrega o quadro ao seguinte em `join` ({' '.join(joins.OPTS)})")
            J = joins.tie(a, b, a.d["join"])
            a.join_out = b.join_in = J
            s.joins.append(J)
        if "join" in s.shots[-1].d:
            raise ValueError(f"plano {s.shots[-1].id} é o último: não há com quem emendar")

    def when(s, x, shot=None):
        """beat:8, beat:8.5, bar:2, end, com folga opcional (+0.1)."""
        name, off = sh.split(x)
        t0 = shot.start if shot else 0
        if name == "end" and shot:
            return shot.dur + off
        k, _, n = name.partition(":")
        if k in ("beat", "bar"):
            if not s.beats:
                raise ValueError(f"'{x}': o filme não tem som com batidas em `audio`")
            i = float(n) * (4 if k == "bar" else 1)
            if i > len(s.beats) - 1:
                raise ValueError(f"'{x}': a trilha só tem {len(s.beats)} batidas")
            return float(np.interp(i, range(len(s.beats)), s.beats)) - t0 + off
        try:
            return float(x)
        except ValueError:
            have = list(shot.marks)[:40] if shot else []
            raise ValueError(f"não sei quando é '{x}'; há beat:n, bar:n, end" + (f", {' '.join(have)}" if have else "")) from None


# auditoria ---------------------------------------------------------------
def audit(F, frames=None):
    rep, warn = {"quadros": F.n, "duracao": round(F.clock_end, 2), "planos": [], "emendas": []}, []
    for s in F.shots:
        r, tag = {"id": s.id, "motor": type(s).__name__, "inicio": round(s.start, 2), "duracao": round(s.dur, 2)}, f"plano {s.id}: "
        ts = np.linspace(0, s.dur, max(60, int(s.dur * 60)))
        v = np.gradient([s.clock(t) for t in ts], ts)
        r["relogio"] = {"min": round(float(v.min()), 2), "max": round(float(v.max()), 2)}
        why = s.d.get("why") or any("why" in k for k in s.clock_keys)
        if v.min() < -.01:
            if not why:
                warn.append(tag + "o relógio anda para trás; se é de propósito, diga em `why`")
        still = longest(ts, np.abs(v) < .01)
        if still > .5 and not why:
            warn.append(tag + f"a cena para por {still:.1f} s; se é pausa de propósito, diga em `why`")
        if isinstance(s, sh.Frames) and len(s.files) > 1 and v.min() < .9 * s.fps / s.rate and v.max() > .01:
            warn.append(tag + f"câmera lenta sobre quadros prontos repete imagens (até {s.fps / s.rate / max(float(v[v > .01].min()), .01):.1f}x cada): refaça na origem ou aceite o engasgo")
        # trancos
        ok = s.bank.contacts + [s.when(k) for k in s.marks if re.match(r"impact|hit", k) and reached(s, k)]
        cam = lambda t: s.camera(t)
        parts = [("relógio", lambda t: [s.clock(t)])] + [(f"camada {'+'.join(on)}.{k}", f) for on, _, c in s.layers for k, f in c.items()]
        if s.spatial:
            parts += [("câmera (posição)", lambda t: cam(t)[:3]), ("câmera (mira)", lambda t: cam(t)[3:6]), ("câmera (lente)", lambda t: cam(t)[6:7]), ("câmera (giro)", lambda t: cam(t)[7:8])]
        else:
            parts += [("câmera (centro)", lambda t: cam(t)[:2]), ("câmera (zoom)", lambda t: cam(t)[2:3])]
        bad = [{"onde": n, **b} for n, f in parts for b in ch.breaks(f, s.dur - 1e-3, ok)]
        r["trancos"] = bad
        for b in bad[:4]:
            warn.append(tag + f"{b['onde']} dá um tranco de {b['de']} em {b['t']} s; suavize o quadro-chave ou declare o contato com throw ou kick")
        # quadro e velocidade
        a, b = s.join_in["wb"] if s.join_in else 0, s.dur - (s.join_out["wa"] if s.join_out else 0)
        w = s.d.get("watch") or (["*"] if s.spatial and s.plan.get("rig") else None)
        on = (lambda t: joins.names(s.d["watch"])) if s.d.get("watch") else s.focus if "frame" in s.cam_spec else (lambda t: w) if w else None
        grid = np.linspace(max(a, 0), max(b, a), int(np.clip(s.dur * 6, 10, 60)))
        if on:
            asp, out = s.H / s.W, []
            for t in grid:
                q = s.box(t, on(t)) if on(t) else None
                if q:
                    out.append(max(-q[0], q[2], -q[1] / asp, q[3] / asp) - .5)
            cut = [round(float(t), 2) for t, o in zip(grid, out) if o > .002]
            r["sujeito_no_quadro"] = {"folga_minima_%": round(-100 * max(out), 1) if out else None, "cortado_em": cut[:1] + cut[-1:] if cut else []}
            if cut:
                warn.append(tag + f"o sujeito sai do quadro entre {cut[0]} e {cut[-1]} s; use camera.frame com fill menor, ou tire-o de `watch` se é de propósito")
        if s.spatial:
            out = [round(float(t), 2) for t in np.linspace(0, s.dur, 40) if s.past_backdrop(t)]
            if out:
                warn.append(tag + f"entre {out[0]} e {out[-1]} s a câmera vê onde o fundo acaba; use set: {{\"look.floor.wrap\": 270}} (fundo que dá a volta) ou mude o azimute")
        rate = [(s.travel(t, t + 1 / s.fps) / s.W, t) for t in grid[:-1]]
        top = max(rate) if rate else (0, 0)
        r["passo_maximo_%_do_quadro"] = round(100 * top[0], 1)
        if top[0] > .16:
            warn.append(tag + f"em {top[1]:.1f} s o assunto anda {100 * top[0]:.0f}% do quadro entre um quadro e outro: rápido demais para o olho seguir")
        rep["planos"].append(r)
    for J in F.joins:
        r = contract(F, J, frames)
        rep["emendas"].append(r)
        for p in r.pop("falhas"):
            warn.append(f"emenda {J['a'].id} -> {J['b'].id} ({J['type']}): {p}")
    if F.ear:
        hits = []
        for s in F.shots:
            for q, k in zip(s.d.get("clock") or [], s.clock_keys):
                v = q["v"] if isinstance(q, dict) else q[1]
                if isinstance(v, str):
                    g = s.start + k["at"]
                    hits.append({"evento": f"{s.id}:{v}", "t": round(g, 3), "batida_mais_proxima_ms": round(1000 * min((g - b for b in F.beats), key=abs))})
        rep["som"] = {"bpm": F.ear["bpm"], "batidas": len(F.beats), "clareza": F.ear["clareza"], "ancoras": hits}
        if F.ear["clareza"] < .25:
            warn.append("a trilha não tem pulso claro: confira as batidas de ouvido ou informe `bpm`")
        if F.ear["duration"] - F.cfg["audio"].get("offset", 0) < F.clock_end - .05:
            warn.append(f"o som acaba antes do filme ({F.ear['duration']:.1f} s de som)")
    rep["avisos"] = warn
    return rep


def reached(s, k):
    try:
        return s.when(k) is not None
    except ValueError:
        return False


def longest(ts, on):
    best = run = 0
    for i in range(1, len(ts)):
        run = run + ts[i] - ts[i - 1] if on[i] and on[i - 1] else 0
        best = max(best, run)
    return best


def still(F, s, f, frames, scale=.25):
    """Quadro f do plano: o já renderizado, ou um rascunho quando o motor é 2D."""
    if frames:
        p = os.path.join(frames, f"{s.f0 + f:05d}.png")
        if os.path.exists(p):
            return np.asarray(Image.open(p).convert("RGB").resize((round(F.res[0] * scale), round(F.res[1] * scale)), Image.BOX), float)
    if s.spatial:
        return None
    return np.asarray(joins.finish(s, f, s.image(f, scale), scale, F.shutter), float)


def contract(F, J, frames):
    A, B, k, bad = J["a"], J["b"], J["type"], []
    r = {"entre": f"{A.id} -> {B.id}", "tipo": k, "t": round(B.start, 2)}
    pic = lambda s, f: still(F, s, f, frames)
    if k == "cut":
        r["why"] = J["d"]["why"]
    if k == "match":
        h = 1 / 120
        a0, a1, b0, b1 = A.screen(A.dur - h, J["fr"]), A.screen(A.dur, J["fr"]), B.screen(0, J["to"]), B.screen(h, J["to"])
        e, v = np.abs(a1 - b0), np.abs((a1 - a0) - (b1 - b0)) / h
        r.update({"posicao_%": round(100 * float(e[:2].max()), 2), "tamanho_%": round(100 * (math.exp(e[2]) - 1), 2), "velocidade_%_por_quadro": round(100 * float(v.max()) / F.fps, 2)})
        if e[:2].max() > .01 or e[2] > .02 or v.max() / F.fps > .01:
            bad.append("o sujeito não chega ao corte no mesmo lugar, tamanho e velocidade")
    if k == "whip":
        h = 1e-4
        va, vb = [np.linalg.norm(s.lens_at(t + h) - s.lens_at(t))/h / F.fps for s, t in ((A, A.dur - h), (B, 0))]
        r.update({"velocidade_%_do_quadro": [round(100 * float(va), 1), round(100 * float(vb), 1)]})
        if abs(va - vb) > .03 * va:
            bad.append("a velocidade muda no corte")
        if va * F.shutter < .08:
            bad.append("lento demais para esconder o corte: aumente travel ou reduza seconds")
    if k in ("dive", "cover"):
        a, b = pic(A, A.n - 1), pic(B, 0)
        if k == "cover":
            z = [joins.finish(s, f, np.full((90, 160, 3), 255 * (sum(J["color"]) < 380), np.float32), 160 / F.res[0], F.shutter) for s, f in ((A, A.n - 1), (B, 0))]
            c = min(float((np.abs(np.asarray(q, float) - J["color"]).max(-1) < 3).mean()) for q in z)
            r["coberto_%"] = round(100 * c, 1)
            if c < .999:
                bad.append(f"o corpo cobre só {100 * c:.0f}% do quadro na troca: use forma mais cheia ou seconds maior")
        elif a is not None:
            edge = np.concatenate([b[0], b[-1], b[:, 0], b[:, -1]])
            gap = float(np.abs(a.mean((0, 1)) - np.median(edge, 0)).max() / 2.55)
            r.update({"tinta": "#%02x%02x%02x" % tuple(int(x) for x in J["color"]), "uniforme_A": round(float(a.std((0, 1)).max()) / 2.55, 2), "diferenca_de_cor_%": round(gap, 2)})
            if a.std((0, 1)).max() > 4:
                bad.append("a tinta não enche o quadro no fim de A")
            if gap > 1:
                bad.append(f"o fundo de {B.id} não é a tinta em que se mergulhou ({r['tinta']}): ajuste com set")
    if k == "flow":
        a, p, b = pic(A, A.n - 1), pic(A, A.n - 2), pic(B, 0)
        if a is None or b is None:
            r["medido"] = "só com --frames"
        else:
            step, gap = float(np.abs(a - p).mean()), float(np.abs(b - a).mean())
            r.update({"passo_normal": round(step, 2), "passo_na_emenda": round(gap, 2)})
            if gap > 3 * step + .6:
                bad.append("os dois planos não se encontram: o quadro salta na troca")
    r["falhas"] = bad
    return r


# saída -------------------------------------------------------------------
def options(out, samples, scale):
    return argparse.Namespace(out=out, frames="all", samples=samples, scale=scale, threads=1, blend=None)


def stamp(F, s, a):
    """Muda quando muda qualquer coisa que apareça no quadro: assim retomar nunca mistura versões."""
    src = os.path.normpath(os.path.join(F.base, s.d["source"].replace("$STUDIO", ch.studio())))
    files = [src] if os.path.isfile(src) else sorted(glob.glob(os.path.join(src, "*.png")))
    files += glob.glob(os.path.join(ch.HERE, "*.py")) + glob.glob(os.path.join(ch.studio(), "scripts", "*.py"))
    near = [(q.id, q.d, q.f0, q.n, [k["at"] for k in q.clock_keys]) for q in F.shots if q is s or (s.join_in and s.join_in["type"] == "match" and q is s.join_in["a"])]  # só o match herda algo do vizinho
    blob = json.dumps([near, s.join_in and s.join_in["d"], F.cfg["meta"], F.beats, a.scale, a.samples, [(f, os.path.getmtime(f), os.path.getsize(f)) for f in files]], sort_keys=True, default=str)
    return hashlib.sha1(blob.encode()).hexdigest()[:12]


def part(F, s, todo, a):
    """Um trabalhador: desenha os quadros `todo` do plano s."""
    dst = lambda f: os.path.join(a.out, f"{s.f0 + f:05d}.png")
    if s.spatial:
        raw = os.path.join(a.out, f".3d-{s.id}")
        s.render(todo, options(raw, a.samples, a.scale))
        for f in todo:
            joins.finish(s, f, Image.open(os.path.join(raw, f"{f + 1:05d}.png")).convert("RGB"), a.scale, F.shutter).save(dst(f))
        return
    for f in todo:
        joins.finish(s, f, s.image(f, a.scale), a.scale, F.shutter).save(dst(f))


def render(F, a):
    os.makedirs(a.out, exist_ok=True)
    log = os.path.join(a.out, ".engine.json")
    done = json.load(open(log)) if os.path.exists(log) else {}
    if not done and glob.glob(os.path.join(a.out, "*.png")):
        sys.exit(f"{a.out} já tem PNGs que não são desta engine: escolha outra pasta")
    pick = a.shots.split(",") if a.shots else [s.id for s in F.shots]
    if set(pick) - {s.id for s in F.shots}:
        sys.exit(f"planos: {' '.join(s.id for s in F.shots)}")
    for s in F.shots:
        if s.id not in pick:
            continue
        st, t0 = stamp(F, s, a), time.time()
        files = [os.path.join(a.out, f"{s.f0 + f:05d}.png") for f in range(s.n)]
        if done.get(s.id) != st:  # versão velha: os quadros que esta engine gravou são refeitos
            for p in files:
                if os.path.exists(p):
                    os.remove(p)
            shutil.rmtree(os.path.join(a.out, f".3d-{s.id}"), ignore_errors=True)
            done[s.id] = st
            json.dump(done, open(log, "w"))
        todo = [f for f in range(s.n) if not os.path.exists(files[f])]
        if todo:
            n = min(a.jobs, len(todo))
            cmd = lambda i: [sys.executable, os.path.abspath(__file__), "_part", F.path, "--out", a.out, "--scale", str(a.scale), "--shots", s.id, "--todo", ",".join(map(str, todo[i::n]))] + (["--samples", str(a.samples)] if a.samples else [])
            ps = [subprocess.Popen(cmd(i), stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True) for i in range(n)]
            for p in ps:
                err = p.communicate()[1]
                if p.returncode:
                    for q in ps:
                        q.kill()
                    sys.exit(f"plano {s.id} falhou:\n{err[-1500:]}")
        print(f"plano {s.id}: {len(todo)} quadros em {time.time() - t0:.0f} s", flush=True)
    last = max((int(os.path.basename(p)[:5]) for p in glob.glob(os.path.join(a.out, "[0-9]" * 5 + ".png"))), default=0)
    for i in range(F.n, last + 1):  # sobras de uma versão mais longa deste mesmo filme
        p = os.path.join(a.out, f"{i:05d}.png")
        if os.path.exists(p):
            os.remove(p)
    if a.mp4:
        cmd = ["ffmpeg", "-y", "-v", "error", "-framerate", str(F.fps), "-i", os.path.join(a.out, "%05d.png")]
        if F.ear:
            o, fd = F.cfg["audio"].get("offset", 0), F.cfg["audio"].get("fade", .6)
            cmd += ["-ss", str(o), "-i", F.audio, "-t", str(F.clock_end), "-af", f"afade=t=out:st={max(F.clock_end - fd, 0):.3f}:d={fd}", "-c:a", "aac", "-b:a", "192k"]
        subprocess.run(cmd + ["-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", a.mp4], check=True)
        print(a.mp4)


def sheet(F, a):
    ims, cols = [], 6
    for s in F.shots:
        a0, b0 = int((s.join_in["wb"] if s.join_in else 0) * F.fps), s.n - 1 - int((s.join_out["wa"] if s.join_out else 0) * F.fps)
        fs = sorted({0, min(2, s.n - 1), s.n - 3 if s.n > 3 else 0, s.n - 1, *np.linspace(min(a0, s.n - 1), max(b0, 0), 8).round().astype(int).tolist()})
        if s.spatial and not a.frames:
            raw = os.path.join(sh.CACHE, "sheet-" + stamp(F, s, a))
            s.render(fs, options(raw, a.samples or 6, a.scale))
            ims += [joins.finish(s, f, Image.open(os.path.join(raw, f"{f + 1:05d}.png")).convert("RGB"), a.scale, F.shutter) for f in fs]
        else:
            ims += [Image.fromarray(still(F, s, f, a.frames, a.scale).astype(np.uint8)) for f in fs]
    w, h = ims[0].size
    S = Image.new("RGB", (cols * (w + 4), -(-len(ims) // cols) * (h + 4)), (90, 90, 90))
    for i, im in enumerate(ims):
        S.paste(im, (i % cols * (w + 4), i // cols * (h + 4)))
    S.save(a.out, quality=90)


def bake(F):
    out = {"meta": F.cfg["meta"], "frames": F.n, "beats": [round(b, 3) for b in F.beats], "shots": [], "cues": []}
    for s in F.shots:
        T = [f / F.fps for f in range(s.n)]
        rnd = lambda v: [round(float(x), 4) for x in v]
        out["shots"].append({"id": s.id, "engine": type(s).__name__, "start": round(s.start, 4), "frames": s.n, "clock": rnd(s.clock(t) for t in T),
                             "camera": {"fields": ["px", "py", "pz", "tx", "ty", "tz", "lens", "roll", "fstop"] if s.spatial else ["x", "y", "log_zoom"], "values": [rnd(s.camera(t)) for t in T]},
                             "layers": [{"on": on, **{k: [rnd(f(t)) for t in T] for k, f in c.items()}} for on, _, c in s.layers],
                             "channels": {k: [rnd(s.bank.get(k)(t)) for t in T] for k in s.bank.specs}})
        for k in list(s.marks) + list(s.bank.events):
            if reached(s, k):
                t = s.when(k)
                if -1e-6 <= t <= s.dur:
                    out["cues"].append({"t": round(s.start + t, 3), "frame": round((s.start + t) * F.fps), "shot": s.id, "event": k})
    out["cues"] += [{"t": round(J["b"].start, 3), "frame": J["b"].f0, "shot": J["b"].id, "event": "join:" + J["type"]} for J in F.joins]
    out["cues"].sort(key=lambda c: c["t"])
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("cmd", choices=["events", "check", "sheet", "render", "desk", "bake", "_part"], metavar="comando")
    ap.add_argument("film")
    ap.add_argument("--out")
    ap.add_argument("--mp4")
    ap.add_argument("--frames")
    ap.add_argument("--scale", type=float)
    ap.add_argument("--samples", type=int)
    ap.add_argument("--jobs", type=int, default=os.cpu_count())
    ap.add_argument("--shots")
    ap.add_argument("--todo", help=argparse.SUPPRESS)
    a = ap.parse_args()
    if a.cmd in ("sheet", "render", "desk", "bake", "_part") and not a.out:
        ap.error("diga --out")
    a.scale = a.scale or (.25 if a.cmd == "sheet" else 1)
    try:
        F = Film(a.film, a.cmd == "events")
    except (ValueError, KeyError) as e:
        sys.exit(f"erro no filme: {'falta o campo ' if isinstance(e, KeyError) else ''}{e}")
    show = lambda x: print(json.dumps(x, ensure_ascii=False, indent=1))
    if a.cmd == "events":
        show({"batidas": len(F.beats), "planos": {s.id: {"motor": type(s).__name__, "cena_s": round(s.src, 2), "ids": list(s.ids)[:60], "eventos_na_cena": {k: round(v, 2) for k, v in s.marks.items()}} for s in F.shots}})
    elif a.cmd == "check":
        r = audit(F, a.frames)
        show(r)
        sys.exit(bool(r["avisos"]))
    elif a.cmd == "sheet":
        sheet(F, a)
    elif a.cmd == "bake":
        json.dump(bake(F), open(a.out, "w"), ensure_ascii=False)
    elif a.cmd == "desk":
        import desk
        try:
            desk.build(F, a.frames or "", a.out, bake)
        except ValueError as e:
            sys.exit(str(e))
    elif a.cmd == "render":
        render(F, a)
    else:
        part(F, next(s for s in F.shots if s.id == a.shots), [int(x) for x in a.todo.split(",")], a)


if __name__ == "__main__":
    main()
