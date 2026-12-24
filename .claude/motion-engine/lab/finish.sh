#!/usr/bin/env bash
# Acabamento de um experimento em Blender: finish.sh 05 05-prensa [repetições do loop] [segundos cortados do início]
set -euo pipefail; cd "$(dirname "$0")/.."; P=.venv/bin/python; W=.work/$1; $P lab/sound.py "$1" >/dev/null
$P rendering/encode.py "$W/frames/f%04d.png" "$W/video.mp4" --fps 24 --crf 15 >/dev/null
[ -z "${4:-}" ] || { ffmpeg -v error -y -ss "$4" -i "$W/video.mp4" -c:v libx264 -crf 15 -colorspace bt709 -color_primaries bt709 -color_trc bt709 "$W/cut.mp4"; mv "$W/cut.mp4" "$W/video.mp4"; }
ffmpeg -v error -y -stream_loop $((${3:-1}-1)) -i "$W/video.mp4" -ss "${4:-0}" -i "$W/audio.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "lab/renders/$2.mp4"
$P quality/audit.py "lab/renders/$2.mp4" --out lab/audits $([ "${3:-1}" -gt 1 ] && echo --loop) | grep -oE '"(quadros_pretos|audio|pontos|emenda_loop).*'
