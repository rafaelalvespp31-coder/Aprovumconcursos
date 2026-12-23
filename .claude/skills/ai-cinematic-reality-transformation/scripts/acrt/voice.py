"""Modulo E: transformacao vocal que preserva duracao (e portanto o sincronismo labial) + som ambiente."""
import numpy as np
import parselmouth
from parselmouth.praat import call

from .common import run

SR = 44100


def convert(src_wav, dst_wav, formant=0.9, pitch_median=95, pitch_range=0.9):
    """formant < 1 alonga o trato vocal (voz mais encorpada); pitch_range < 1 deixa a fala mais contida."""
    s = parselmouth.Sound(str(src_wav))
    out = call(s, "Change gender", 65, 450, formant, pitch_median, pitch_range, 1.0)
    call(out, "Save as WAV file", str(dst_wav))


def ambience(dst_wav, seconds, seed=3):
    """Tom de sala + cidade distante, sintetizados (sem banco de audio, sem licenca de terceiros)."""
    rng = np.random.default_rng(seed)
    n = int(seconds * SR)
    f = np.fft.rfftfreq(n, 1 / SR)
    ch = []
    for _ in range(2):
        spec = np.fft.rfft(rng.standard_normal(n))
        room = np.fft.irfft(spec * (1 / np.maximum(f, 30)) * np.exp(-f / 900), n)
        hum = np.fft.irfft(spec * np.exp(-((f - 85) / 45) ** 2), n)
        x = room / room.std() + 0.6 * hum / hum.std() * (1 + 0.35 * np.sin(2 * np.pi * np.arange(n) / SR / 5.3))
        ch.append(x)
    x = np.stack(ch) / 4 * 0.05
    fade = np.minimum(1, np.minimum(np.arange(n), n - np.arange(n)) / (0.5 * SR))
    parselmouth.Sound(x * fade, SR).save(str(dst_wav), parselmouth.SoundFileFormat.WAV)


def build_track(source, has_voice, start, seconds, cfg, workdir):
    """Devolve o wav final da cena, ou None quando nao ha voz nem ambiente."""
    parts = []
    if has_voice:
        raw = workdir / "voice_src.wav"
        run(["ffmpeg", "-v", "error", "-y", "-ss", start, "-t", seconds, "-i", source, "-vn", "-ac", "1", "-ar", SR, raw])
        voice = raw
        if cfg.get("voice"):
            voice = workdir / "voice_out.wav"
            convert(raw, voice, **{k: v for k, v in cfg["voice"].items() if k in ("formant", "pitch_median", "pitch_range")})
        parts.append(voice)
    if cfg.get("ambience"):
        amb = workdir / "ambience.wav"
        ambience(amb, seconds)
        parts.append(amb)
    if not parts:
        return None
    out = workdir / "audio.wav"
    ins = [a for p in parts for a in ("-i", p)]
    mix = f"amix=inputs={len(parts)}:normalize=0," if len(parts) > 1 else ""
    norm = "loudnorm=I=-16:TP=-1.5:LRA=11," if has_voice else ""
    run(["ffmpeg", "-v", "error", "-y", *ins, "-filter_complex", f"{mix}{norm}aresample={SR},apad,atrim=0:{seconds}", "-ac", "2", out])
    return out
