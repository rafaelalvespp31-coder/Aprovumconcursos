"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { gsap } from "@/motion/gsap";
import { FOLGA, montarVidros } from "./vidro-gl";

const Seta = () => <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;

interface Acesso { id: string; nome: string; texto: string; acao: string; href: string; objeto?: string; extras?: { nome: string; rotulo?: string; href: string }[] }
const ACESSOS: Acesso[] = [
  { id: "concursos", nome: "Concursos", texto: "Carreiras policiais, com o edital de cada uma.", acao: "Ver concursos", href: "/concursos", objeto: "/inicio/sirene.webp" },
  { id: "materias", nome: "Matérias", texto: "Constitucional, Penal, Legislação, Lógica, Informática e mais.", acao: "Abrir matérias", href: "/materias", objeto: "/inicio/livros.webp" },
  { id: "meu-estudo", nome: "Meu Estudo", texto: "Suas pastas e a aula onde você parou.", acao: "Abrir meu estudo", href: "/trilhas",
    extras: [{ nome: "Desempenho", href: "/desempenho" }, { nome: "Plano", rotulo: "Plano de estudos", href: "/meu-plano-de-estudo" }, { nome: "Relatórios", href: "/meu-plano-de-estudo/desempenho" }] },
];

/** Os três destinos da página inicial, em vidro líquido, no mesmo cristal. O vidro é desenhado em vidro-gl.ts; aqui fica o conteúdo. */
export function Acessos() {
  const raiz = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const solta = montarVidros(el);
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => { gsap.from("#in-t", { y: 34, autoAlpha: 0, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: "#in-t", start: "top 92%", once: true } }); });
    return () => { mm.revert(); solta(); };
  }, []);
  const folga = { left: -FOLGA.x, top: -FOLGA.t, width: `calc(100% + ${FOLGA.x * 2}px)`, height: `calc(100% + ${FOLGA.t + FOLGA.b}px)` };
  return (
    <section ref={raiz} className="in-acessos" id="acessos" aria-labelledby="in-t">
      <h2 id="in-t">Por onde você <b>quer começar?</b></h2>
      <div className="in-grade">
        {ACESSOS.map((a) => (
          <article key={a.id} className="in-card" data-card={a.id}>
            <canvas className="in-vidro" style={folga} data-objeto={a.objeto} aria-hidden="true" />
            <h3 className="in-nome">{a.nome}</h3>
            <p className="in-texto">{a.texto}</p>
            <Link href={a.href} className="in-acao"><span>{a.acao}</span><Seta /></Link>
            {a.extras && <div className="in-extras">{a.extras.map((x) => <Link key={x.href} href={x.href} aria-label={x.rotulo}>{x.nome}</Link>)}</div>}
          </article>
        ))}
      </div>
    </section>
  );
}
