#!/usr/bin/env bash
# Monta o hiper zoom: 4K a 60 qps a partir dos níveis, som, versão leve em 1080p ($C.mp4) e auditorias. uso: finish.sh (depois de page.py e scene.py)
set -euo pipefail; cd "$(dirname "$0")/../../.."; P=.venv/bin/python; C=c9-hiperzoom; W=.work/$C; D=lab/camera/$C
$P lab/camera/sound.py $C >/dev/null & $P camera/hyperzoom.py compose $D/plano.json $W/niveis $W/master.mp4 --crf 14 | cut -c1-330; wait; cp $W/master.hiperzoom.json $D/$C.hiperzoom.json
ffmpeg -v error -y -i $W/master.mp4 -i $W/audio.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest -movflags +faststart $W/$C-4k60.mp4
ffmpeg -v error -y -i $W/$C-4k60.mp4 -vf scale=1920:1080:flags=lanczos -c:v libx264 -crf 17 -preset medium -g 99999 -sc_threshold 0 -force_key_frames source -pix_fmt yuv420p -color_primaries bt709 -color_trc bt709 -colorspace bt709 -c:a copy -movflags +faststart $D/$C.mp4
$P quality/audit.py $D/$C.mp4 --out $D | grep -oE '"(quadros_pretos|audio|pontos).*'; $P camera/qc.py $D/track.json --video $W/master.mp4 --out $D | grep -oE '"(medido|pontos).*' | cut -c1-200
ls -la $W/$C-4k60.mp4 $D/$C.mp4
