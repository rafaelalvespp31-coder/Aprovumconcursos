"""Sound design procedural: cada som é sintetizado a partir de parâmetros físicos, sem banco de efeitos.
Sinais mono float; Mix posiciona, espacializa, comprime (ducking) e normaliza por loudness."""
import json, subprocess, wave
import numpy as np
from scipy import signal as sg

SR = 48000
_t = lambda d: np.arange(int(d * SR)) / SR
def rng(seed): return np.random.default_rng(seed)
def env(d, a, k=4.): t = _t(d); return np.minimum(1, t / max(a, 1e-4)) * np.exp(-k * np.maximum(0, t - a) / d)
def band(x, lo, hi, order=2): return sg.sosfilt(sg.butter(order, [lo, min(hi, SR * .49)], 'band', fs=SR, output='sos'), x)
def low(x, f, order=2): return sg.sosfilt(sg.butter(order, f, 'low', fs=SR, output='sos'), x)
def high(x, f, order=2): return sg.sosfilt(sg.butter(order, f, 'high', fs=SR, output='sos'), x)
def norm(x, p=1.): return x * p / (np.abs(x).max() + 1e-9)


def sweep_noise(d, f0, f1, q=1.2, seed=0, peak=.5):
    """Ar deslocado (whoosh): ruído com filtro varrendo f0->f1; `peak` = instante de passagem (0-1)."""
    n = int(d * SR); x = rng(seed).standard_normal(n); hop = 512; out = np.zeros(n + 2048); w = np.hanning(2048)
    fr = np.fft.rfftfreq(2048, 1 / SR); x = np.pad(x, (0, 2048))
    for i in range(0, n, hop):
        u = i / n; fc = f0 * (f1 / f0) ** u
        out[i:i + 2048] += w * np.fft.irfft(np.fft.rfft(x[i:i + 2048] * w) * np.exp(-(np.log(np.maximum(fr, 1) / fc) * q) ** 2))
    u = np.linspace(0, 1, n); e = np.where(u < peak, (u / peak) ** 2.2, ((1 - u) / (1 - peak)) ** 1.6)
    return norm(out[:n] * e)


def impact(f=55, d=1.2, click=.4, seed=0):
    """Impacto: corpo grave com queda de afinação + estalo de contato."""
    t = _t(d); body = np.sin(2 * np.pi * (f * t + f * 1.6 * .04 * (1 - np.exp(-t / .04)))) * np.exp(-t * 5 / d)
    c = band(rng(seed).standard_normal(len(t)), 900, 6000) * np.exp(-t * 160)
    return norm(body + click * norm(c))


def modal(freqs, decays, gains=None, d=1., strike=.002, seed=0):
    """Corpo ressonante (madeira, vidro, metal): soma de modos amortecidos excitados por um toque."""
    t = _t(d); g = gains or [1 / (i + 1) for i in range(len(freqs))]
    x = sum(a * np.sin(2 * np.pi * f * t + i) * np.exp(-t / k) for i, (f, k, a) in enumerate(zip(freqs, decays, g)))
    return norm(x * np.minimum(1, t / strike) + .15 * rng(seed).standard_normal(len(t)) * np.exp(-t * 400))


def wood(f=420, seed=0):
    r = rng(seed); f *= r.uniform(.94, 1.06); return modal([f, f * 2.57, f * 4.9], [.035, .02, .01], d=.2, seed=seed)
def glass(f=1800, d=1.4, seed=0): return modal([f, f * 2.32, f * 4.25, f * 6.63], [.5, .3, .16, .08], d=d, seed=seed)
def tick(f=2600, seed=0): return modal([f, f * 1.7], [.008, .004], d=.05, seed=seed)


def riser(d, f0=80, f1=640, seed=0):
    t = _t(d); u = t / d; ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (u ** 1.5)) / SR
    return norm((np.sin(ph) + .5 * np.sin(ph * 1.503) + .5 * low(rng(seed).standard_normal(len(t)), 5000)) * u ** 2.5)


