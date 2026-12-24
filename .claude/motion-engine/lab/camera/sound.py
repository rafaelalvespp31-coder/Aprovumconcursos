"""Trilhas dos testes de câmera. O ar de cada cena sai da velocidade MEDIDA no track.json; eventos usam os tempos do plano.
uso: sound.py c1-caneta [...]  ->  .work/<teste>/audio.wav"""
from _cam import *; from synth import *; from scipy import signal as sg
def wind(k, D, lo=180, hi=2600, gamma=1.3, seed=0, sig=None):
    """Ruído cujo corte e volume seguem uma curva por quadro (padrão: velocidade no espaço da imagem)."""
    m = measure(k); dm = (m['dist'][1:] + m['dist'][:-1]) / 2; v = np.hypot(m['vel'] / dm, np.radians(m['pan'] + m['orbita'])) + abs(m['zoom']) if sig is None else np.asarray(sig, float); v = v / v.max(); n = int(D * SR); e = np.interp(np.arange(n) / SR, np.arange(len(v)) / k.fps, v)
    x = rng(seed).standard_normal(n + 4096); out = np.zeros(n + 4096); w = np.hanning(2048); fr = np.fft.rfftfreq(2048, 1 / SR)
    for i in range(0, n, 512): fc = lo * (hi / lo) ** e[min(i, n - 1)]; out[i:i + 2048] += w * np.fft.irfft(np.fft.rfft(x[i:i + 2048] * w) * np.exp(-(np.log(np.maximum(fr, 1) / fc) * 1.1) ** 2) * (400 / fc) ** .25)
    return norm(out[:n]) * e ** gamma
def slowed(x, k, D, t0):
    """Reproduz x no relógio da cena (fita que desacelera): afinação e duração caem juntas."""
    n = int(D * SR); T = np.interp(np.arange(n) / SR, np.arange(k.n) / k.fps, k.time) - t0; return np.interp(T * SR, np.arange(len(x)), x, left=0, right=0)
L = lambda c: load(folder(c) + '/track.json')
def c1(k, D):
    m = Mix(D); m.add(wind(k, D, 120, 1500, 1.1), 0, .5, bus='ar').add(pad([55, 82.4, 110], D, 1, 420, 1.5), 0, .20, bus='amb'); z = np.interp(np.arange(int(D * SR)) / SR, np.arange(k.n) / k.fps, np.log(k.focus[0] / k.focus)); f = 220 * 2 ** (z / z.max() * 3); m.add(np.sin(2 * np.pi * np.cumsum(f) / SR) * .5 * (z / z.max()) ** 2, 0, .10, bus='tom')
    m.add(texture(1.6, 2500, 9000, 260, .004, 3) * np.linspace(0, 1, int(1.6 * SR)) ** 2, 3.0, .16, bus='fx').add(modal([1318, 2637, 4186], [.9, .5, .25], d=1.2), 4.32, .30, bus='fx').add(impact(48, .8, .05, 2), 4.30, .32, bus='fx'); return m.reverb('fx', 1.6, .35).reverb('tom', 1.8, .4)
def c2(k, D):
    m = Mix(D); T = np.arange(int(D * SR)) / SR; ph = 2 * np.pi * T / D; p = np.sin(ph); x = sum(np.sin(2 * np.pi * round(f * D) / D * T + i) * (.6 + .4 * np.cos(ph * (i + 1))) for i, f in enumerate((73.4, 110, 146.8, 220, 293.7, 440))); b = m.bus.setdefault('amb', np.zeros((m.n, 2))); x = norm(x) * .22; b[:, 0] += x * np.sqrt((1 - p * .6) / 2); b[:, 1] += x * np.sqrt((1 + p * .6) / 2)
    [m.add(tick(1900 if i % 2 else 2300, i), .02 + i * .5, .20, pan=.7 * np.sin(2 * np.pi * i * .5 / D), bus='rel') for i in range(12)]; [m.add(modal([523 * r_, 1410 * r_, 2790 * r_], [1.2, .6, .3], d=2.2), t_, .13, pan=p_, bus='rel') for t_, p_, r_ in ((70 / 60, .5, 1), (250 / 60, -.5, 1.122))]; return m.reverb('rel', 1.8, .4)
