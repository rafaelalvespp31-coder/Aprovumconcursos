"""Movimentos puros, de resposta conhecida: o medidor tem de separar zoom, dolly e órbita, e a auditoria tem de pegar os defeitos."""
import os, sys, numpy as np; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'camera')); from rig import *; from qc import audit_track
fps, n = 24, 73; t = np.arange(n) / fps; u = ramp(t, 0, 3); O = np.zeros(3); K = lambda name, pos, focal=50., **k: Track(name, fps, np.broadcast_to(np.asarray(pos, float), (n, 3)), k.pop('target', O), focal, **k)
line = lambda a, b: lerp(np.array(a, float), np.array(b, float), u)
def see(k, want, **chk):
    m = measure(k); g = classify(m); assert g == want, (k.name, g, want, m['total'])
    for a, (v, tol) in chk.items(): assert abs(m['total'][a] - v) <= tol, (k.name, a, m['total'][a], v)
    print('ok', f'{k.name:12s}', g, {a: round(m['total'][a], 3) for a in chk})
see(K('zoom', (0, -4, 0), loglerp(35, 105, u)), ['zoom'], zoom_x=(3, .01), paralaxe_acumulada=(0, 1e-9), dolly_m=(0, 1e-9))
see(K('dolly', line((0, -4, 0), (0, -1.333333, 0))), ['dolly'], dolly_x=(3, .02), assunto_cresce_x=(3, .01), paralaxe_acumulada=(np.log(3) / 2, .01), zoom_x=(1, 1e-9))
see(K('orbita', orbit(O, 4, 360 * u, 0)), ['orbita'], orbita_graus=(360, 1.5), dolly_x=(1, .01), zoom_x=(1, 1e-9))
see(K('panoramica', (0, -4, 0), target=np.c_[4 * np.tan(np.radians(30 * u)), np.zeros(n), np.zeros(n)], subject=O), ['panoramica'], panoramica_graus=(30, .2), percurso_m=(0, 1e-9))
p = line((-1, -4, 0), (1, -4, 0)); see(K('lateral', p, target=p + [0, 4, 0], subject=O), ['lateral'], lateral_m=(2, .1))
d = lerp(4, 1.5, u); see(K('dolly zoom', np.c_[0 * d, -d, 0 * d], dolly_zoom(50, 4, d)), ['zoom', 'dolly'], assunto_cresce_x=(1, .001))
# defeitos plantados
pb = lambda k: ' '.join(audit_track(k)[1]); x = t / 3; line2 = np.c_[0 * x, -4 + 2 * x, 0 * x]
assert 'uniforme' in pb(K('linear', line2, declared=['dolly'])) and 'partida mecânica' in pb(K('linear', line2, declared=['dolly']))
y = line((0, -4, 0), (0, -2, 0)).copy(); y[40:] += [.25, 0, 0]; assert 'tranco' in pb(K('salto', y, declared=['dolly']))
assert "não medido: ['dolly']" in pb(K('mentira', (0, -4, 0), loglerp(35, 105, u), declared=['dolly'])); assert pb(K('limpo', line((0, -4, 0), (0, -2, 0)), declared=['dolly'])) == ''
assert 'sem origem' in pb(K('lenta', (0, -4, 0), time=speed([(0, 1), (1, .1), (2, .1), (3, 1)], t)[0], declared=['fixa'])); print('ok defeitos plantados: velocidade uniforme, partida seca, salto, zoom chamado de dolly, câmera lenta sem origem')
s, v = speed([(0, 1), (1, .1), (2, .1), (3, 1)], np.linspace(0, 3, 301)); assert abs(s[-1] - (.55 + .1 + .55)) < 1e-3; P = Path([(0, 0, 0), (1, 0, 0), (1, 3, 0), (4, 3, 1)]); q = P.at(np.linspace(0, 1, 200)); e = np.linalg.norm(np.diff(q, axis=0), axis=1); assert e.std() / e.mean() < .01; print('ok relógio e velocidade por comprimento de arco')
r = 9.; w = 8 / r; a = np.arange(96) / 24 * w; b = bank(np.c_[r * np.cos(a), r * np.sin(a), 0 * a], 24, limit=1e6); assert abs(b[48] - np.degrees(np.arctan(64 / r / G))) < .6; print('ok inclinação de voo: curva à esquerda a 8 m/s, raio 9 m ->', round(b[48], 1), 'graus')
