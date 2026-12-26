"use client";
/* eslint-disable @next/next/no-img-element -- arte própria do Instrutor */
import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/motion/gsap";
import { Conta } from "./conta";
import { Viva } from "@/components/concursos-palco/viva";
import type { QuizHome, QuizLevel } from "@/server/services/quiz";

const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
/** Falas do Instrutor ao tocar nele (motivação; sem dados inventados). */
const FALAS = ["Missão dada é missão cumprida.", "A banca troca uma palavra. Você não cai.", "Literalidade é munição. Carregue.", "Errar no treino é barato. Na prova, não.", "Foco no artigo. O resto é ruído.", "Cada lacuna certa é terreno conquistado."];

/** Onde o aluno está: a patente com o Instrutor ao lado, e os números de hoje e do total num painel só. */
export function Placar({ level, xp, hoje, meta, streak, total, dominados, hojeSemana }: { level: QuizLevel; xp: number; hoje: number; meta: number; streak: QuizHome["streak"]; total: number; dominados: number; hojeSemana: number }) {
  const ref = useRef<HTMLDivElement>(null), foto = useRef<HTMLImageElement>(null), feitas = 10 - level.toNext, [fala, setFala] = useState(-1);
  useEffect(() => {
    const r = ref.current; if (!r || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      gsap.from(".jg-dez>i>b", { y: -64, rotationX: -80, opacity: 0, duration: 0.62, stagger: 0.045, ease: "bounce.out", scrollTrigger: { trigger: ".jg-dez", start: "top 88%" } });
      gsap.from(".jg-sete>li>span:first-child", { y: 30, opacity: 0, duration: 0.6, stagger: 0.05, ease: "back.out(2)", scrollTrigger: { trigger: ".jg-sete", start: "top 92%" } });
      gsap.fromTo(".jg-instrutor", { yPercent: 14 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".jg-patente", start: "top bottom", end: "top 30%", scrub: 0.5 } });
    }, r);
    const t = setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => { clearTimeout(t); ctx.revert(); };
  }, []);
  const falar = () => { setFala((f) => (f + 1) % FALAS.length); if (foto.current && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) gsap.fromTo(foto.current, { y: 0, rotation: 0 }, { keyframes: { y: [0, -13, 0], rotation: [0, 3, 0] }, duration: 0.42, ease: "power2.out", overwrite: true }); };
  return (
    <div ref={ref} className="jg-placar">
      <section className="jg-patente" aria-label="Sua patente" data-testid="quiz-nivel">
        <button type="button" className="jg-instrutor" onClick={falar} aria-label="Falar com o Instrutor Caveira"><img ref={foto} src="/icons/operador.webp" alt="" width={450} height={724} loading="lazy" /></button>
        <p>Nível {level.level}</p>
        <h2 style={{ "--l": Math.max(6, level.patente.length) } as React.CSSProperties}><Viva texto={level.patente} de={40} ponto={false} /></h2>
        <p className="jg-falta" aria-live="polite" key={fala}>{fala < 0 ? `${level.toNext === 1 ? "Falta 1 questão" : `Faltam ${level.toNext} questões`} para ${level.nextPatente}.` : FALAS[fala]}</p>
        <div className="jg-dez" role="progressbar" aria-label="Progresso até o próximo nível" aria-valuenow={feitas} aria-valuemin={0} aria-valuemax={10}>{Array.from({ length: 10 }, (_, i) => <i key={i} data-on={i < feitas ? "" : undefined}><b /></i>)}</div>
      </section>
      <section className="jg-numeros" aria-label="Seus números" data-testid="jogo-progresso">
        <dl>
          <div><dt>acertos hoje</dt><dd><Conta valor={hoje} /><small>de {meta}</small></dd></div>
          <div><dt>trechos dominados</dt><dd><Conta valor={dominados} /><small>de {total}</small></dd></div>
          <div><dt>XP</dt><dd><Conta valor={xp} /></dd></div>
          <div><dt>{streak.current === 1 ? "dia seguido" : "dias seguidos"}</dt><dd><Conta valor={streak.current} /></dd></div>
        </dl>
        <ol className="jg-sete" aria-label="Últimos 7 dias">{streak.last7.map((on, i) => <li key={i} data-on={on ? "" : undefined} data-hoje={i === 6 ? "" : undefined}><span aria-hidden>{DIAS[(hojeSemana - 6 + i + 14) % 7]}</span><span className="patio-sr">{on ? "estudou" : "não estudou"}</span></li>)}</ol>
        <p>{streak.message}.</p>
      </section>
    </div>
  );
}
