#!/usr/bin/env bash
# Baixa a referência anatômica: superfícies corticais FreeSurfer de um voluntário
# desidentificado do AOMIC-PIOP1 (OpenNeuro ds002785, licença CC0).
set -euo pipefail
OUT="$(cd "$(dirname "$0")/.." && pwd)/assets/reference"
BASE="https://s3.amazonaws.com/openneuro.org/ds002785/derivatives/freesurfer/sub-0001"
mkdir -p "$OUT"
for f in surf/lh.pial surf/rh.pial surf/lh.white surf/rh.white surf/lh.sulc surf/rh.sulc mri/aseg.mgz; do
  dst="$OUT/$(basename "$f")"
  [ -s "$dst" ] || curl -fsS --retry 3 -o "$dst" "$BASE/$f"
done
ls -l "$OUT"
