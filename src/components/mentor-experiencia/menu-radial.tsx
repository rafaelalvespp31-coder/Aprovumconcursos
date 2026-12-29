"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { CalendarDays, ChartNoAxesColumn, Lightbulb, ListChecks, MessageCircle, RefreshCw, Route, Target, type LucideIcon } from "lucide-react";
import { gsap } from "@/motion/gsap";
import type { MentorData } from "@/components/mentor/types";
import { linhaDaAcao } from "./leitura";
import { lugares, RECURSOS, vencidas, type RecursoId } from "./recursos";

/**
 * Os oito botões em volta da esfera. Eles saem de dentro dela como gotas: brotam na borda do cristal, passam um pouco do lugar e
 * assentam. Aqui só há o menu e a coreografia dele; a esfera reage por conta própria e quem abre cada recurso é a experiência.
 */
const ICONE: Record<RecursoId, LucideIcon> = { conversar: MessageCircle, plano: Route, questoes: ListChecks, revisao: RefreshCw, desempenho: ChartNoAxesColumn, planejamento: CalendarDays, objetivos: Target, dicas: Lightbulb };
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export interface ControleMenu { /** recolhe tudo para dentro da esfera */ recolher: (dur?: number) => void }

export function MenuRadial({ centro, dados, atraso, aoEscolher, ref }: {
  /** a esfera: os botões se organizam em volta dela */ centro: React.RefObject<HTMLElement | null>;
  dados: MentorData | null; /** segundos até os botões saírem */ atraso: number;
  aoEscolher: (id: RecursoId, rotulo: DOMRect, x: number, y: number) => void; ref?: Ref<ControleMenu>;
}) {
  const raiz = useRef<HTMLElement>(null), escolheu = useRef(false), atrasoIni = useRef(atraso), [foco, setFoco] = useState<RecursoId | null>(null);
  const nos = () => [...raiz.current!.querySelectorAll<HTMLElement>(".mr-no")];
  const colocar = useCallback(() => {
    const el = raiz.current, c = centro.current; if (!el || !c) return; const a = el.getBoundingClientRect(), o = c.getBoundingClientRect(), n = el.querySelector<HTMLElement>(".mr-no")!, b = n.querySelector<HTMLElement>(".mr-bolha")!.offsetWidth;
    const p = lugares(a.width, a.height, o.width / 2, b, n.offsetWidth, n.offsetHeight - b), cx = o.left - a.left + o.width / 2, cy = o.top - a.top + o.height / 2;
    nos().forEach((e, i) => { e.style.left = `${cx + p[i]!.x}px`; e.style.top = `${cy + p[i]!.y}px`; const d = 1 - (o.width * 0.44) / Math.hypot(p[i]!.x, p[i]!.y); e.dataset.x = String(Math.round(-p[i]!.x * d)); e.dataset.y = String(Math.round(-p[i]!.y * d)); });
  }, [centro]);

  useLayoutEffect(() => {
    colocar(); const el = raiz.current!, l = nos(); if (calmo()) { gsap.set(el, { autoAlpha: 1 }); return; }
    const ctx = gsap.context(() => {
      const t = gsap.timeline({ id: "menu-radial", delay: atrasoIni.current });
      t.set(el, { autoAlpha: 1 }, 0);
      l.forEach((e, i) => {
        const x = Number(e.dataset.x), y = Number(e.dataset.y), q = i * 0.034;
        // brota na borda da esfera, passa um pouco do lugar e assenta
        t.fromTo(e, { x, y, scale: 0.3 }, { x: 0, y: 0, scale: 1, duration: 0.82, ease: "back.out(1.45)", clearProps: "transform" }, q)
          .fromTo(e.querySelector(".mr-bolha svg"), { opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1, duration: 0.4, ease: "back.out(2)", clearProps: "transform,opacity" }, q + 0.2)
          .fromTo(e.querySelector("b"), { opacity: 0, y: -9, filter: "blur(5px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.42, ease: "power2.out", clearProps: "transform,opacity,filter" }, q + 0.34);
      });
      t.fromTo(".mr-recado", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, ease: "power3.out", clearProps: "transform,opacity" }, 0.5);
    }, el);
    return () => ctx.revert();
  }, [colocar]);
  useEffect(() => { const ro = new ResizeObserver(colocar); ro.observe(raiz.current!); return () => ro.disconnect(); }, [colocar]);

  const recolher = useCallback((dur = 0.3, menos?: HTMLElement) => {
    if (calmo() || !raiz.current) return; gsap.getById("menu-radial")?.kill();
    nos().forEach((e, i) => { if (e === menos) return; gsap.to(e, { x: Number(e.dataset.x), y: Number(e.dataset.y), scale: 0.28, duration: dur, delay: i * 0.012, ease: "power3.in", overwrite: true }); gsap.to(e.querySelectorAll("b,svg"), { opacity: 0, duration: dur * 0.5, ease: "none", overwrite: true }); });
    gsap.to(raiz.current.querySelector(".mr-recado"), { opacity: 0, duration: 0.14, overwrite: true });
  }, []);
  useImperativeHandle(ref, () => ({ recolher }), [recolher]);

  const tocar = (id: RecursoId, e: React.MouseEvent<HTMLButtonElement>) => {
    if (escolheu.current) return; escolheu.current = true; const b = e.currentTarget, r = b.querySelector("b")!.getBoundingClientRect(), o = b.getBoundingClientRect(); b.dataset.escolhido = "";
    recolher(0.28, b); const x = o.left + o.width / 2, y = o.top + o.height / 3; if (calmo()) return aoEscolher(id, r, x, y);
    gsap.to(b, { scale: 1.07, duration: 0.16, ease: "power2.out", overwrite: true }); gsap.delayedCall(0.3, () => aoEscolher(id, r, x, y));
  };
  // setas andam em volta da esfera
  const seta = (e: React.KeyboardEvent, i: number) => { const p = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!p) return; e.preventDefault(); nos()[(i + p + RECURSOS.length) % RECURSOS.length]!.focus(); };
  const n = dados ? vencidas(dados) : 0, dica = RECURSOS.find((r) => r.id === foco);

  return (
    <nav ref={raiz} className="mr" aria-label="O que você quer abrir" data-testid="menu-radial">
      <ul>
        {RECURSOS.map((r, i) => {
          const I = ICONE[r.id];
          return (
            <li key={r.id}>
              <button type="button" className="mr-no" data-recurso={r.id} aria-describedby={`mr-${r.id}`} onClick={(e) => tocar(r.id, e)} onKeyDown={(e) => seta(e, i)} onPointerEnter={(e) => { if (e.pointerType !== "touch") setFoco(r.id); }} onPointerLeave={() => setFoco(null)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setFoco(r.id); }} onBlur={() => setFoco(null)}>
                <span className="mr-bolha"><I aria-hidden strokeWidth={1.7} />{r.id === "revisao" && n > 0 && <i>{n > 99 ? "99+" : n}<span className="mx-oculto"> {n === 1 ? "revisão vencida" : "revisões vencidas"}</span></i>}</span>
                <b>{r.titulo}</b>
              </button>
              <span id={`mr-${r.id}`} hidden>{r.sobre}</span>
            </li>
          );
        })}
      </ul>
      <p className="mr-recado">{dica ? <span key={dica.id}>{dica.sobre}</span> : <><strong>{dados?.name ? `Olá, ${dados.name}.` : "Olá."}</strong> {dados ? <span>{linhaDaAcao("proximo", dados)}.</span> : <span>O que vamos abrir?</span>}</>}</p>
    </nav>
  );
}
