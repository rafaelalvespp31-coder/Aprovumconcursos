"""Planejador de câmera: trajetória, óptica, foco e tempo, gravados num único arquivo de poses (track.json).
O mesmo arquivo move a câmera no Blender (blender_rig.py) e no Three.js (track.js) e é auditado por qc.py.

Três coisas que nunca se confundem aqui, porque são canais diferentes:
  zoom  = muda `focal`;            a perspectiva NÃO muda (paralaxe zero)
  dolly = muda a distância em `pos`; a perspectiva muda
  órbita = `pos` gira em volta do assunto e a câmera continua mirando nele
Mundo em metros, eixo z para cima."""
import json
import numpy as np
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter1d

G = 9.81
def quintic(x): x = np.clip(x, 0, 1); return x ** 3 * (x * (6 * x - 15) + 10)
def ramp(t, a, b): return quintic((np.asarray(t, float) - a) / (b - a))
def lerp(a, b, u): a, b = np.asarray(a, float), np.asarray(b, float); u = np.asarray(u, float); return a + (b - a) * (u[..., None] if a.ndim else u)
def loglerp(a, b, u): return a * (b / a) ** np.asarray(u, float)            # escala, distância e focal: sempre em log
def unit(v): return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def speed(keys, t):
    """Curva de velocidade. keys = [(instante, velocidade)...]; quíntica entre chaves (aceleração zero em cada chave).
    Devolve (integral, velocidade) nos instantes t. Serve ao trajeto (metros) e ao relógio da cena (speed ramp)."""
    k = np.array(sorted(keys), float); T = np.linspace(min(0, k[0, 0]), max(k[-1, 0], float(np.max(t))), 20001); v = np.full(len(T), k[0, 1])
    for (a, va), (b, vb) in zip(k[:-1], k[1:]): v = np.where(T >= a, va + (vb - va) * quintic((T - a) / max(b - a, 1e-9)), v)
    S = np.r_[0, np.cumsum((v[1:] + v[:-1]) / 2 * np.diff(T))]; return np.interp(t, T, S), np.interp(t, T, v)
def progress(keys, t): s, _ = speed(keys, t); return s / s[-1]              # 0..1 ao fim do último instante


class Path:
    """Curva C2 por pontos, percorrida por comprimento de arco (velocidade espacial = a que você pediu)."""
    def __init__(self, pts, closed=False):
        P = np.array(pts, float); P = np.vstack([P, P[:1]]) if closed else P
        q = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1) ** .5)]; self.f = CubicSpline(q, P, bc_type='periodic' if closed else 'natural')
        self.q = np.linspace(0, q[-1], 8001); X = self.f(self.q); self.L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(X, axis=0), axis=1))]; self.length = self.L[-1]
        self.knots = np.interp(q, self.q, self.L) / self.length                # fração do trajeto em que passa por cada ponto
    def at(self, u): return self.f(np.interp(np.asarray(u) * self.length, self.L, self.q))


def orbit(center, radius, az, el):
    """Posições em volta de `center`; az/el em graus, radius em metros (escalares ou curvas)."""
    a, e = np.radians(az), np.radians(el); r = np.asarray(radius, float)
    return np.asarray(center, float) + np.stack(np.broadcast_arrays(r * np.cos(e) * np.cos(a), r * np.cos(e) * np.sin(a), r * np.sin(e)), -1)


def dolly_zoom(focal0, d0, d): return focal0 * np.asarray(d) / d0             # assunto do mesmo tamanho enquanto a distância muda


def bank(pos, fps, gain=1., limit=35., smooth=.18):
    """Inclinação (graus) de voo coordenado: atan(aceleração lateral / g). Curva fechada e rápida inclina mais; reta, nada."""
    v = np.gradient(gaussian_filter1d(pos, smooth * fps, axis=0, mode='nearest'), 1 / fps, axis=0); a = np.gradient(v, 1 / fps, axis=0)
    h = unit(np.c_[v[:, :2], np.zeros(len(v))]); left = np.c_[-h[:, 1], h[:, 0], np.zeros(len(v))]
    r = np.degrees(np.arctan(gain * (a * left).sum(1) / G)); return gaussian_filter1d(limit * np.tanh(r / limit), smooth * fps, mode='nearest')


def shake(t, t0, amp, freq=9., decay=7., seed=0):
    """Tremor de impacto: resposta amortecida a UM golpe em t0 (não é ruído). Devolve (n, 3)."""
    r = np.random.default_rng(seed); x = np.maximum(0, np.asarray(t, float) - t0); e = np.exp(-decay * x) * (np.asarray(t) >= t0)
    return amp * np.stack([e * np.sin(2 * np.pi * freq * k * x) * s for k, s in zip((1., 1.31, .83), np.sign(r.uniform(-1, 1, 3)))], -1)


