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
    return () => { window.removeEventListener("scroll", aoRolar); if (quadro) cancelAnimationFrame(quadro); delete el.dataset.rolou; };
  }, []);
  return null;
}
