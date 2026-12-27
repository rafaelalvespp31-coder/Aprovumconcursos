#!/usr/bin/env bash
# Prepara o ambiente Python da skill fora do repositório e imprime o interpretador a usar.
# Uso: PY=$(bash scripts/setup.sh)
set -euo pipefail

VENV="${MRS_VENV:-${XDG_CACHE_HOME:-$HOME/.cache}/motion-replication-studio/venv}"
for bin in ffmpeg ffprobe python3; do
  command -v "$bin" >/dev/null || { echo "Falta '$bin' no PATH. Instale antes de continuar." >&2; exit 1; }
done
if [ ! -x "$VENV/bin/python" ]; then
  mkdir -p "$(dirname "$VENV")"
  python3 -m venv "$VENV" >&2
fi
if ! "$VENV/bin/python" -c "import cv2, numpy, scipy, skimage, PIL" 2>/dev/null; then
  "$VENV/bin/pip" install --quiet --disable-pip-version-check \
    "numpy>=2" "opencv-python-headless>=4.10" "scipy>=1.14" "scikit-image>=0.24" "pillow>=11" >&2
fi
echo "$VENV/bin/python"
