#!/usr/bin/env python3
"""Sequência de imagens (Blender, OpenCV) + áudio -> MP4.
uso: encode.py 'dir/f%04d.png' saida.mp4 --fps 24 [--audio a.wav] [--reverse] [--scale 1280:720] [--crf 17]"""
import argparse, subprocess
p = argparse.ArgumentParser()
p.add_argument('pattern'); p.add_argument('out'); p.add_argument('--fps', type=float, default=24)
p.add_argument('--start', type=int, default=1); p.add_argument('--audio'); p.add_argument('--reverse', action='store_true')
p.add_argument('--scale'); p.add_argument('--crf', default='17')
a = p.parse_args()
vf = (['reverse'] if a.reverse else []) + ([f'scale={a.scale}:flags=lanczos'] if a.scale else []) + ['scale=out_color_matrix=bt709:out_range=tv', 'format=yuv420p']
cmd = ['ffmpeg', '-v', 'error', '-y', '-framerate', str(a.fps), '-start_number', str(a.start), '-i', a.pattern]
if a.audio: cmd += ['-i', a.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '192k', '-shortest']
cmd += ['-vf', ','.join(vf), '-c:v', 'libx264', '-crf', a.crf, '-preset', 'slow', '-colorspace', 'bt709',
        '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', a.out]
subprocess.run(cmd, check=True); print(a.out)
