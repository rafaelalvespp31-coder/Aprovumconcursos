"use client";

import { Fragment, useEffect, useRef } from "react";
import { gsap } from "@/motion/gsap";
import "./letras.css";

const FINA = "'wdth' 64, 'wght' 260", CHEIA = "'wdth' 110, 'wght' 760";

/**
 * Legenda viva: as letras saem de trás do elemento de cima (a placa) e abrem no eixo da fonte, de estreitas e finas a largas e pesadas. As
 * antigas voltam para onde vieram. A largura final de cada letra é reservada antes, então nada pula de linha durante o movimento.
 */
export function Viva({ texto, de = -76, ponto = true }: { texto: string; de?: number; ponto?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null), antes = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const cx = ref.current, vivo = cx?.querySelector<HTMLElement>(".patio-viva-l"); if (!cx || !vivo) return;
    cx.querySelectorAll(".patio-viva-x").forEach((x) => { gsap.killTweensOf(x.querySelectorAll("i>i")); x.remove(); });
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const saiu = antes.current; antes.current = vivo.cloneNode(true) as HTMLElement;
    if (saiu && saiu.textContent !== vivo.textContent) {
      saiu.classList.add("patio-viva-x"); cx.appendChild(saiu);
      const vs = [...saiu.querySelectorAll<HTMLElement>("[data-l]")], ls = vs.map((v) => v.getBoundingClientRect().width), zs = saiu.getBoundingClientRect().width / (saiu.offsetWidth || 1) || 1; vs.forEach((v, i) => { v.style.width = `${ls[i]! / zs}px`; });
      gsap.to(saiu.querySelectorAll("i>i"), { y: de * 0.8, opacity: 0, fontVariationSettings: FINA, duration: 0.26, stagger: { amount: 0.08, from: "edges" }, ease: "power2.in", onComplete: () => saiu.remove() });
    }
    let tl: gsap.core.Timeline | null = null, fora = false;
    const abre = () => {
      if (fora) return;
      const vagas = [...vivo.querySelectorAll<HTMLElement>("[data-l]")], letras = vagas.map((v) => v.firstElementChild as HTMLElement), larg = vagas.map((v) => v.getBoundingClientRect().width), z = vivo.getBoundingClientRect().width / (vivo.offsetWidth || 1) || 1;
      vagas.forEach((v, i) => { v.style.width = `${larg[i]! / z}px`; });
      tl = gsap.timeline({ onComplete: () => vagas.forEach((v) => { v.style.width = ""; }) })
        .fromTo(letras, { y: de, opacity: 0, fontVariationSettings: FINA }, { y: 0, opacity: 1, fontVariationSettings: CHEIA, duration: 0.72, stagger: { amount: 0.24, from: "center" }, ease: "power4.out", clearProps: "transform,opacity,fontVariationSettings" });
      const p = vivo.querySelector(".patio-ponto"); if (p) tl.fromTo(p, { scale: 0, y: -26 }, { scale: 1, y: 0, duration: 0.5, ease: "bounce.out", clearProps: "transform" }, 0.42);
    };
    if (document.fonts.status === "loaded") abre(); else void document.fonts.ready.then(abre);
    return () => { fora = true; tl?.kill(); vivo.querySelectorAll<HTMLElement>("[data-l]").forEach((v) => { v.style.width = ""; gsap.set(v.firstElementChild, { clearProps: "all" }); }); };
  }, [texto, de]);
  const ps = texto.split(" ");
  return (
    <span className="patio-viva" ref={ref}>
      <span className="patio-sr">{texto}</span>
      <span className="patio-viva-l" aria-hidden="true">
        {ps.map((p, i) => <Fragment key={`${i}${p}`}>{i > 0 && " "}<span className="patio-viva-p">{[...p].map((l, j) => <i key={j} data-l=""><i>{l}</i></i>)}{ponto && i === ps.length - 1 && <b className="patio-ponto" />}</span></Fragment>)}
      </span>
    </span>
  );
}
