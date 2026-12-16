"use client";

import { useEffect } from "react";

/**
 * Interações de ponteiro da oferta no desktop (só com mouse e sem "reduzir movimento"):
 * o cartão da arte inclina de leve acompanhando o cursor e o botão "Assinar agora" é atraído por ele.
 * Teclado e toque não dependem disso; sem JS a página é igual, só sem o efeito.
 */
export function DeskFx() {
  useEffect(() => {
    const ok = window.matchMedia("(hover: hover) and (pointer: fine) and (min-width: 1024px) and (prefers-reduced-motion: no-preference)");
    if (!ok.matches) return;
    const card = document.querySelector<HTMLElement>(".of-dcard");
    const cta = document.querySelector<HTMLElement>(".of-dcta");
    const cleanups: Array<() => void> = [];
    let raf = 0;
    const alvo = new Map<HTMLElement, { tx: number; ty: number; x: number; y: number }>();
    const step = () => {
      let vivo = false;
      alvo.forEach((s, el) => {
        s.x += (s.tx - s.x) * 0.14;
        s.y += (s.ty - s.y) * 0.14;
        if (Math.abs(s.tx - s.x) > 0.001 || Math.abs(s.ty - s.y) > 0.001) vivo = true;
        el.style.setProperty("--px", s.x.toFixed(4));
        el.style.setProperty("--py", s.y.toFixed(4));
      });
      raf = vivo ? requestAnimationFrame(step) : 0;
    };
    const mover = (el: HTMLElement, tx: number, ty: number) => {
      const s = alvo.get(el) ?? { tx: 0, ty: 0, x: 0, y: 0 };
      s.tx = tx; s.ty = ty; alvo.set(el, s);
      if (!raf) raf = requestAnimationFrame(step);
    };
    const ligar = (el: HTMLElement | null, raio: number) => {
      if (!el) return;
      const move = (e: PointerEvent) => {
        const r = el.getBoundingClientRect();
        mover(el, ((e.clientX - r.left) / r.width - 0.5) * 2 * raio, ((e.clientY - r.top) / r.height - 0.5) * 2 * raio);
      };
      const sai = () => mover(el, 0, 0);
      el.addEventListener("pointermove", move, { passive: true });
      el.addEventListener("pointerleave", sai);
      cleanups.push(() => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", sai); });
    };
    ligar(card, 1);
    ligar(cta, 1);
    return () => { cleanups.forEach((f) => f()); if (raf) cancelAnimationFrame(raf); };
  }, []);
  return null;
}
