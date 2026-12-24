#!/usr/bin/env bash
# Prepara o motor num container novo (~1,6 GB, isolado do app). Idempotente.
set -euo pipefail
cd "$(dirname "$0")"
command -v ffmpeg >/dev/null || { echo "ffmpeg ausente: instale antes de continuar" >&2; exit 1; }
[ -x .venv/bin/python ] || uv venv -q --python 3.13 .venv
uv pip install -q --python .venv/bin/python -r requirements.txt
npm install --silent --no-audit --no-fund
.venv/bin/python -c "import bpy,cv2,numba,skimage; print('ok: Blender', bpy.app.version_string, '| OpenCV', cv2.__version__)"