def c3(k, D):
    m = Mix(D); v = measure(k)['vel']; n = int(D * SR); e = np.interp(np.arange(n) / SR, np.arange(len(v)) / k.fps, v / v.max()); bk = np.interp(np.arange(n) / SR, np.arange(k.n) / k.fps, np.abs(k.roll) / 32); f = 175 + 150 * e ** .8 + 75 * bk; ph = 2 * np.pi * np.cumsum(f) / SR; mot = sum(sg.sawtooth(ph * r_ + r_) for r_ in (1, 1.013, 2.02, 2.99)); mot = low(mot, 3400) * (.30 + .70 * e) * np.interp(np.arange(n) / SR, [0, .15, D - .25, D], [.4, 1, 1, .8])
    m.add(norm(mot), 0, .30, bus='drone').add(wind(k, D, 200, 3200, 1.5, 4, sig=v), 0, .55, bus='ar'); [m.add(sweep_noise(.34, 500, 2600, seed=i, peak=.5), t_ - .17, .28, pan=-p_, pan_to=p_, bus='ar') for i, (t_, p_) in enumerate(((.62, .8), (1.35, -.9), (1.75, .9), (2.55, -.8), (3.3, .8)))]
    return m.add(modal([392, 784, 1176], [1.2, .7, .3], d=1.4), 5.45, .26, bus='fx').reverb('drone', .9, .30).reverb('fx', 1.6, .4)
def c4(k, D):
    m = Mix(D); T = np.arange(int(D * SR)) / SR; x = np.interp(T, np.arange(k.n) / k.fps, k.pos[:, 0]) / 4; nt = quintic((.46 - x) / .20); dy = quintic((x - .54) / .20)      # cada quarto tem o próprio ar; a parede corta um e abre o outro
    m.add(low(rng(1).standard_normal(len(T)), 240) * nt, 0, .30, bus='a'); [m.add(tick(2100, i), .1 + i * .5, .30 * float(quintic((.46 - np.interp(.1 + i * .5, T, x)) / .2)), pan=-.3, bus='a') for i in range(6)]; cr = sum(np.sin(2 * np.pi * f * T) for f in (4150, 4290)) * (np.sin(2 * np.pi * 21 * T) > .2) * (np.sin(2 * np.pi * .9 * T) > .1); m.add(low(cr, 6000) * nt, 0, .025, pan=-.7, bus='a')
    m.add(band(rng(2).standard_normal(len(T)), 300, 2400) * dy, 0, .07, bus='b'); m.add(pad([196, 246.9, 293.7, 392], D, 5, 1500, .1) * dy, 0, .20, bus='b'); r = rng(8)
    for t_ in (3.55, 3.9, 4.45, 4.9): b = np.concatenate([norm(np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, int(.07 * SR))) / SR) * np.hanning(int(.07 * SR))) for f0, f1 in ((3300, 4300), (4100, 3200), (3500, 4600))]); m.add(b, t_, .09, pan=r.uniform(-.8, -.2), bus='b')
    return m.add(impact(44, .9, .02, 1), 2.42, .5, bus='fx').add(wind(k, D, 100, 600, 1.4, 7), 0, .30, bus='fx').reverb('b', 1.2, .3)
