"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import "./ponte-hero.css";

gsap.registerPlugin(ScrollTrigger);

/**
 * Costura entre a capa e o acesso rápido: as duas seções são uma cena só.
 *  - o cinza da capa se dissolve no branco (o gradiente vive no fim da capa e no começo do acesso rápido, sem emenda);
 *  - as faixas vermelhas da capa continuam, convergem e desembocam num horizonte de luz fino;
 *  - o brilho vermelho da esfera "desce" com a rolagem até o cartão central (um halo suave, preso à rolagem).
 * Sem movimento: tudo aparece já desenhado, sem animar.
 */
export function PonteHero() {
  const raiz = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const mm = gsap.matchMedia();
    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const tracos = el.querySelectorAll<SVGPathElement>(".pt-traco");
      const hor = el.querySelector<HTMLElement>(".pt-hor");
      const luz = el.querySelector<HTMLElement>(".pt-luz");
      el.setAttribute("data-anim", "");
      gsap.set(tracos, { strokeDashoffset: 1 });
      gsap.set(hor, { scaleX: 0, opacity: 0 });
      const tl = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: el, start: "top 90%", end: "bottom 55%", scrub: 0.7 },
      });
      tl.to(tracos, { strokeDashoffset: 0, duration: 0.55, stagger: 0.04 }, 0)
        .to(hor, { scaleX: 1, opacity: 1, duration: 0.45, ease: "power2.out" }, 0.5);

      // halo da esfera descendo até o cartão central
      const alvoY = (sel: string) => {
        const a = document.querySelector(sel);
        if (!a) return null;
        const r = a.getBoundingClientRect(), b = el.getBoundingClientRect();
        return r.top + r.height / 2 - b.top;
      };
      const luzTl = luz
        ? gsap.fromTo(
            luz,
            { y: () => alvoY(".hx-esfera-w") ?? -el.offsetHeight, opacity: 0.0, scale: 0.8 },
            {
              y: () => alvoY(".cmod-palco") ?? el.offsetHeight, opacity: 1, scale: 1.1, ease: "none",
              scrollTrigger: { trigger: document.querySelector(".ho-hero") ?? el, start: "30% 80%", endTrigger: document.querySelector(".cmod-palco") ?? el, end: "center 62%", scrub: 0.8, invalidateOnRefresh: true },
            },
          )
        : null;

      // holofote do horizonte acompanha o ponteiro (só com mouse)
      let solta = () => {};
      if (hor && matchMedia("(hover:hover) and (pointer:fine)").matches) {
        const xTo = gsap.quickTo(hor, "--mx", { duration: 0.45, ease: "power3" });
        const mover = (e: PointerEvent) => {
          const r = hor.getBoundingClientRect();
          if (Math.abs(e.clientY - r.top) > 220) return;
          xTo(((e.clientX - r.left) / r.width) * 100);
        };
        window.addEventListener("pointermove", mover, { passive: true });
        solta = () => window.removeEventListener("pointermove", mover);
      }
      return () => { solta(); luzTl?.scrollTrigger?.kill(); el.removeAttribute("data-anim"); };
    });
    return () => mm.revert();
  }, []);

  return (
    <div className="pt" ref={raiz} aria-hidden="true">
      <svg className="pt-svg" viewBox="0 0 1000 260" preserveAspectRatio="xMidYMin meet" focusable="false">
        <defs>
          <linearGradient id="pt-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#e50914" stopOpacity="0" /><stop offset=".28" stopColor="#e50914" /><stop offset="1" stopColor="#ff3b30" /></linearGradient>
          <linearGradient id="pt-c" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b6b70" stopOpacity="0" /><stop offset=".3" stopColor="#4a4a4f" /><stop offset="1" stopColor="#9a9a9f" stopOpacity=".5" /></linearGradient>
        </defs>
        <path className="pt-traco pt-cinza" pathLength={1} d="M246 7 L500 115" />
        <path className="pt-traco pt-cinza" pathLength={1} d="M754 7 L500 115" />
        <path className="pt-traco pt-verm" pathLength={1} d="M250 0 L500 107.5" />
        <path className="pt-traco pt-verm" pathLength={1} d="M750 0 L500 107.5" />
      </svg>
      <i className="pt-hor" />
      <i className="pt-luz" />
    </div>
  );
}
