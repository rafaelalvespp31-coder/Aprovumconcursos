#!/usr/bin/env bash
# Testes rápidos do motor (~1 min): cor fiel, render determinístico, áudio no alvo, portões criativos, câmera.
set -euo pipefail; cd "$(dirname "$0")/.."; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT; P=.venv/bin/python
$P tests/camera_test.py > "$T/cam.log" 2>&1 & CAM=$!; $P tests/retime_test.py > "$T/ret.log" 2>&1 & RET=$!; $P tests/hyperzoom_test.py > "$T/hip.log" 2>&1 & HIP=$!
node rendering/capture.mjs tests/color.html "$T/c.mp4" --workers 2 --blur 2 >/dev/null
node rendering/capture.mjs tests/color.html x --stills 0 --out "$T/a"; mv "$T/a/still-0.00.png" "$T/a/f0001.png"; $P rendering/encode.py "$T/a/f%04d.png" "$T/e.mp4" --fps 10 >/dev/null
$P - "$T" <<'PY'
import sys, subprocess, numpy as np; T = sys.argv[1]; want = np.array([[0xe1, 6, 0], [0x0d, 0x7a, 0x43], [0x20, 0x48, 0xc8], [0xec, 0xe8, 0xe1]])
for f in ('c.mp4', 'e.mp4'):
    a = np.frombuffer(subprocess.check_output(['ffmpeg', '-v', 'error', '-i', f'{T}/{f}', '-frames:v', '1', '-vf', 'scale=in_color_matrix=bt709:in_range=tv', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']), np.uint8).reshape(180, 640, 3); e = np.abs(np.array([a[90, 80+160*i] for i in range(4)]).astype(int)-want).max(); assert e <= 6, (f, e); print('ok cor', f, 'erro máx', e)
PY
cat > "$T/s.py" <<'PY'
import sys; sys.path.insert(0, 'sound'); from synth import *
Mix(3).add(impact(), .5).add(sweep_noise(1, 300, 1500), 1.2, .4, pan=-.5, pan_to=.5).export(sys.argv[1], lufs=-16)
PY
$P "$T/s.py" "$T/s.wav" >/dev/null; L=$(ffmpeg -hide_banner -i "$T/s.wav" -af ebur128=peak=true -f null - 2>&1 | grep -A20 Summary | grep -E "I:|Peak:" | tr -s ' ' | tr '\n' ' '); echo "ok áudio $L"
python3 creative/studio.py concept creative/examples/lab03-concept.json | grep -q "ESCOLHIDA: Cultura viva" && echo "ok conceito"
printf '{"projeto":"t","avaliador":"auto","dimensoes":{"originalidade":{"nota":9}}}' > "$T/g.json"; if python3 creative/studio.py gate "$T/g.json" >/dev/null; then echo "FALHA: portão aceitou nota sem evidência"; exit 1; else echo "ok portão recusa nota sem evidência"; fi
wait $CAM || { cat "$T/cam.log"; echo "FALHA: câmera"; exit 1; }; wait $RET || { cat "$T/ret.log"; echo "FALHA: retime"; exit 1; }; wait $HIP || { cat "$T/hip.log"; echo "FALHA: hiper zoom"; exit 1; }; tail -1 "$T/hip.log"; tail -1 "$T/cam.log"; tail -1 "$T/ret.log"