def pad(freqs, d, seed=0, bright=1200, attack=1.):
    """Ambiência tonal com batimento lento entre osciladores."""
    t = _t(d); r = rng(seed); x = np.zeros(len(t))
    for f in freqs:
        for k in (-.13, .11): x += sg.sawtooth(2 * np.pi * (f + k * f / 100) * t + r.uniform(0, 6)) * (.8 + .2 * np.sin(2 * np.pi * r.uniform(.05, .2) * t + r.uniform(0, 6)))
    return norm(low(x, bright, 3) * np.minimum(1, t / attack) * np.minimum(1, (d - t) / min(1, d / 3)))


def texture(d, lo, hi, density=40, grain=.02, seed=0):
    """Granulado (tecido, papel, brasa, areia): grãos curtos de ruído distribuídos ao acaso."""
    r = rng(seed); n = int(d * SR); x = np.zeros(n); g = int(grain * SR)
    for s in r.integers(0, max(1, n - g), int(density * d)):
        x[s:s + g] += r.standard_normal(g) * np.hanning(g) * r.uniform(.2, 1)
    return norm(band(x, lo, hi))


class Mix:
    def __init__(self, dur): self.dur = dur; self.n = int(dur * SR); self.bus = {}
    def add(self, x, at, gain=1., pan=0., bus='fx', pan_to=None):
        """gain linear; pan -1..1 (potência constante); pan_to anima a posição durante o som."""
        b = self.bus.setdefault(bus, np.zeros((self.n, 2))); i = int(at * SR)
        if i < 0: x = x[-i:]; i = 0
        x = x[:max(0, self.n - i)]; p = np.linspace(pan, pan if pan_to is None else pan_to, len(x)); a = (p + 1) * np.pi / 4
        b[i:i + len(x), 0] += gain * x * np.cos(a); b[i:i + len(x), 1] += gain * x * np.sin(a); return self
    def reverb(self, bus, d=1.6, wet=.25, seed=9, damp=5000):
        ir = np.stack([low(rng(seed + c).standard_normal(int(d * SR)), damp) * np.exp(-6 * _t(d) / d) for c in (0, 1)], 1)
        ir /= np.sqrt((ir ** 2).sum(0)); b = self.bus[bus]
        self.bus[bus] = b + wet * np.stack([sg.fftconvolve(b[:, c], ir[:, c])[:self.n] for c in (0, 1)], 1); return self
    def duck(self, bus, by, amount=.6, release=.25):
        """Abaixa `bus` quando `by` soa (voz sobre trilha, impacto sobre ambiência)."""
        e = np.abs(self.bus[by]).max(1); e = np.maximum.reduceat(e, np.arange(0, self.n, 240)); k = np.exp(-240 / SR / release)
        for i in range(1, len(e)): e[i] = max(e[i], e[i - 1] * k)
        g = 1 - amount * np.clip(np.repeat(e, 240)[:self.n] / (e.max() + 1e-9), 0, 1); self.bus[bus] *= g[:, None]; return self
    def export(self, path, lufs=-16., tp=-1.5):
        """Dois passes de loudnorm (EBU R128)."""
        x = sum(self.bus.values()); f = int(.01 * SR); x[:f] *= np.linspace(0, 1, f)[:, None]; x[-f * 3:] *= np.linspace(1, 0, f * 3)[:, None]
        x = x / (np.abs(x).max() + 1e-9) * .8; raw = str(path) + '.raw.wav'; write_wav(raw, x)
        nf = f'loudnorm=I={lufs}:TP={tp}:LRA=11'
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', raw, '-af', nf + ':print_format=json', '-f', 'null', '-'], capture_output=True, text=True).stderr
        m = json.loads(r[r.rindex('{'):r.rindex('}') + 1])
        nf += f":measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}:offset={m['target_offset']}"
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', raw, '-af', nf, '-ar', str(SR), str(path)], check=True)
        import os; os.remove(raw); print(path)


def write_wav(path, x):
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
