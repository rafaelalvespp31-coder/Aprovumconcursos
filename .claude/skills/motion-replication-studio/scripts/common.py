"""Base compartilhada: leitura de vídeo, JSON, tempo e folhas de contato."""
from __future__ import annotations

import json
import math
import subprocess
from pathlib import Path

import cv2
import numpy as np

# Grade cromática única para todos os módulos: o ingest já entrega RGB com a matriz correta.
FONT = cv2.FONT_HERSHEY_SIMPLEX


def run(cmd: list[str], **kw) -> subprocess.CompletedProcess:
    p = subprocess.run(cmd, capture_output=True, **kw)
    if p.returncode:
        err = p.stderr if isinstance(p.stderr, str) else p.stderr.decode("utf-8", "replace")
        raise SystemExit(f"Falhou: {' '.join(map(str, cmd[:6]))} ...\n{err[-1800:]}")
    return p


def _default(o):
    if isinstance(o, np.integer):
        return int(o)
    if isinstance(o, np.floating):
        return None if not math.isfinite(float(o)) else float(o)
    if isinstance(o, np.bool_):
        return bool(o)
    if isinstance(o, np.ndarray):
        return o.tolist()
    if isinstance(o, Path):
        return str(o)
    raise TypeError(type(o))


def clean(o, nd=5):
    """Arredonda floats para o JSON ficar legível e troca NaN/inf por null."""
    if isinstance(o, dict):
        return {k: clean(v, nd) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [clean(v, nd) for v in o]
    if isinstance(o, np.ndarray):
        return clean(o.tolist(), nd)
    if isinstance(o, (float, np.floating)):
        return round(float(o), nd) if math.isfinite(float(o)) else None
    return o


def save_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(clean(data), ensure_ascii=False, indent=1, default=_default) + "\n", "utf-8")


def load_json(path: Path):
    return json.loads(Path(path).read_text("utf-8"))


class Project:
    """Pasta de trabalho criada pelo ingest.py."""

    def __init__(self, root):
        self.root = Path(root)
        meta = self.root / "analysis" / "ingest.json"
        if not meta.exists():
            raise SystemExit(f"{self.root} não é um projeto ingerido (falta analysis/ingest.json). Rode ingest.py.")
        self.meta = load_json(meta)
        self.fps = float(self.meta["fps"])
        self.n = int(self.meta["frames"])
        self.w, self.h = self.meta["width"], self.meta["height"]
        self.video = self.root / self.meta["video"]
        self.audio = self.root / self.meta["audio"] if self.meta.get("audio") else None
        self.analysis = self.root / "analysis"
        self.sheets = self.analysis / "sheets"
        self.sheets.mkdir(parents=True, exist_ok=True)
        self._cap, self._pos = None, 0

    def load(self, name):
        p = self.analysis / name
        return load_json(p) if p.exists() else None

    def frames(self, start=0, end=None, width=None):
        """Itera (índice, quadro BGR) em [start, end]. O arquivo é todo intra: o seek é exato."""
        end = self.n - 1 if end is None else min(end, self.n - 1)
        cap = cv2.VideoCapture(str(self.video))
        if not cap.isOpened():
            raise SystemExit(f"Não abriu {self.video}")
        if start:
            cap.set(cv2.CAP_PROP_POS_FRAMES, start)
        try:
            for i in range(start, end + 1):
                ok, f = cap.read()
                if not ok:
                    raise SystemExit(f"Leitura parou no quadro {i} de {self.n}")
                yield i, resize_w(f, width)
        finally:
            cap.release()

    def frame(self, i, width=None):
        if not 0 <= i < self.n:
            raise SystemExit(f"Quadro {i} fora de 0..{self.n - 1}")
        # Um leitor fica aberto: avançar decodificando é bem mais barato que reposicionar a cada pedido.
        if self._cap is None:
            self._cap, self._pos = cv2.VideoCapture(str(self.video)), 0
        if not 0 <= i - self._pos <= 40:
            self._cap.set(cv2.CAP_PROP_POS_FRAMES, i)
            self._pos = i
        while self._pos < i:
            self._cap.grab()
            self._pos += 1
        ok, f = self._cap.read()
        self._pos += 1
        if not ok:
            raise SystemExit(f"Não leu o quadro {i}")
        return resize_w(f, width)


def resize_w(f, width):
    if width and f.shape[1] > width:
        h = max(2, round(f.shape[0] * width / f.shape[1]))
        return cv2.resize(f, (width, h), interpolation=cv2.INTER_AREA)
    return f


def gray(f):
    return cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)


def tc(i, fps):
    s = i / fps
    return f"{int(s // 60):02d}:{s % 60:06.3f}"


def parse_box(s):
    v = [float(x) for x in s.split(",")]
    if len(v) != 4 or v[2] <= 0 or v[3] <= 0:
        raise SystemExit("Caixa inválida: use x,y,largura,altura em pixels da referência")
    return v


def runs(mask):
    """Trechos contíguos True -> lista (início, fim) inclusiva."""
    m = np.concatenate([[0], np.asarray(mask, bool).astype(int), [0]])
    d = np.diff(m)
    return [(int(a), int(b) - 1) for a, b in zip(np.where(d == 1)[0], np.where(d == -1)[0])]


def contact_sheet(tiles, path, cols=None, cell_w=300, max_w=1980):
    """tiles: [(rótulo, imagem BGR)]. Mantém a largura abaixo do limite legível para leitura visual."""
    if not tiles:
        return None
    ar = tiles[0][1].shape[0] / tiles[0][1].shape[1]
    if cols is None:
        cols = min(len(tiles), 4 if ar < 1 else 7)
    cell_w = min(cell_w if ar >= 1 else int(cell_w * 1.6), (max_w - 6) // cols - 6)
    cell_h = round(cell_w * ar)
    rows = math.ceil(len(tiles) / cols)
    bar = 24
    out = np.full((rows * (cell_h + bar + 6) + 6, cols * (cell_w + 6) + 6, 3), 32, np.uint8)
    for k, (label, img) in enumerate(tiles):
        r, c = divmod(k, cols)
        x, y = 6 + c * (cell_w + 6), 6 + r * (cell_h + bar + 6)
        interp = cv2.INTER_AREA if img.shape[1] > cell_w else cv2.INTER_NEAREST
        out[y + bar : y + bar + cell_h, x : x + cell_w] = cv2.resize(img, (cell_w, cell_h), interpolation=interp)
        cv2.putText(out, label, (x + 2, y + 17), FONT, 0.46, (235, 235, 235), 1, cv2.LINE_AA)
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(path), out)
    return str(path)
