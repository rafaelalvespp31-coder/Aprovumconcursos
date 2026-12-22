"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./esfera-viajante.css";

gsap.registerPlugin(ScrollTrigger);

/**
 * A esfera do Mentor depois da capa: ela sai da cena principal e passa a viajar com o aluno pela página,
 * num caminho sinuoso preso à rolagem (um vai e vem suave entre as bordas), girando devagar e pulsando
 * quando passa pelo título e pelo carrossel. Toque nela: volta ao topo e abre a conversa com o Mentor.
 * Sem movimento: fica parada no canto, sem trajetória.
 */
export function EsferaViajante({ onMentor }: { onMentor: () => void }) {
  const raiz = useRef<HTMLButtonElement>(null);
  const corpo = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = raiz.current, c = corpo.current;
    if (!el || !c) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const hero = document.querySelector<HTMLElement>(".ho-hero");
      const cmod = document.querySelector<HTMLElement>(".cmod");
      if (!hero || !cmod) return;
      const tam = () => (window.innerWidth < 700 ? 46 : 64);
      const x = gsap.quickSetter(el, "x", "px");
      const y = gsap.quickSetter(el, "y", "px");
      let visivel = false;
      const mostrar = (v: boolean) => {
        if (v === visivel) return;
        visivel = v;
        gsap.to(el, { autoAlpha: v ? 1 : 0, scale: v ? 1 : 0.4, duration: v ? 0.7 : 0.35, ease: v ? "back.out(1.7)" : "power2.in", overwrite: "auto" });
      };
      gsap.set(el, { autoAlpha: 0, scale: 0.4 });

      // aparece quando a esfera da capa sai de vista; some quando o aluno volta para ela
      const st1 = ScrollTrigger.create({ trigger: hero, start: "bottom 55%", onEnter: () => mostrar(true), onLeaveBack: () => mostrar(false) });

      // trajetória: percorre toda a rolagem restante, indo e voltando entre as bordas
      const st2 = ScrollTrigger.create({
        trigger: hero, start: "bottom 70%", endTrigger: document.body, end: "bottom bottom", scrub: true, invalidateOnRefresh: true,
        onUpdate: (self) => {
          const t = self.progress;
          const w = window.innerWidth, h = window.innerHeight, s = tam();
          const margem = 14;
          const ida = Math.sin(t * Math.PI * 3 - Math.PI / 2) * 0.5 + 0.5; // 0 direita → 1 esquerda → ...
          x(w - s - margem - ida * (w - s - margem * 2) * 0.82);
          y(h * (0.84 - 0.08 * Math.sin(t * Math.PI)) - s / 2 - Math.sin(t * Math.PI * 5) * h * 0.02);
          gsap.set(c, { rotation: t * 540 });
        },
      });

      // pulso quando o título "Por onde você quer começar?" chega ao centro
      const cab = document.querySelector<HTMLElement>(".cmod-cab");
      const st3 = cab ? ScrollTrigger.create({ trigger: cab, start: "top 60%", once: true, onEnter: () => { gsap.fromTo(c, { scale: 1 }, { scale: 1.45, duration: 0.45, yoyo: true, repeat: 1, ease: "power2.out", overwrite: false }); } }) : null;

      const folga = window.setTimeout(() => ScrollTrigger.refresh(), 600);
      return () => { window.clearTimeout(folga); st1.kill(); st2.kill(); st3?.kill(); gsap.set(el, { clearProps: "all" }); };
    });
    return () => mm.revert();
  }, []);

  return (
    <button ref={raiz} type="button" className="ev" onClick={onMentor} aria-label="Voltar ao topo e falar com o Mentor" title="Falar com o Mentor">
      <span ref={corpo} className="ev-corpo" aria-hidden="true" />
    </button>
  );
}
