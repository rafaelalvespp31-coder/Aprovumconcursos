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
      const pos = { x: 0, y: 0 };
      const pintar = () => { gsap.set(el, { x: pos.x, y: pos.y }); };
      const margem = window.innerWidth < 700 ? 8 : 18;
      // o app usa zoom em telas largas: as medidas da janela precisam voltar para a escala do elemento
      const zoom = () => (el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
      // chão da viagem: acima do menu inferior (celular e tablet) ou a borda da janela (desktop)
      const chao = (h: number, z: number) => {
        const topo = document.querySelector('[data-testid="menu-inferior"]')?.getBoundingClientRect().top ?? 0;
        return topo > window.innerHeight / 2 ? topo / z - 14 : h - 22;
      };
      // canto livre mais próximo: é onde ela descansa quando a rolagem para, sem cobrir os cartões
      const pousar = (dur = 0.75) => {
        const z = zoom(), w = window.innerWidth / z, h = window.innerHeight / z, s = tam();
        const direita = pos.x + s / 2 >= w / 2;
        gsap.to(pos, { x: direita ? w - s - margem : margem, y: chao(h, z) - s, duration: dur, ease: "power3.out", overwrite: true, onUpdate: pintar, onComplete: () => el.removeAttribute("data-viaja") });
      };
      let visivel = false;
      const mostrar = (v: boolean) => {
        if (v === visivel) return;
        visivel = v;
        gsap.to(el, { autoAlpha: v ? 1 : 0, scale: v ? 1 : 0.4, duration: v ? 0.7 : 0.35, ease: v ? "back.out(1.7)" : "power2.in", overwrite: "auto" });
      };
      gsap.set(el, { autoAlpha: 0, scale: 0.4 });

      // aparece quando a esfera da capa sai de vista; some quando o aluno volta para ela
      const st1 = ScrollTrigger.create({ trigger: hero, start: "bottom 55%", onEnter: () => mostrar(true), onLeaveBack: () => mostrar(false) });

      // sem rolagem por um instante → pousa no canto
      const parada = gsap.delayedCall(0.16, () => pousar()).pause();
      const aoGirar = () => pousar(0.01);
      window.addEventListener("resize", aoGirar);
      pos.x = window.innerWidth; pousar(0.01);

      // trajetória: percorre toda a rolagem restante, indo e voltando entre as bordas
      const st2 = ScrollTrigger.create({
        trigger: hero, start: "bottom 70%", endTrigger: document.body, end: "bottom bottom", scrub: true, invalidateOnRefresh: true,
        onUpdate: (self) => {
          const t = self.progress;
          const z = zoom(), w = window.innerWidth / z, h = window.innerHeight / z, s = tam();
          const ida = Math.sin(t * Math.PI * 3 - Math.PI / 2) * 0.5 + 0.5; // 0 direita → 1 esquerda → ...
          el.setAttribute("data-viaja", ""); // em viagem ela não recebe toque: nunca rouba o clique de um cartão
          gsap.to(pos, {
            x: w - s - margem - ida * (w - s - margem * 2),
            y: Math.min(chao(h, z) - s, h * (0.84 - 0.08 * Math.sin(t * Math.PI)) - s / 2 - Math.sin(t * Math.PI * 5) * h * 0.02),
            duration: 0.35, ease: "power2.out", overwrite: true, onUpdate: pintar,
          });
          parada.restart(true);
          gsap.set(c, { rotation: t * 540 });
        },
      });

      // pulso quando o título "Por onde você quer começar?" chega ao centro
      const cab = document.querySelector<HTMLElement>(".cmod-cab");
      const st3 = cab ? ScrollTrigger.create({ trigger: cab, start: "top 60%", once: true, onEnter: () => { gsap.fromTo(c, { scale: 1 }, { scale: 1.45, duration: 0.45, yoyo: true, repeat: 1, ease: "power2.out", overwrite: false }); } }) : null;

      const folga = window.setTimeout(() => ScrollTrigger.refresh(), 600);
      return () => { window.clearTimeout(folga); window.removeEventListener("resize", aoGirar); parada.kill(); gsap.killTweensOf(pos); el.removeAttribute("data-viaja"); st1.kill(); st2.kill(); st3?.kill(); gsap.set(el, { clearProps: "all" }); };
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      const hero = document.querySelector<HTMLElement>(".ho-hero");
      if (!hero) return;
      const menu = document.querySelector('[data-testid="menu-inferior"]')?.getBoundingClientRect();
      if (menu?.height) gsap.set(el, { bottom: menu.height + 24 });
      gsap.set(el, { autoAlpha: 0 });
      const st = ScrollTrigger.create({ trigger: hero, start: "bottom 55%", onEnter: () => gsap.set(el, { autoAlpha: 1 }), onLeaveBack: () => gsap.set(el, { autoAlpha: 0 }) });
      return () => { st.kill(); gsap.set(el, { clearProps: "all" }); };
    });
    return () => mm.revert();
  }, []);

  return (
    <button ref={raiz} type="button" className="ev" onClick={onMentor} aria-label="Voltar ao topo e falar com o Mentor" title="Falar com o Mentor">
      <span ref={corpo} className="ev-corpo" aria-hidden="true" />
    </button>
  );
}
