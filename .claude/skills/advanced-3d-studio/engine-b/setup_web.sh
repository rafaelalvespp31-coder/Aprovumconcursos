#!/usr/bin/env bash
# Instala as bibliotecas da Engine B em pasta isolada (não altera nada global).
set -euo pipefail
d="${A3D_HOME:-$HOME/.local/share/advanced-3d-studio}/web"; mkdir -p "$d"; cd "$d"; [ -f package.json ] || echo '{"private":true,"type":"module"}' > package.json
npm install --no-audit --no-fund three@0.180.0 @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer ktx2-encoder sharp
