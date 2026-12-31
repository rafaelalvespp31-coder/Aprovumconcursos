/** Sons da folha, gerados na hora (sem arquivo). Desligados por padrão; só tocam depois que o aluno liga no painel da proposta. */
export const CHAVE_SOM = "aprovum-redacao-som";
type Som = "folha" | "tecla" | "enviar" | "ok";
let ctx: AudioContext | null = null;
export const somLigado = () => { try { return localStorage.getItem(CHAVE_SOM) === "1"; } catch { return false; } };
export const ligarSom = (sim: boolean) => { try { localStorage.setItem(CHAVE_SOM, sim ? "1" : "0"); } catch { /* sem armazenamento */ } if (sim) tocar("ok"); };
export function tocar(s: Som) {
  if (!somLigado()) return; try {
    ctx ??= new AudioContext(); void ctx.resume(); const c = ctx, t = c.currentTime, g = c.createGain(); g.connect(c.destination);
    if (s === "folha" || s === "enviar") { const d = s === "folha" ? 0.42 : 0.6, b = c.createBuffer(1, c.sampleRate * d, c.sampleRate), x = b.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * Math.sin((i / x.length) * Math.PI) ** 2; const n = c.createBufferSource(), f = c.createBiquadFilter(); n.buffer = b; f.type = "bandpass"; f.Q.value = 0.8; f.frequency.setValueAtTime(s === "folha" ? 2600 : 900, t); f.frequency.exponentialRampToValueAtTime(s === "folha" ? 1100 : 3200, t + d); g.gain.value = 0.05; n.connect(f).connect(g); n.start(); return; }
    const o = c.createOscillator(); o.type = "sine"; o.frequency.setValueAtTime(s === "ok" ? 620 : 240, t); if (s === "ok") o.frequency.setValueAtTime(830, t + 0.08); g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (s === "ok" ? 0.28 : 0.06)); o.connect(g); o.start(t); o.stop(t + 0.3);
  } catch { /* sem áudio neste aparelho */ }
}
