"use client";
import { useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import { gsap } from "@/motion/gsap";
import type { QuizTopicSummary } from "@/server/services/quiz";
import type { TipoPergunta } from "@/domain/quiz/tipos";
import { Tema, Tipos } from "./tema";
import { montarCena, type Cena } from "./cena";

export type HeroJogo = { mergulha: () => Promise<void>; repousa: () => void; visivel: () => boolean; quadro: () => DOMRect | null };

/** Abertura: a parede e, logo abaixo, tudo o que é preciso para jogar (a matéria, o que cai e o botão), sem rolar. */
export function Hero({ tema, dominados, tipo, onTipo, acao, detalhe, ocupado, onJogar, onTrocar, ref }: { tema: QuizTopicSummary; dominados: number; tipo: TipoPergunta; onTipo: (t: TipoPergunta) => void; acao: string; detalhe: string; ocupado: boolean; onJogar: () => void; onTrocar: () => void; ref: RefObject<HeroJogo | null> }) {
  const raiz = useRef<HTMLElement>(null), tela = useRef<HTMLCanvasElement>(null), cena = useRef<Cena | null>(null);
  useEffect(() => {
    const c = tela.current, r = raiz.current; if (!c || !r) return;
    cena.current = montarCena(c, () => { c.dataset.on = "1"; }); cena.current.entra();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => cena.current?.morre();
    const ctx = gsap.context(() => {
      gsap.from(".jg-hero-pe>*", { y: 46, opacity: 0, duration: 0.8, stagger: 0.08, delay: 0.25, ease: "power4.out", clearProps: "transform,opacity" });
      // a parede fica para trás quando a página sobe
      gsap.to(".jg-parede", { yPercent: 16, ease: "none", scrollTrigger: { trigger: r, start: "top top", end: "bottom top", scrub: true } });
    }, r);
    return () => { ctx.revert(); cena.current?.morre(); };
  }, []);
  useImperativeHandle(ref, () => ({
    mergulha: () => cena.current?.mergulha() ?? Promise.resolve(),
    repousa: () => cena.current?.repousa(),
    quadro: () => tela.current?.parentElement?.getBoundingClientRect() ?? null,
    visivel: () => { const q = tela.current?.getBoundingClientRect(); return !!q && q.bottom > window.innerHeight * 0.35; },
  }), []);
  return (
    <section ref={raiz} className="jg-hero" aria-labelledby="jg-titulo" data-testid="jogo-banner">
      <h1 id="jg-titulo" className="patio-sr">Modo Jogo: complete a lei</h1>
      <button type="button" className="jg-parede" onClick={() => cena.current?.repete()} aria-label="Soltar e encaixar a palavra de novo">
        <picture>
          <source media="(min-width: 768px)" srcSet="/jogo/g/34.webp" />
          <img src="/jogo/p/34.webp" alt="" width={680} height={756} fetchPriority="high" />
        </picture>
        <canvas ref={tela} aria-hidden="true" />
      </button>
      <div className="jg-hero-pe">
        <button type="button" className="jg-alvo" onClick={onTrocar} aria-label={`Matéria: ${tema.title}. Trocar`}><Tema t={tema} m={dominados} fim={<span className="jg-trocar">Trocar</span>} /></button>
        <Tipos valor={tipo} onChange={onTipo} />
        <button type="button" className="jg-jogar" onClick={onJogar} disabled={ocupado} aria-label={`${acao}: ${tema.title}`}><b>{ocupado ? "Preparando" : acao}</b><span>{detalhe}</span></button>
      </div>
    </section>
  );
}
