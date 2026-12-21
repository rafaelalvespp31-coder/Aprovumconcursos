"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./ponte-hero.css";

gsap.registerPlugin(ScrollTrigger);

/**
 * Ponte entre a capa (fundo cinza) e o acesso rápido (fundo branco).
 * As duas faixas vermelhas da capa continuam, convergem num nó de luz e um fio desce até o título.
 * Tudo preso à rolagem (scrub). O nó é um botão: no desktop é atraído pelo ponteiro; ao tocar, solta uma onda
 * de luz e leva até os cartões. Sem movimento: a ponte aparece já desenhada e acesa, sem animar.
 */
export function PonteHero() {
  const raiz = useRef<HTMLDivElement>(null);
  const no = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tracos = el.querySelectorAll<SVGPathElement>(".pt-traco");
      const fio = el.querySelector(".pt-fio");
      const noEl = no.current;
      el.setAttribute("data-anim", "");
      gsap.set(tracos, { strokeDashoffset: 1 });
      gsap.set(fio, { scaleY: 0 });
      gsap.set(noEl, { scale: 0 });
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: {
          trigger: el, start: "top 92%", end: "bottom 58%", scrub: 0.6,
          onUpdate: (s) => el.toggleAttribute("data-lig", s.progress > 0.5),
        },
      });
      tl.to(tracos, { strokeDashoffset: 0, duration: 0.5, stagger: 0.04 }, 0)
        .to(noEl, { scale: 1, duration: 0.12, ease: "back.out(2.4)" }, 0.44)
        .to(fio, { scaleY: 1, duration: 0.42 }, 0.54);

      // atração magnética do nó (só com mouse)
      let solta = () => {};
      if (noEl && matchMedia("(hover:hover) and (pointer:fine)").matches) {
        const xTo = gsap.quickTo(noEl, "x", { duration: 0.5, ease: "power3" });
        const yTo = gsap.quickTo(noEl, "y", { duration: 0.5, ease: "power3" });
        const mover = (e: PointerEvent) => {
          const r = noEl.getBoundingClientRect();
          const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
          const d = Math.hypot(dx, dy);
          if (d < 150) { xTo(dx * 0.38); yTo(dy * 0.38); } else { xTo(0); yTo(0); }
        };
        window.addEventListener("pointermove", mover, { passive: true });
        solta = () => window.removeEventListener("pointermove", mover);
      }
      return () => { solta(); el.removeAttribute("data-anim"); el.removeAttribute("data-lig"); };
    });
    return () => mm.revert();
  }, []);

  const tocar = () => {
    const el = raiz.current;
    if (!el) return;
    el.removeAttribute("data-onda");
    void el.offsetWidth; // reinicia a animação da onda
    el.setAttribute("data-onda", "");
    const reduzido = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => document.querySelector(".cmod-cab")?.scrollIntoView({ behavior: reduzido ? "auto" : "smooth", block: "center" }), reduzido ? 0 : 180);
  };

  return (
    <div className="pt" ref={raiz} data-lig="">
      <svg className="pt-svg" viewBox="0 0 1000 260" preserveAspectRatio="xMidYMin meet" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="pt-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e50914" stopOpacity="0" /><stop offset=".28" stopColor="#e50914" /><stop offset="1" stopColor="#ff3b30" /></linearGradient>
          <linearGradient id="pt-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b6b70" stopOpacity="0" /><stop offset=".3" stopColor="#4a4a4f" /><stop offset="1" stopColor="#9a9a9f" stopOpacity=".5" /></linearGradient>
        </defs>
        <path className="pt-traco pt-cinza" pathLength={1} d="M246 7 L500 115" />
        <path className="pt-traco pt-cinza" pathLength={1} d="M754 7 L500 115" />
        <path className="pt-traco pt-verm" pathLength={1} d="M250 0 L500 107.5" />
        <path className="pt-traco pt-verm" pathLength={1} d="M750 0 L500 107.5" />
        <path className="pt-fluxo" pathLength={1} d="M250 0 L500 107.5" />
        <path className="pt-fluxo" pathLength={1} d="M750 0 L500 107.5" />
      </svg>
      <i className="pt-fio" aria-hidden="true"><b /></i>
      <button type="button" className="pt-no" ref={no} onClick={tocar} aria-label="Ir para o acesso rápido">
        <span className="pt-no-in" aria-hidden="true" />
        <span className="pt-onda" aria-hidden="true" />
        <span className="pt-onda pt-onda2" aria-hidden="true" />
      </button>
    </div>
  );
}
