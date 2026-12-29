"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "@/motion/gsap";

/**
 * O pop-up do livro: ao abrir, o objeto da capa se levanta da página, gira até ficar de frente e assenta com a própria sombra. Depois acompanha
 * o ponteiro. O CSS já é o estado final: sem movimento, ele só está lá.
 */
export function Popup({ objeto, apos }: { objeto: string; /** instante (performance.now) em que a capa termina de abrir */ apos: number }) {
  const raiz = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = raiz.current!; if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const espera = Math.max(0.05, (apos - performance.now()) / 1000);
    const ctx = gsap.context(() => {
      gsap.timeline({ delay: espera }).fromTo(".bb-obj", { rotationX: -88, rotationZ: -16, yPercent: 34, scale: 0.55 }, { rotationX: 0, rotationZ: 0, yPercent: 0, scale: 1, duration: 1.05, ease: "back.out(1.5)" }, 0)
        .fromTo(".bb-obj", { filter: "brightness(.35)" }, { filter: "brightness(1)", duration: 0.7, ease: "power1.out", clearProps: "filter" }, 0).fromTo(".bb-pop-som", { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.8, ease: "power2.out" }, 0.12);
    }, el);
    const mira = (e: PointerEvent) => { const b = el.getBoundingClientRect(); gsap.to(el, { "--gx": Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / 260)), "--gy": Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / 320)), duration: 0.6, ease: "power3.out", overwrite: "auto" }); };
    addEventListener("pointermove", mira, { passive: true }); return () => { removeEventListener("pointermove", mira); gsap.killTweensOf(el); ctx.revert(); };
  }, [apos]);
  return <div ref={raiz} className="bb-pop" aria-hidden="true"><i className="bb-pop-som" /><div className="bb-vira"><img className="bb-obj" src={`/biblioteca/obj-${objeto}.webp`} alt="" width={460} height={460} draggable={false} /></div></div>;
}