def c5(k, D):
    S = float(k.time[-1]) + 1; m0 = np.zeros(int(S * SR)); r = rng(3); hit = json.load(open(folder('c5-calendario') + '/track.json'))['instante_da_prova']
    for i in range(46):                                                # uma batida de papel por folha, no relógio da cena
        t0 = hit - .62 if i == 0 else hit - .70 - i * .036 if i <= 16 else hit - 1.30 - ((i - 16) / 30) ** .85 * 2.3
        if t0 < 0: continue
        x = band(r.standard_normal(int(.16 * SR)), 900 + 40 * i, 7000) * np.exp(-np.arange(int(.16 * SR)) / SR * 34) * (1 + .8 * np.sin(2 * np.pi * 46 * np.arange(int(.16 * SR)) / SR)); j = int(t0 * SR); m0[j:j + len(x)] += x[:len(m0) - j] * .7
    m = Mix(D); m.add(norm(slowed(m0, k, D, 0)), 0, .55, bus='fx'); rate = np.gradient(k.time, 1 / k.fps); m.add(wind(k, D, 160, 3000, 1.2, 5, sig=np.r_[rate, rate[-1]]), 0, .50, bus='ar'); n = int(D * SR); e = np.interp(np.arange(n) / SR, np.arange(k.n) / k.fps, rate / 1.7); ph = 2 * np.pi * np.cumsum(38 + 120 * e ** .7) / SR
    m.add(low(sg.sawtooth(ph) + sg.sawtooth(ph * 1.006), 520), 0, .24, bus='tom'); [m.add(impact(46, .5, .02, i), t_, .42, bus='cor') for i, t_ in enumerate((2.62, 2.86, 3.52, 3.76, 4.30))]; return m.add(sweep_noise(1.0, 300, 4200, seed=9, peak=.92), 5.3, .5, bus='ar').reverb('fx', 1.4, .3).reverb('cor', 1., .2)
def c6(k, D):
    m = Mix(D); T = np.arange(int(D * SR)) / SR; z = np.interp(T, np.arange(k.n) / k.fps, np.log(k.focus / k.focus[0]) / np.log(15000)); m.add(texture(1.5, 1800, 7000, 420, .006, 1) * np.linspace(1, 0, int(1.5 * SR)), .0, .26, bus='fx'); u = np.zeros(len(T))
    for o in range(7): f = 55 * 2 ** ((o - z * 5) % 7); u += np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-((((o - z * 5) % 7) - 2.6) / 1.3) ** 2)      # Shepard descendente: afastar-se sem chegar ao fundo
    m.add(norm(u), 0, .26, bus='tom').add(wind(k, D, 110, 900, 1.2, 2), 0, .42, bus='ar'); hall = low(rng(6).standard_normal(len(T)), 700) * quintic((z - .72) / .25); m.add(hall, 0, .16, bus='sala'); r = rng(4)
    for i in range(26): t_ = r.uniform(4.9, D - .3); m.add(texture(.12, 1500, 6000, 300, .005, i), t_, .10 * float(quintic((np.interp(t_, T, z) - .72) / .2)), pan=r.uniform(-.8, .8), bus='sala')
    return m.add(impact(41, 1.2, .02, 1), 6.55, .40, bus='fx').reverb('sala', 2.2, .6).reverb('tom', 1.6, .3)
def c7(k, D):
    m = Mix(D); T = np.arange(int(D * SR)) / SR; pg = texture(1.7, 700, 5200, 520, .012, 1); pg *= np.interp(np.arange(len(pg)) / SR, [0, .2, .85, 1.2, 1.7], [0, .5, 1, .6, 0]); m.add(pg, 1.35, .36, pan=.4, pan_to=-.8, bus='fx'); cr = modal([210, 337, 512, 890], [.12, .1, .08, .05], d=.3); [m.add(cr, 1.55 + i * .13 + .02 * (i % 3), .06, pan=-.3, bus='fx') for i in range(7)]        # papel que range como dobradiça
    m.add(wood(150, 3), 3.02, .5, pan=-.8, bus='fx').add(impact(58, .7, .1, 4), 3.02, .3, pan=-.6, bus='fx'); op = quintic((T - 1.7) / 1.5); m.add(pad([146.8, 220, 293.7, 370], D, 3, 1400, .1) * op, 0, .24, bus='sala').add(band(rng(3).standard_normal(len(T)), 200, 1600) * op, 0, .05, bus='sala').add(low(rng(5).standard_normal(len(T)), 200) * (1 - op), 0, .16, bus='amb').add(wind(k, D, 130, 1100, 1.4, 8), 0, .34, bus='ar')
    [m.add(wood(620, i), t_, .10, pan=.2, bus='sala') for i, t_ in enumerate((3.7, 4.2, 4.7))]; return m.reverb('sala', 2., .5).reverb('fx', .7, .15)