def handheld(t, amp=.01, seed=0):
    n = lambda k: (np.sin(t * 1.31 + k * 7.1) + .6 * np.sin(t * 2.73 + k * 3.7) + .3 * np.sin(t * 5.17 + k * 1.9)) / 1.9
    return amp * np.stack([n(seed + 1), n(seed + 2), n(seed + 3)], -1)


def basis(pos, target, up=(0, 0, 1), roll=0.):
    """Eixos (direita, cima, frente) por quadro. roll > 0 inclina para a esquerda. `up` pode variar por quadro (vista zenital)."""
    f = unit(np.asarray(target, float) - pos); U = np.broadcast_to(np.asarray(up, float), f.shape); r = unit(np.cross(f, U)); u = np.cross(r, f)
    a = np.radians(np.broadcast_to(roll, len(f)))[:, None]; return r * np.cos(a) + u * np.sin(a), u * np.cos(a) - r * np.sin(a), f


def quats(r, u, f):
    from scipy.spatial.transform import Rotation
    q = Rotation.from_matrix(np.stack([r, u, -f], -1)).as_quat()[:, [3, 0, 1, 2]]                 # câmera olha para -Z, cima = +Y
    for i in range(1, len(q)):
        if (q[i] * q[i - 1]).sum() < 0: q[i] *= -1
    return q


class Track:
    """Uma tomada. `declared` = o que o diretor diz que ela é; qc.py mede e compara."""
    def __init__(self, name, fps, pos, target, focal=35., roll=0., up=(0, 0, 1), focus=None, fstop=None, time=None, subject=None, declared=(), events=(), loop=False,
                 cut_in=False, cut_out=False, sensor=36., intent='', slow_motion=None):
        n = len(pos); full = lambda x: np.broadcast_to(np.asarray(x, float), n).copy()
        self.name, self.fps, self.pos, self.n = name, fps, np.asarray(pos, float), n; tg = np.broadcast_to(np.asarray(target, float), (n, 3))
        self.r, self.u, self.f = basis(self.pos, tg, up, roll); self.q = quats(self.r, self.u, self.f); self.target = tg.copy(); self.focal = full(focal); self.roll = full(roll)
        S = tg if subject is None else np.broadcast_to(np.asarray(subject, float), (n, 3)); self.subject = S.copy()
        self.focus = np.linalg.norm(S - self.pos, axis=1) if focus is None else (full(focus) if np.ndim(focus) < 2 else ((np.asarray(focus) - self.pos) * self.f).sum(1))
        self.fstop = None if fstop is None else full(fstop); self.time = np.arange(n) / fps if time is None else np.asarray(time, float)
        self.meta = dict(declarado=list(declared), eventos=[list(e) for e in events], loop=loop, corte_na_entrada=cut_in, corte_na_saida=cut_out, sensor=sensor, intencao=intent, camera_lenta=slow_motion)
    def save(self, path):
        g = lambda a: np.round(a, 6).tolist()
        json.dump(dict(nome=self.name, fps=self.fps, quadros=self.n, duracao=round(self.n / self.fps, 3), **self.meta, pos=g(self.pos), quat_wxyz=g(self.q), alvo=g(self.target), assunto=g(self.subject),
                       focal_mm=g(self.focal), foco_m=g(self.focus), fstop=None if self.fstop is None else g(self.fstop), roll=g(self.roll), tempo_cena=g(self.time)), open(path, 'w'), ensure_ascii=False)
        return self


def load(path):
    d = json.load(open(path)); a = lambda k: np.array(d[k], float)
    return Track(d['nome'], d['fps'], a('pos'), a('alvo'), a('focal_mm'), a('roll'), up=_up(a('quat_wxyz'), a('roll')), focus=a('foco_m'), fstop=None if d['fstop'] is None else a('fstop'), time=a('tempo_cena'),
                 subject=a('assunto'), declared=d['declarado'], events=d['eventos'], loop=d['loop'], cut_in=d['corte_na_entrada'], cut_out=d['corte_na_saida'], sensor=d['sensor'], intent=d['intencao'], slow_motion=d['camera_lenta'])
def _up(q, roll):
    from scipy.spatial.transform import Rotation
    M = Rotation.from_quat(q[:, [1, 2, 3, 0]]).as_matrix(); a = np.radians(roll)[:, None]; return M[:, :, 1] * np.cos(a) + M[:, :, 0] * np.sin(a)


