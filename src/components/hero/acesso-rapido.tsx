"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArteAulas, ArteConcursos, ArteMaterias } from "./card-arte";
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/inter-tight";
import "./acesso-rapido.css";

/**
 * Acesso rápido da home: três cartões de vidro claro (Concursos, Matérias, Minhas aulas) com os mesmos destinos de sempre.
 * Entrada em sequência ao rolar, brilho de metal que acompanha o ponteiro (desktop), resposta ao toque e transição curta antes de navegar.
 */
const CARTOES: { href: string; n: string; rotulo: string; titulo: string; texto: string; arte: () => React.JSX.Element; nome: string }[] = [
  { href: "/concursos", n: "01", rotulo: "Editais", titulo: "Concursos", texto: "Editais, oportunidades e acompanhamento do que importa para a sua aprovação.", arte: ArteConcursos, nome: "Concursos: acessar agora" },
  { href: "/materias", n: "02", rotulo: "Conteúdo", titulo: "Matérias", texto: "Aulas completas e conteúdo aprofundado, da base ao detalhe que cai na prova.", arte: ArteMaterias, nome: "Matérias: acessar agora" },
  { href: "/trilhas", n: "03", rotulo: "Progresso", titulo: "Minhas aulas", texto: "Suas aulas organizadas e de fácil acesso, para retomar de onde parou.", arte: ArteAulas, nome: "Minhas aulas: acessar agora" },
];

gsap.registerPlugin(ScrollTrigger);

export function AcessoRapido() {
  const raiz = useRef<HTMLElement>(null);
  const router = useRouter();
  const [indo, setIndo] = useState<number | null>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const nos = Array.from(el.querySelectorAll<HTMLElement>("[data-ar]"));
    if (!("IntersectionObserver" in window)) { nos.forEach((n) => n.setAttribute("data-on", "")); return; }
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) { (e.target as HTMLElement).setAttribute("data-on", ""); io.unobserve(e.target); }
    }, { threshold: 0.2, rootMargin: "0px 0px -6% 0px" });
    nos.forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, []);

  // Elo com o topo da página: um fio de luz desce do fim da capa até o título e acende o nó quando chega (progresso preso à rolagem)
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const fio = el.querySelector(".ar-elo-fio"), cab = el.querySelector(".ar-cab"), grade = el.querySelector(".ar-grade");
      if (fio) gsap.fromTo(fio, { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 96%", end: "top 52%", scrub: 0.6, onUpdate: (s) => el.toggleAttribute("data-lig", s.progress > 0.97) } });
      if (cab) gsap.fromTo(cab, { y: 34, autoAlpha: 0, filter: "blur(8px)" }, { y: 0, autoAlpha: 1, filter: "blur(0px)", ease: "none", scrollTrigger: { trigger: el, start: "top 70%", end: "top 38%", scrub: 0.6 } });
      if (grade) gsap.fromTo(grade, { y: 90 }, { y: 0, ease: "none", scrollTrigger: { trigger: grade, start: "top 108%", end: "top 62%", scrub: 0.8 } });
    });
    return () => mm.revert();
  }, []);

  const mover = (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== "mouse") return;
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    e.currentTarget.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty("--rx", `${((0.5 - y) * 3.2).toFixed(2)}deg`);
    e.currentTarget.style.setProperty("--ry", `${((x - 0.5) * 4.4).toFixed(2)}deg`);
  };
  const sair = (e: React.PointerEvent<HTMLAnchorElement>) => {
    e.currentTarget.style.setProperty("--rx", "0deg"); e.currentTarget.style.setProperty("--ry", "0deg");
  };
  const abrir = (e: React.MouseEvent<HTMLAnchorElement>, i: number, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    if (indo !== null) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--cx", `${(((e.clientX || r.left + r.width / 2) - r.left) / r.width * 100).toFixed(1)}%`);
    e.currentTarget.style.setProperty("--cy", `${(((e.clientY || r.top + r.height / 2) - r.top) / r.height * 100).toFixed(1)}%`);
    setIndo(i);
    router.prefetch(href);
    try { navigator.vibrate?.(10); } catch { /* sem feedback tátil */ }
    setTimeout(() => router.push(href), matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 320);
  };

  return (
    <section ref={raiz} className="ar" aria-labelledby="ar-t" data-indo={indo !== null ? "" : undefined}>
      <div className="ar-elo" aria-hidden="true"><i className="ar-elo-fio" /><i className="ar-elo-no" /></div>
      <header className="ar-cab">
        <span className="ar-eye"><i aria-hidden="true" />Acesso rápido</span>
        <h2 id="ar-t">Por onde você quer começar?</h2>
      </header>
      <div className="ar-grade">
        {CARTOES.map((c, i) => (
          <Link key={c.href} href={c.href} className="ar-card" data-ar data-go={indo === i ? "" : undefined} aria-label={c.nome}
            style={{ "--i": i } as CSSProperties} onClick={(e) => abrir(e, i, c.href)} onPointerMove={mover} onPointerLeave={sair}>
            <span className="ar-brilho" aria-hidden="true" />
            <span className="ar-onda" aria-hidden="true" />
            <span className="ar-topo">
              <span className="ar-n" aria-hidden="true"><b>{c.n}</b><i />{c.rotulo}</span>
              <span className="ar-seta" aria-hidden="true"><ArrowUpRight strokeWidth={1.8} /></span>
            </span>
            <span className="ar-palco" aria-hidden="true"><c.arte /></span>
            <span className="ar-corpo">
              <b className="ar-tit">{c.titulo}</b>
              <span className="ar-txt">{c.texto}</span>
            </span>
            <span className="ar-cta"><span>Acessar agora</span><span className="ar-bola"><ArrowUpRight strokeWidth={2.2} aria-hidden="true" /></span></span>
          </Link>
        ))}
      </div>
    </section>
  );
}
