"""Argumentos comuns das cenas em Python: --stills 1,40,90 (prévia 640x360) ou --from/--to para trechos."""
import argparse, os, sys
ENGINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
for d in ('rendering', 'sound', 'simulation', 'typography', 'lab'): sys.path.insert(0, os.path.join(ENGINE, d))
FONTS = os.path.normpath(os.path.join(ENGINE, '../../public/fonts'))
def work(slug): d = os.path.join(ENGINE, '.work', slug); os.makedirs(d, exist_ok=True); return d
def args(end):
    p = argparse.ArgumentParser(); p.add_argument('--stills'); p.add_argument('--from', dest='a', type=int, default=1); p.add_argument('--to', type=int, default=end)
    p.add_argument('--percent', type=int, default=75, help='75 = 960x540 (laboratório); 150 = 1080p'); a = p.parse_args(); a.frames = [int(x) for x in a.stills.split(',')] if a.stills else list(range(a.a, a.to + 1)); return a
def go(slug, a, before=None):
    import bpy, shutil; from blender_scene import render
    out = os.path.join(work(slug), 'preview' if a.stills else 'frames')
    s = bpy.context.scene; s.render.resolution_percentage = 50 if a.stills else a.percent
    if a.stills: shutil.rmtree(out, ignore_errors=True)
    render(out, a.frames, before)