# ---------- medidas ----------
def measure(k):
    """Decompõe a tomada em zoom, dolly, órbita, lateral, panorâmica e roll, por quadro e no total."""
    dt = 1 / k.fps; D = k.subject - k.pos; d = np.linalg.norm(D, axis=1); s = D / d[:, None]
    dp = np.diff(k.pos, axis=0); dm = (d[1:] + d[:-1]) / 2; sm = unit(s[1:] + s[:-1]); along = (dp * sm).sum(1); perp = dp - along[:, None] * sm; w = np.linalg.norm(perp, axis=1) / dm
    dz = np.diff(np.log(k.focal)); df = np.diff(k.f, axis=0); ds = -perp / dm[:, None]                    # giro da linha até o assunto causado só pela câmera
    share = np.where(w > 1e-7, np.clip((df * ds).sum(1) / np.maximum(w ** 2, 1e-14), 0, 1), 0); pan = np.linalg.norm(df - share[:, None] * ds, axis=1)
    level = unit(np.cross(k.f, [0, 0, 1.])); tilt = np.degrees(np.arctan2((k.r * np.cross(level, k.f)).sum(1), (k.r * level).sum(1))); ok = np.abs(k.f[:, 2]) < .985
    size = lambda dist: np.log(k.focal / dist)
    # paralaxe: quanto o assunto cresce A MAIS que um fundo ao dobro da distância. Zoom puro = 0 por definição.
    par = along / dm - along / (2 * dm)
    tot = dict(zoom_x=float(k.focal.max() / k.focal.min()), dolly_x=float(np.exp(np.abs(np.cumsum(np.r_[0, along / dm])).max())), dolly_m=float(np.abs(along).sum()), orbita_graus=float(np.degrees((w * share).sum())),
               lateral_m=float((np.linalg.norm(perp, axis=1) * (1 - share)).sum()), panoramica_graus=float(np.degrees(pan.sum())), roll_max_graus=float(np.abs(tilt[ok]).max()) if ok.any() else 0.,
               percurso_m=float(np.linalg.norm(dp, axis=1).sum()), paralaxe_acumulada=float(np.abs(par).sum()), assunto_cresce_x=float(np.exp(np.ptp(size(d)))))
    tot['ampliacao_total_x'] = tot['assunto_cresce_x']
    return dict(zoom=dz / dt, dolly=along / dm / dt, orbita=np.degrees(w * share) / dt, lateral=np.linalg.norm(perp, axis=1) * (1 - share) / dt, pan=np.degrees(pan) / dt, vel=np.linalg.norm(dp, axis=1) / dt, dist=d, tilt=np.where(ok, tilt, 0), total=tot)


def classify(m):
    t = m['total']; o = []
    if t['zoom_x'] > 1.05: o.append('zoom')
    if t['dolly_x'] > 1.08: o.append('dolly')
    if t['orbita_graus'] > 12: o.append('orbita')
    if t['lateral_m'] > .15 * float(np.median(m['dist'])): o.append('lateral')
    if t['panoramica_graus'] > 12: o.append('panoramica')
    if t['roll_max_graus'] > 4: o.append('roll')
    return o or ['fixa']


def dof(focal, fstop, focus, coc=.03):
    """Limites de nitidez (m) no modelo da câmera virtual (o do Cycles): abertura = focal / fstop, sem distância mínima de foco."""
    q = coc / 1000 * focus / (focal / 1000 / fstop * focal / 1000); return focus / (1 + q), np.where(q < 1, focus / np.maximum(1 - q, 1e-9), np.inf)
def real_lens(focal, focus): return focus >= 2 * focal / 1000                 # além de 1:1 (foco a menos de 2x a focal) nenhuma macro comum chega: só câmera virtual


def zoom_budget(src_px, out_px, factor):
    """Zoom digital: quanto a fonte aguenta. 1 pixel de origem por pixel de saída é o limite sem inventar detalhe."""
    lim = src_px / out_px; return dict(limite_sem_perda=round(lim, 2), pedido=factor, pixels_de_origem_por_pixel=round(lim / factor, 2),
        veredito='ok' if factor <= lim else 'aceitável em movimento, amoleceu' if factor <= 1.5 * lim else 'recusado: refaça a tomada, use outra foto mais próxima ou uma passagem de escala')


if __name__ == '__main__':
    import argparse; p = argparse.ArgumentParser(description='Orçamento de zoom digital'); p.add_argument('src_px', type=int); p.add_argument('out_px', type=int); p.add_argument('factor', type=float); a = p.parse_args(); print(json.dumps(zoom_budget(a.src_px, a.out_px, a.factor), ensure_ascii=False))
