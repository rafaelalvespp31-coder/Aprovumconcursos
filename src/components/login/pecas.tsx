"use client";

import { type ReactNode, type RefObject } from "react";
import { gsap } from "@/motion/gsap";

/** Peças comuns às telas de vidro (entrar e criar conta). */
export const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Recusa: o card balança uma vez, como quem diz não, e para. */
export function sacudirCard(de: Element | null) {
  const c = de?.closest(".lg-card");
  if (c && !calmo()) gsap.fromTo(c, { x: 0 }, { keyframes: { x: [0, -11, 9, -6, 3, 0] }, duration: 0.5, ease: "power2.out", clearProps: "transform" });
}

/** A gota branca do foco: escorre até o campo, esticando na direção dele, e assenta. `null` = some. */
export function moverGota(g: HTMLElement | null, el: HTMLElement | null) {
  if (!g) return;
  if (!el) { gsap.to(g, { autoAlpha: 0, duration: 0.22, overwrite: true }); return; }
  const alvo = { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight };
  const visivel = Number(gsap.getProperty(g, "opacity")) > 0.1, dx = alvo.x - Number(gsap.getProperty(g, "x")), dy = alvo.y - Number(gsap.getProperty(g, "y"));
  if (!visivel || calmo()) {
    gsap.killTweensOf(g);
    gsap.set(g, { ...alvo, scaleX: 1, scaleY: 1 });
    gsap.fromTo(g, { autoAlpha: 0, scale: calmo() ? 1 : 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.24, ease: "power3.out" });
    return;
  }
  const e = Math.min(0.5, Math.hypot(dx, dy) / 220), deLado = Math.abs(dx) > Math.abs(dy);
  gsap.timeline({ defaults: { overwrite: "auto" } }).set(g, { width: alvo.width, height: alvo.height, autoAlpha: 1 })
    .to(g, { x: alvo.x, y: alvo.y, duration: 0.55, ease: "elastic.out(1,0.72)" }, 0)
    .to(g, deLado ? { scaleX: 1 + e * 0.5, scaleY: 1 - e * 0.22, duration: 0.12, ease: "power2.out" } : { scaleY: 1 + e, scaleX: 1 - e * 0.22, duration: 0.12, ease: "power2.out" }, 0)
    .to(g, { scaleY: 1, scaleX: 1, duration: 0.5, ease: "elastic.out(1,0.6)" }, 0.12);
}

/** Reposiciona a gota sem animar (quando um aviso novo empurra os campos). */
export function assentarGota(g: HTMLElement | null, dentro: Element | null) {
  const el = document.activeElement?.closest<HTMLElement>(".lg-campo");
  if (g && el && dentro?.contains(el)) gsap.set(g, { x: el.offsetLeft, y: el.offsetTop, width: el.offsetWidth });
}

export function Gota({ ref }: { ref: RefObject<HTMLSpanElement | null> }) {
  return <span ref={ref} className="lg-gota" aria-hidden="true"><i /></span>;
}

/** O visto da marca, que se desenha quando o campo está certo. */
export function Visto({ ok }: { ok: boolean }) {
  return <svg className="lg-visto" data-ok={ok ? "" : undefined} viewBox="0 0 32 24" width="26" height="20" aria-hidden="true"><path d="M3 12.500 11 20.500 29 3" pathLength="1" /></svg>;
}

export function OlhoSenha({ aberto, alternar }: { aberto: boolean; alternar: () => void }) {
  return (
    <button type="button" className="lg-olho" data-aberto={aberto ? "" : undefined} onClick={alternar} aria-label={aberto ? "Ocultar senha" : "Mostrar senha"} aria-pressed={aberto}>
      <svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path className="lg-palp" d="M4 16c3.400-5.300 7.400-8 12-8s8.600 2.700 12 8" />
        <path d="M4 16c3.400 5.300 7.400 8 12 8s8.600-2.700 12-8" />
        <circle className="lg-iris" cx="16" cy="16" r="4" fill="currentColor" stroke="none" />
        <path className="lg-cilio" d="m8.500 21.500-2 3M16 24v3.500m7.500-6 2 3" />
      </svg>
    </button>
  );
}

/** Miolo do botão vermelho: luz, rótulo e o pino com a seta (vira carregamento). Use dentro de um <button> ou <Link> com a classe lg-botao. */
export function MioloBotao({ children }: { children: ReactNode }) {
  return (
    <>
      <span className="lg-botao-luz" aria-hidden="true" />
      <span className="lg-botao-t">{children}</span>
      <span className="lg-pino" aria-hidden="true">
        <svg className="lg-seta" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        <svg className="lg-gira" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><circle cx="24" cy="24" r="19" pathLength="1" /></svg>
      </span>
    </>
  );
}

export function BotaoVidro({ pendente, rotulo, rotuloPendente }: { pendente: boolean; rotulo: string; rotuloPendente: string }) {
  return (
    <button
      type="submit"
      disabled={pendente}
      aria-busy={pendente}
      data-indo={pendente ? "" : undefined}
      className="lg-botao"
      onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }}
    >
      <MioloBotao>{pendente ? rotuloPendente : rotulo}</MioloBotao>
    </button>
  );
}
