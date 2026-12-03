"use client";

import { useEffect } from "react";

/** Liga a "borda viva" (.bv): o fio de luz aponta para o dedo/mouse enquanto ele está sobre o elemento. Uma escuta só para a página inteira. */
export function useBordaViva() {
  useEffect(() => {
    let atual: HTMLElement | null = null;
    const limpar = () => { if (atual) { delete atual.dataset.bv; atual.style.removeProperty("--pa"); atual = null; } };
    const mover = (e: PointerEvent) => {
      const el = e.target instanceof Element ? e.target.closest<HTMLElement>(".bv") : null;
      if (el !== atual) limpar();
      if (!el) return;
      const r = el.getBoundingClientRect();
      const ang = (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
      el.style.setProperty("--pa", `${ang.toFixed(1)}deg`);
      el.dataset.bv = "";
      atual = el;
    };
    window.addEventListener("pointermove", mover, true);
    window.addEventListener("pointerdown", mover, true);
    window.addEventListener("pointerup", limpar, true);
    window.addEventListener("pointercancel", limpar, true);
    document.addEventListener("pointerleave", limpar);
    return () => {
      window.removeEventListener("pointermove", mover, true);
      window.removeEventListener("pointerdown", mover, true);
      window.removeEventListener("pointerup", limpar, true);
      window.removeEventListener("pointercancel", limpar, true);
      document.removeEventListener("pointerleave", limpar);
      limpar();
    };
  }, []);
}