def c8(k, D):
    m = Mix(D); th = 1.32; hit = float(np.interp(th, np.arange(k.n) / k.fps, k.time)); m.add(sweep_noise(.75, 220, 3400, seed=1, peak=.93), th - .70, .60, pan=.25, pan_to=0, bus='ar').add(impact(44, 1.9, .5, 2), th, 1.0, bus='hit').add(wood(120, 4), th, .7, bus='hit').add(impact(30, 2.4, 0, 5), th + .01, .6, bus='hit'); T = np.arange(int(1.6 * SR)) / SR; m.add(low(rng(4).standard_normal(len(T)), 1300) * np.exp(-T * 1.4) * np.minimum(1, T / .02), th + .02, .10, bus='cauda')
    s = np.zeros(int(3 * SR)); r = rng(5); [s.__setitem__(slice(j, j + 2400), s[j:j + 2400] + glass(r.uniform(2600, 4800), .05, i)[:2400] * r.uniform(.3, 1)) for i, j in enumerate((r.uniform(.045, .16, 26) * SR).astype(int))]; m.add(norm(slowed(s, k, D, hit)), 0, .22, bus='cauda')            # clipes caindo, no relógio da cena
    return m.add(texture(.35, 700, 4200, 300, .01, 6), 2.86, .30, bus='ar').add(modal([392, 588, 784, 1176], [1.4, 1., .7, .4], d=1.8), 3.45, .30, bus='fim').add(pad([98, 146.8, 196], D, 2, 700, .8), 0, .10, bus='amb').duck('amb', 'hit', .9, .8).reverb('hit', 1.3, .22).reverb('cauda', 2., .6).reverb('fim', 2., .4)
def c9(k, D):
    z = measure(k)['zoom']; m = Mix(D); T = np.arange(int(D * SR)) / SR; u = np.interp(T, np.arange(k.n) / k.fps, np.log(k.focal / k.focal[0])); u /= u.max(); m.add(low(rng(4).standard_normal(len(T)), 320) * (1 - u) ** 1.5, 0, .10, bus='sala').add(wind(k, D, 140, 3200, 1.2, 9, sig=np.abs(z)), 0, .62, bus='ar')          # a sala some enquanto o ar sobe com a velocidade do zoom
    f = 58 * 2 ** (u * 4); m.add(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.interp(T, [0, .6, 3, 5.6, 6.4], [0, .2, 1, .35, 0]), 0, .16, bus='tom'); g = texture(2.6, 2600, 9500, 380, .003, 5) * np.interp(np.arange(int(2.6 * SR)) / SR, [0, 1.2, 1.9, 2.6], [0, .5, 1, 0]); m.add(g, 4.0, .20, bus='fx')          # fibras de papel surgindo na chegada
    m.add(impact(52, 1.1, .03, 3), 6.1, .34, bus='fim').add(modal([293.7, 440, 587.3, 880], [1.6, 1.2, .8, .4], d=1.6), 6.12, .26, bus='fim').add(pad([73.4, 110, 146.8, 220], D, 2, 620, 1.) * np.clip(u * 1.2, 0, 1), 0, .14, bus='amb'); return m.reverb('sala', 2.4, .5).reverb('fim', 1.8, .4).reverb('tom', 1.4, .3)
if __name__ == '__main__':
    for c in sys.argv[1:]: k = L(c); globals()[c.split('-')[0]](k, k.n / k.fps).export(work(c) + '/audio.wav')
