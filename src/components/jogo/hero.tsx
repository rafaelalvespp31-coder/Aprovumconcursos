"use client";
import { useEffect, useImperativeHandle, useRef, type RefObject } from "react";
import { gsap } from "@/motion/gsap";
import { montarCena, type Cena } from "./cena";

export type HeroJogo = { mergulha: () => Promise<void>; repousa: () => void; visivel: () => boolean; quadro: () => DOMRect | null };

/** Abertura: a primeira jogada é o próprio título. Tocar na parede solta a palavra e encaixa de novo. */
export function Hero({ alvo, detalhe, acao, ocupado, onJogar, onTrocar, ref }: { alvo: string; detalhe: string; acao: string; ocupado: boolean; onJogar: () => void; onTrocar: () => void; ref: RefObject<HeroJogo | null> }) {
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
        <p>Toda questão é uma frase da lei com palavras faltando. Encaixe as certas antes que o tempo acabe.</p>
        <button type="button" className="jg-jogar" onClick={onJogar} disabled={ocupado}><b>{acao}</b><span><i>{alvo}</i>{detalhe}</span></button>
        <button type="button" className="jg-liso" onClick={onTrocar}>Trocar matéria ou tipo</button>
      </div>
    </section>
  );
}
