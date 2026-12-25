"use client";
/* eslint-disable @next/next/no-img-element -- arte própria do Instrutor */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/motion/gsap";
import { Conta } from "./conta";
import { Viva } from "@/components/concursos-palco/viva";
import type { QuizHome, QuizLevel } from "@/server/services/quiz";

const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
/** Falas do Instrutor ao tocar nele (motivação; sem dados inventados). */
const FALAS = ["Missão dada é missão cumprida.", "A banca troca uma palavra. Você não cai.", "Literalidade é munição. Carregue.", "Errar no treino é barato. Na prova, não.", "Foco no artigo. O resto é ruído.", "Cada lacuna certa é terreno conquistado."];

export function Placar({ level, xp, hoje, meta, streak, total, dominados, onRanking, hojeSemana }: { level: QuizLevel; xp: number; hoje: number; meta: number; streak: QuizHome["streak"]; total: number; dominados: number; onRanking: () => void; hojeSemana: number }) {
  const ref = useRef<HTMLDivElement>(null), feitas = 10 - level.toNext, [fala, setFala] = useState(0);
  useEffect(() => {
    const r = ref.current; if (!r || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      // cada tecla cai e afunda; as que faltam ficam em pé
      gsap.from(".jg-dez>i>b", { y: -64, rotationX: -80, opacity: 0, duration: 0.62, stagger: 0.045, ease: "bounce.out", scrollTrigger: { trigger: ".jg-dez", start: "top 88%" } });
      gsap.from(".jg-sete>li>span:first-child", { y: 34, opacity: 0, duration: 0.6, stagger: 0.05, ease: "back.out(2)", scrollTrigger: { trigger: ".jg-sete", start: "top 90%" } });
      // o duelo: os dois blocos correm um contra o outro e se chocam
      gsap.timeline({ scrollTrigger: { trigger: ".jg-duelo", start: "top 78%" } })
        .from(".jg-um", { x: -240, rotationY: 70, rotationZ: -14, duration: 0.5, ease: "power3.in" }, 0).from(".jg-outro", { x: 240, rotationY: -70, rotationZ: 14, duration: 0.5, ease: "power3.in" }, 0)
        .to(".jg-um", { keyframes: { x: [0, -26, 0], rotationZ: [0, -6, 0] }, duration: 0.7, ease: "power2.out" }, 0.5).to(".jg-outro", { keyframes: { x: [0, 26, 0], rotationZ: [0, 6, 0] }, duration: 0.7, ease: "power2.out" }, 0.5)
        .fromTo(".jg-choque", { scale: 0.1, opacity: 1 }, { scale: 2.6, opacity: 0, duration: 0.6, ease: "power2.out" }, 0.48);
      gsap.fromTo(".jg-instrutor img", { yPercent: 9 }, { yPercent: 0, ease: "none", scrollTrigger: { trigger: ".jg-instrutor", start: "top bottom", end: "bottom bottom", scrub: 0.5 } });
    }, r);
    const t = setTimeout(() => ScrollTrigger.refresh(), 600);
    return () => { clearTimeout(t); ctx.revert(); };
  }, []);
  return (
    <div ref={ref} className="jg-placar">
      <section className="jg-patente" aria-label="Sua patente" data-testid="quiz-nivel">
        <p>Nível {level.level}</p>
        <h2 style={{ "--l": Math.max(6, level.patente.length) } as React.CSSProperties}><Viva texto={level.patente} de={40} ponto={false} /></h2>
        <div className="jg-dez" role="progressbar" aria-label="Progresso até o próximo nível" aria-valuenow={feitas} aria-valuemin={0} aria-valuemax={10}>{Array.from({ length: 10 }, (_, i) => <i key={i} data-on={i < feitas ? "" : undefined}><b /></i>)}</div>
        <p className="jg-falta">{level.toNext === 1 ? "Falta 1 questão" : `Faltam ${level.toNext} questões`} para {level.nextPatente}. No {level.tier.label.toLowerCase()}, cada acerto vale +{level.tier.xp} XP e cada erro tira {Math.round(level.tier.xp / 2)}.</p>
        <button type="button" className="jg-tecla" onClick={onRanking}>Ranking geral</button>
      </section>

      <dl className="jg-numeros" data-testid="jogo-progresso">
        <div><dt>XP</dt><dd><Conta valor={xp} /></dd></div>
        <div><dt>Acertos hoje</dt><dd><Conta valor={hoje} /><small>de {meta}</small></dd></div>
        <div><dt>Dispositivos dominados</dt><dd><Conta valor={dominados} /><small>de {total}</small></dd></div>
      </dl>

      <section className="jg-ritmo" aria-label="Dias seguidos de estudo">
        <h2><Conta valor={streak.current} /> {streak.current === 1 ? "dia seguido" : "dias seguidos"}</h2>
        <ol className="jg-sete" aria-label="Últimos 7 dias">{streak.last7.map((on, i) => <li key={i} data-on={on ? "" : undefined} data-hoje={i === 6 ? "" : undefined}><span aria-hidden>{DIAS[(hojeSemana - 6 + i + 14) % 7]}</span><span className="patio-sr">{on ? "estudou" : "não estudou"}</span></li>)}</ol>
        <p>{streak.message}.{streak.best > 0 && ` Seu recorde: ${streak.best} ${streak.best === 1 ? "dia" : "dias"}.`}</p>
      </section>

      <Link href="/quiz/tatico" className="jg-duelo" data-testid="tatico-entrada">
        <span className="jg-ring" aria-hidden="true"><b className="jg-um">1</b><i className="jg-choque" /><b className="jg-outro">1</b></span>
        <span className="jg-duelo-t"><strong>Desafio Tático</strong><span>10 questões contra outro aluno, ao vivo. Vitória vale 200 XP, derrota custa 100. São 3 por dia.</span></span>
        <span className="jg-tecla jg-verm">Entrar no duelo</span>
      </Link>

      <section className="jg-instrutor" aria-label="Instrutor">
        <blockquote aria-live="polite"><Viva key={fala} texto={FALAS[fala]!} de={24} ponto={false} /></blockquote>
        <button type="button" className="jg-tecla jg-osso" onClick={() => setFala((f) => (f + 1) % FALAS.length)} aria-label="Falar com o Instrutor Caveira">Outra ordem</button>
        <img src="/icons/operador.webp" alt="" width={450} height={724} loading="lazy" />
      </section>
    </div>
  );
}
