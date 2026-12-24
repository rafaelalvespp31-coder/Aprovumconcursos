"""Mesa de animação: um HTML só, com o filme, o som, as curvas e os quadros-chave que se arrastam."""
import base64, io, json, os, subprocess
from PIL import Image
import channels as ch


def keyframes(raw, way, when, value=float):
    """Lê quadros-chave do JSON original guardando o caminho de cada um, para a mesa saber onde escrever."""
    out = []
    for i, k in enumerate(raw):
        d = isinstance(k, dict)
        a, v = (k["at"], k["v"]) if d else (k[0], k[1])
        if isinstance(v, list):
            return None
        q = {"t": when(a), "v": value(v), "at": [*way, i, "at" if d else 0], "val": [*way, i, "v" if d else 1]}
        if isinstance(a, str):
            q["lockT"] = a
        if isinstance(v, str):
            q["lockV"] = v
        for x in ("ease", "speed", "hold", "feel"):
            if d and x in k:
                q[x] = k[x]
        if not d and len(k) > 2:
            q["ease"] = k[2]
        out.append(q)
    return out


def build(F, frames, out, bake):
    B, curves, shots = bake(F), [], []
    for n, (s, b) in enumerate(zip(F.shots, B["shots"])):
        shots.append({"id": s.id, "f0": s.f0, "n": s.n, "dur": s.dur})
        add = lambda label, values, keys=None, **k: curves.append({"shot": s.id, "label": label, "values": [round(float(v), 4) for v in values], "keys": keys, **k})
        ks = keyframes(s.d["clock"], ["shots", n, "clock"], s.film_time, s.source_time) if "clock" in s.d else None
        add("relógio da cena (s)", b["clock"], ks, free=True, clock=True, max=s.src)
        fr = s.cam_spec.get("frame")
        if fr:
            full, last = [], {}
            for i, k in enumerate(fr):
                last = {**last, **k}
                full.append(last)
            for x, name in (("fill", "enquadramento: quanto o sujeito ocupa"), ("azimuth", "volta em torno (graus)"), ("elevation", "altura (graus)"), ("lens", "lente (mm)")):
                if not any(x in k for k in fr) or (x != "fill" and not s.spatial):
                    continue
                q = [{"t": s.when(k["at"]), "v": float(a.get(x, {"fill": .7, "azimuth": 0, "elevation": 4, "lens": 50}[x])), "at": ["shots", n, "camera", "frame", i, "at"], "val": ["shots", n, "camera", "frame", i, x],
                      **({"lockT": k["at"]} if isinstance(k["at"], str) else {}), **({"ease": k["ease"]} if "ease" in k and i else {})} for i, (k, a) in enumerate(zip(fr, full))]
                f = ch.keyed([{"at": k["t"], "v": ch.vec(k["v"]), **({"ease": k["ease"]} if "ease" in k else {})} for k in q])
                add(name, [f(i / F.fps)[0] for i in range(s.n)], q)
        for name, spec in s.d.get("channels", {}).items():
            v = b["channels"][name]
            raw = spec if isinstance(spec, list) and spec and not isinstance(spec[0], (int, float)) else spec.get("keys") if isinstance(spec, dict) else None
            way = ["shots", n, "channels", name] + ([] if isinstance(spec, list) else ["keys"])
            q = keyframes(raw, way, s.when) if raw else None
            for j in range(len(v[0])):
                add(name + (f" [{'xyz'[j]}]" if len(v[0]) > 1 else ""), [x[j] for x in v], q)
        z = b["camera"]
        for x in (("log_zoom",) if not s.spatial else ("px", "py", "pz")):
            add("câmera: " + {"log_zoom": "zoom (log)"}.get(x, x[1]), [v[z["fields"].index(x)] for v in z["values"]])
    step, stills = max(1, -(-F.n // 260)), []
    for i in range(0, F.n, step):
        p = os.path.join(frames, f"{i:05d}.png")
        if not os.path.exists(p):
            raise ValueError(f"falta o quadro {i} em {frames}: renderize antes (um rascunho com --scale .25 basta)")
        im = Image.open(p).convert("RGB")
        im.thumbnail((640, 640), Image.LANCZOS)
        q = io.BytesIO()
        im.save(q, "JPEG", quality=62)
        stills.append("data:image/jpeg;base64," + base64.b64encode(q.getvalue()).decode())
    data = {"name": os.path.basename(F.path), "film": F.cfg, "fps": F.fps, "frames": F.n, "step": step, "stills": stills, "curves": curves, "shots": shots, "beats": [{"i": i, "t": t} for i, t in enumerate(F.beats)]}
    if F.ear:
        r = subprocess.run(["ffmpeg", "-v", "error", "-i", F.audio, "-ac", "1", "-c:a", "aac", "-b:a", "64k", "-f", "adts", "-"], capture_output=True)
        if r.returncode == 0:
            data.update(audio="data:audio/aac;base64," + base64.b64encode(r.stdout).decode(), offset=F.cfg["audio"].get("offset", 0))
    page = open(os.path.join(ch.HERE, "desk.html"), encoding="utf-8").read()
    open(out, "w", encoding="utf-8").write(page.replace("/*DATA*/", json.dumps(data, ensure_ascii=False).replace("</", "<\\/")))
