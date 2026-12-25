import { gsap } from "@/motion/gsap";

/**
 * A parede da lei: 47 quadros renderizados (0 a 13 a palavra voa, 14 a 17 paira, 22 bate no vão, 23 a 34 a luz corre, 35 a 46 a câmera mergulha
 * na letra). Um número só (o quadro) comanda tudo, então dá para interromper, voltar e repetir em qualquer ponto.
 */
export const PAIRA = 16, BATE = 22, PRONTA = 34, FIM = 46;
export interface Cena { entra: () => void; repete: () => void; mergulha: () => Promise<void>; repousa: () => void; morre: () => void }

export function montarCena(tela: HTMLCanvasElement, aoPintar: () => void): Cena {
  const g = tela.getContext("2d"), larga = window.matchMedia("(min-width: 768px)").matches, pasta = larga ? "g" : "p";
  tela.width = larga ? 1080 : 680; tela.height = larga ? 860 : 756;
  const calmo = window.matchMedia("(prefers-reduced-motion: reduce)").matches || !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  const q = Array<HTMLImageElement | undefined>(FIM + 1), est = { f: PRONTA }; let atual = -1, vivo = true, tl: gsap.core.Timeline | null = null, chegou = false;
  const busca = (i: number) => new Promise<void>((ok) => { if (q[i]) return ok(); const m = new Image(); m.decoding = "async"; m.onload = () => { void m.decode().catch(() => undefined).then(() => { q[i] = m; ok(); }); }; m.onerror = () => ok(); m.src = `/jogo/${pasta}/${String(i).padStart(2, "0")}.webp`; });
  const pinta = () => {
    let i = Math.round(est.f); while (i > 0 && !q[i]) i--; const m = q[i]; if (!g || !m || i === atual) return;
    atual = i; g.drawImage(m, 0, 0, tela.width, tela.height); aoPintar();
  };
  const bate = (t: gsap.core.Timeline, em: string) => { t.call(() => { try { navigator.vibrate?.(14); } catch { /* sem vibração */ } }, undefined, em).fromTo(tela, { x: 0, y: 0 }, { keyframes: { x: [0, -5, 4, -2, 0], y: [0, 7, -4, 2, 0] }, duration: 0.4, ease: "power2.out" }, em); };
  const nova = () => { tl?.kill(); tl = gsap.timeline({ onUpdate: pinta }); return tl; };
  return {
    entra() {
      if (calmo) return;
      void Promise.all(Array.from({ length: BATE + 3 }, (_, i) => busca(i))).then(async () => {
        if (!vivo) return;
        if (window.scrollY < 260 && !chegou) {
          est.f = 0; const t = nova();
          t.to(est, { f: PAIRA, duration: 1.05, ease: "power1.out" }).to(est, { f: PAIRA + 1.4, duration: 0.55, ease: "sine.inOut" }).to(est, { f: BATE, duration: 0.24, ease: "none" }).addLabel("bate").to(est, { f: PRONTA, duration: 0.9, ease: "power1.out" });
          bate(t, "bate");
        }
        for (let i = BATE + 3; i <= FIM; i++) await busca(i);
      });
    },
    repete() {
      if (calmo || !q[PRONTA]) return; chegou = true; const t = nova();
      t.to(est, { f: PAIRA, duration: 0.42, ease: "power3.out" }).to(est, { f: PAIRA + 1.4, duration: 0.22, ease: "sine.inOut" }).to(est, { f: BATE, duration: 0.2, ease: "none" }).addLabel("bate").to(est, { f: PRONTA, duration: 0.85, ease: "power1.out" }); bate(t, "bate");
    },
    mergulha() {
      chegou = true; if (calmo || !q[FIM] || !q[PRONTA + 4]) return Promise.resolve();
      return new Promise((ok) => { const t = nova(); if (est.f < BATE) t.to(est, { f: BATE, duration: 0.14, ease: "none" }); est.f = Math.max(est.f, BATE); t.to(est, { f: FIM, duration: 0.62, ease: "power1.in", onComplete: ok }); });
    },
    repousa() { tl?.kill(); if (calmo) return; est.f = PRONTA; pinta(); },
    morre() { vivo = false; tl?.kill(); gsap.killTweensOf(tela); },
  };
}
