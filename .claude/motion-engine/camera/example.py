"""Exemplo mínimo: revelação em 4 s que combina dolly e órbita, com foco no assunto. uso: python example.py [saida/track.json]
Depois: python qc.py saida/track.json --out saida"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from rig import *; import numpy as np
fps, n = 24, 97; t = np.arange(n) / fps; assunto = np.array([0, 0, .9])                       # metros, z para cima
u = progress([(0, 0), (1.3, 1), (4.0, 0)], t)                                                 # curva de velocidade: arrancada curta, freada longa
pos = orbit(assunto, loglerp(4.5, 1.2, u), lerp(-120, -65, u), lerp(24, 8, u))                # distância em log; azimute e altura em graus
k = Track('exemplo', fps, pos, assunto, focal=40, fstop=2.8, subject=assunto, declared=['dolly', 'orbita'], intent='o objeto parece comum até se ver o outro lado')
p = sys.argv[1] if len(sys.argv) > 1 else 'track.json'; os.makedirs(os.path.dirname(os.path.abspath(p)), exist_ok=True); k.save(p); m = measure(k); print(p, classify(m), {a: round(b, 2) for a, b in m['total'].items()})
