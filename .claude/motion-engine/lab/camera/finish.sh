#!/usr/bin/env bash
# Acabamento de um teste de câmera: som, codificação, auditoria do vídeo e auditoria da câmera. uso: finish.sh c1-caneta [repetições do loop]
set -euo pipefail; cd "$(dirname "$0")/../.."; P=.venv/bin/python; C=$1; W=.work/$C; D=lab/camera/$C; $P lab/camera/sound.py "$C" >/dev/null
[ ! -d "$W/frames" ] || $P rendering/encode.py "$W/frames/f%04d.png" "$W/video.mp4" --fps 24 --crf 15 >/dev/null
N=${2:-1}; ffmpeg -v error -y -stream_loop $((N-1)) -i "$W/video.mp4" -stream_loop $((N-1)) -i "$W/audio.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$D/$C.mp4"
$P quality/audit.py "$D/$C.mp4" --out "$D" $([ "$N" -gt 1 ] && echo --loop) | grep -oE '"(quadros_pretos|audio|pontos|emenda_loop).*'
$P camera/qc.py "$D/track.json" --video "$W/video.mp4" $([ -f "$D/folga.json" ] && echo --clearance "$D/folga.json") --out "$D" | grep -oE '"(video|folga|pontos).*'
