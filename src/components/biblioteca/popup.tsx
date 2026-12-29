"use client";

import { useLayoutEffect, useRef } from "react";
import { gsap } from "@/motion/gsap";
import { emblema } from "./capa";

/**
 * O pop-up do livro: ao abrir, um cartão-resposta de papel se levanta da página e a caneta marca as bolinhas que formam o emblema da matéria.
 * Três planos de verdade (cartão, bolinhas e caneta) que acompanham o ponteiro. O CSS já é o estado final: sem movimento, ele só está lá.
 */
export function Popup({ nome, apos }: { nome: string; /** instante (performance.now) em que a capa termina de abrir */ apos: number }) {
  const raiz = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = raiz.current!; if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const espera = Math.max(0.05, (apos - performance.now()) / 1000);
    const ctx = gsap.context(() => {
      const L = el.offsetWidth, o = { k: 0 }, bolhas = el.querySelector<HTMLElement>(".bb-bolhas")!, caneta = el.querySelector<HTMLElement>(".bb-caneta")!;
      const marcar = () => { bolhas.style.clipPath = `inset(0 0 ${((1 - o.k) * 100).toFixed(1)}% 0)`; caneta.style.transform = `translate3d(${(L * (0.5 + 0.36 * Math.sin(o.k * 44))).toFixed(1)}px,${(L * (0.1 + 0.86 * o.k)).toFixed(1)}px,30px) rotate(-38deg)`; };
      gsap.timeline({ delay: espera }).fromTo(".bb-cartao", { rotationX: -96 }, { rotationX: 0, duration: 0.85, ease: "back.out(1.7)" }, 0).fromTo(".bb-pop-som", { opacity: 0, scaleY: 0.2 }, { opacity: 1, scaleY: 1, duration: 0.6, ease: "power2.out" }, 0)
        .fromTo(caneta, { opacity: 0 }, { opacity: 1, duration: 0.2, ease: "none" }, 0.5).to(o, { k: 1, duration: 1.15, ease: "sine.inOut", onUpdate: marcar }, 0.6)
        .add(() => { bolhas.style.clipPath = ""; }).to(caneta, { x: 0, y: 0, z: 34, rotation: 0, duration: 0.55, ease: "power3.inOut", clearProps: "transform" }).set(caneta, { clearProps: "all" });
      marcar();
    }, el);
    const mira = (e: PointerEvent) => { const b = el.getBoundingClientRect(); gsap.to(el, { "--gx": Math.max(-1, Math.min(1, (e.clientX - b.left - b.width / 2) / 260)), "--gy": Math.max(-1, Math.min(1, (e.clientY - b.top - b.height / 2) / 320)), duration: 0.6, ease: "power3.out", overwrite: "auto" }); };
    addEventListener("pointermove", mira, { passive: true }); return () => { removeEventListener("pointermove", mira); gsap.killTweensOf(el); ctx.revert(); };
  }, [apos]);
  return (
    <div ref={raiz} className="bb-pop" aria-hidden="true">
      <i className="bb-pop-som" />
      <div className="bb-cartao"><i className="bb-aneis" /><i className="bb-bolhas" style={{ backgroundImage: `url(/biblioteca/bolhas-${emblema(nome)}.webp)` }} /><i className="bb-caneta"><img src="/inicio/prova/caneta.webp" alt="" width={720} height={66} draggable={false} /></i></div>
    </div>
  );
}
