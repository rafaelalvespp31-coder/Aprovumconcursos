"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Caveira que desce junto com a rolagem da home e agarra a borda de um card.
 * Três poses (recortes do chat): em pé → agachada alcançando → pendurada espiando por cima do card.
 * Tudo por posição calculada a cada rolagem (transform), sem estado do React.
 * Medidas em pixels da imagem recortada (w,h); (hx,hy) = centro da caveira (alinha as poses); corte = linha do card.
 */
const POSES = [
  { id: "em-pe", src: "/home/caveira-op/pose-em-pe.webp", w: 644, h: 1499, hx: 379, hy: 194 },
  { id: "alcanca", src: "/home/caveira-op/pose-alcanca.webp", w: 851, h: 1282, hx: 454, hy: 261 },
  { id: "espia", src: "/home/caveira-op/pose-espia.webp", w: 998, h: 566, hx: 530, hy: 239 },
] as const;
const CORTE = 491; // y (na pose "espia") onde o corpo some atrás do card
const ALVO = 1; // 2º card da home

const lim = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const suave = (v: number, a: number, b: number) => { const t = lim((v - a) / (b - a)); return t * t * (3 - 2 * t); };

export default function CaveiraDescida() {
  const [pronto, setPronto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- o portal só existe no cliente
  useEffect(() => { setPronto(true); }, []);

  useEffect(() => {
    if (!pronto) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = raiz.current;
    if (!el) return;
    const imgs = POSES.map((p) => el.querySelector<HTMLElement>(`[data-pose="${p.id}"]`)!);
    // a rolagem da home acontece dentro de .hc (altura da tela); relida a cada quadro, pois o elemento pode ser recriado
    const rolante = () => document.querySelector<HTMLElement>(".hc");
    const topo = () => Math.max(window.scrollY, rolante()?.scrollTop ?? 0);
    let ultimoS = -1;
    let raf = 0;
    let preso = false;
    let timer = 0;

    // páginas curtas (desktop quase não rolam): a descida toca por tempo, disparada ao rolar; nas longas, acompanha a rolagem
    let uTempo = 0, alvoTempo = 0, ultimo = 0, disparo = false;
    const maxRolagem = () => { const r = rolante(); return Math.max(document.documentElement.scrollHeight - window.innerHeight, r ? r.scrollHeight - r.clientHeight : 0); };

    const quadro = (agoraMs = performance.now()) => {
      raf = 0;
      const mentor = document.querySelector<HTMLElement>(".hc-mentor");
      const fig = mentor?.querySelector<HTMLElement>(".hc-robo");
      const card = document.querySelectorAll<HTMLElement>(".hc-cards .hc-card")[ALVO];
      if (!mentor || !fig || !card) { el.style.opacity = "0"; return; }
      const vh = window.innerHeight;
      const s = Math.max(0, topo());
      const cr = card.getBoundingClientRect();
      const fr = fig.getBoundingClientRect();
      const curta = maxRolagem() < 200 && !reduz;

      let u: number;
      if (curta) {
        if (s <= 6 && !disparo) alvoTempo = 0; else alvoTempo = 1;
        const dt = ultimo ? Math.min(64, agoraMs - ultimo) : 16;
        ultimo = agoraMs;
        uTempo += Math.sign(alvoTempo - uTempo) * Math.min(Math.abs(alvoTempo - uTempo), dt / 1500);
        u = uTempo;
        if (uTempo !== alvoTempo) raf = requestAnimationFrame(quadro); else ultimo = 0;
      } else {
        u = lim(s / Math.max(120, Math.min(maxRolagem() * 0.8, vh * 0.55)));
      }

      // a figura do herói some nos primeiros instantes; a da descida assume
      const entra = curta ? suave(u, 0, 0.1) : suave(s, 6, 70);
      mentor.style.setProperty("--cv-hero", String(1 - entra));
      const fora = cr.bottom < -20 || cr.top > vh * 3;
      el.style.opacity = fora ? "0" : String(entra);
      if (fora || entra === 0) return;

      // cabeça no herói (topo da página) → ponto de partida; escala aproxima e encolhe até encaixar no card
      const xs = fr.left + fr.width * 0.515;
      const ys = fr.top + fr.height * 0.11 + s;
      const larg = cr.width;
      const t = u;
      const S = (larg * 0.66) / 998 + ((larg * 0.62) / 998 - (larg * 0.66) / 998) * t;
      const pd = cr.top - (CORTE - POSES[2].hy) * S;
      const y = ys + (pd - ys) * suave(t, 0, 1);
      const xd = cr.left + larg * 0.64;
      const x = xs + (xd - xs) * suave(t, 0.1, 1);

      const wC = suave(t, 0.85, 0.97);
      const wB = suave(t, 0.3, 0.42) - wC;
      const wA = 1 - suave(t, 0.3, 0.42);
      const pesos = [wA, wB, wC];
      POSES.forEach((p, i) => {
        const im = imgs[i];
        if (!im) return;
        im.style.opacity = String(Math.max(0, pesos[i] ?? 0));
        im.style.transform = `translate3d(${(x - p.hx * S).toFixed(1)}px, ${(y - p.hy * S).toFixed(1)}px, 0) scale(${S.toFixed(4)})`;
      });

      // encaixou: o card cede um pouco, como se a caveira puxasse a borda
      const agora = t >= 0.97;
      if (agora && !preso) {
        card.classList.add("cv-agarrou");
        window.clearTimeout(timer);
        timer = window.setTimeout(() => card.classList.remove("cv-agarrou"), 700);
      }
      preso = agora;
      if (agora) el.dataset.preso = ""; else delete el.dataset.preso;
    };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(quadro); };
    // página sem rolagem nenhuma: a roda do mouse já dispara a descida
    const aoRolar = (e: WheelEvent) => { if (maxRolagem() >= 8) return; disparo = e.deltaY > 0 || (disparo && topo() > 6); pedir(); };
    pedir();
    document.addEventListener("scroll", pedir, { passive: true, capture: true });
    document.addEventListener("touchmove", pedir, { passive: true });
    const vigia = window.setInterval(() => { const t = topo(); if (t !== ultimoS) { ultimoS = t; pedir(); } }, 120);
    window.addEventListener("resize", pedir);
    window.addEventListener("wheel", aoRolar, { passive: true });
    const re = window.setTimeout(pedir, 900); // depois da animação de entrada dos cards
    return () => {
      document.removeEventListener("scroll", pedir, true);
      document.removeEventListener("touchmove", pedir);
      window.clearInterval(vigia);
      window.removeEventListener("resize", pedir);
      window.removeEventListener("wheel", aoRolar);
      window.clearTimeout(re);
      window.clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
      document.querySelector<HTMLElement>(".hc-mentor")?.style.removeProperty("--cv-hero");
    };
  }, [pronto]);

  if (!pronto) return null;
  return createPortal(
    <div ref={raiz} className="cv-desc" aria-hidden>
      {POSES.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element -- recorte da pose (WebP em public/home/caveira-op)
        <img key={p.id} data-pose={p.id} className="cv-pose" src={p.src} alt="" width={p.w} height={p.h} decoding="async" draggable={false} style={{ width: p.w, height: p.h, opacity: 0 }} />
      ))}
    </div>,
    document.body,
  );
}
