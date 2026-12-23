"""C6 · Mudança de escala. De uma bolinha de grafite de 4 mm até o salão inteiro, 15 mil vezes, num único recuo contínuo.
O gabarito e o salão têm o MESMO desenho: quem marcou C na questão 5 é a pessoa sentada na cadeira C da fila 5.
É DOLLY (a câmera sobe de 3,6 mm a 54 m). Nenhum zoom: a focal é fixa."""
import os, sys; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); from _cam import *
SLUG = 'c6-gabarito'; fps, END = 24, 180; t = np.arange(END) / fps
SX, SY, MM = 1.4, 2.18, .009 / 1.4                                      # passo no salão (m) e a escala do papel: 9 mm por bolinha -> 1:155,6
seat = lambda b, r, j: np.array([(b * 7 + j - 9) * SX, -(r - 4.5) * SY]); me = (1, 4, 2); P = seat(*me); sheet_c = P + [0, .62]; B = sheet_c + seat(*me) * MM     # x, y no plano do chão; y = norte
ZS = .7462; d0, d1 = .0036, 54.; u = progress([(0, 0), (.9, .55), (2.2, 1.), (5.0, 1.), (7.46, 0)], t); d = loglerp(d0, d1, u); q = (d - d0) / (d1 - d0)
C = np.array([0., 1.1]); xy = B + (C - B) * q[:, None]; pos = np.c_[xy, ZS + d]; g = np.radians(lerp(52, 0, quintic(u / .52))); up = np.c_[np.sin(g), np.cos(g), 0 * g]
k = Track(SLUG, fps, pos, np.c_[xy, 0 * d + ZS], focal=35, up=up, subject=np.array([*B, ZS]), declared=['dolly'], intent='um ponto de grafite, visto de longe, é uma pessoa; e o salão é um gabarito').save(folder(SLUG) + '/track.json')
r = np.random.default_rng(12); fill = [[int(r.integers(0, 5)) for _ in range(10)] for _ in range(3)]; fill[1][4] = 2; fill[0][4], fill[2][4] = 4, 0
d_ = json.load(open(folder(SLUG) + '/track.json')); d_.update(SX=SX, SY=SY, MM=MM, P=P.tolist(), sheet=sheet_c.tolist(), B=B.tolist(), ZS=ZS, eu=me, marcadas=fill, recuo_x=round(d1 / d0)); json.dump(d_, open(folder(SLUG) + '/track.json', 'w')); print('recuo', round(d1 / d0), 'x')
