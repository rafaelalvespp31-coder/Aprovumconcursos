"use client";

import { useEffect } from "react";

/** Marca o cabeçalho premium (.ph) com data-rolou quando a página desce: ele encolhe e o fio de luz acende. */
export function TopoRolagem() {
  useEffect(() => {
    const el = document.querySelector<HTMLElement>(".ph");
    if (!el) return;
    let quadro = 0;
    const atualizar = () => { quadro = 0; if (window.scrollY > 10) el.dataset.rolou = ""; else delete el.dataset.rolou; };
    const aoRolar = () => { if (!quadro) quadro = requestAnimationFrame(atualizar); };
    atualizar();
    window.addEventListener("scroll", aoRolar, { passive: true });
    // parallax: a caveira acompanha o ponteiro/dedo; os olhos acendem quando ele chega perto
    const mover = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = ((e.clientX - r.left) / r.width) * 2 - 1;
      const y = ((e.clientY - r.top) / Math.max(r.height, 1)) * 2 - 1;
      el.style.setProperty("--px", x.toFixed(3));
      el.style.setProperty("--py", Math.max(-1, Math.min(1, y)).toFixed(3));
      el.dataset.ativo = "";
    };
    const sair = () => { el.style.setProperty("--px", "0"); el.style.setProperty("--py", "0"); delete el.dataset.ativo; };
    el.addEventListener("pointermove", mover);
    el.addEventListener("pointerdown", mover);
    el.addEventListener("pointerleave", sair);
    el.addEventListener("pointerup", sair);
    return () => { window.removeEventListener("scroll", aoRolar); el.removeEventListener("pointermove", mover); el.removeEventListener("pointerdown", mover); el.removeEventListener("pointerleave", sair); el.removeEventListener("pointerup", sair); if (quadro) cancelAnimationFrame(quadro); delete el.dataset.rolou; };
  }, []);
  return null;
}
