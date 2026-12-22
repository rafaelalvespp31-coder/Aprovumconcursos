"use client";

import { useEffect } from "react";
import "./tilt.css";

/**
 * Tilt 3D dos cartões: qualquer elemento com `data-tilt` (opcional: `data-tilt="6"` = inclinação máxima em graus)
 * inclina levemente na direção do mouse. Um único ouvinte delegado cuida de todos os cartões da página.
 * Só para mouse/trackpad (ponteiro fino com hover) e desligado para quem pediu menos movimento.
 */
const PADRAO = 7; // graus
const LEVANTE = 4; // px

export function TiltRoot() {
  useEffect(() => {
    const fino = window.matchMedia("(hover: hover) and (pointer: fine)");
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (!fino.matches) return;

    let atual: HTMLElement | null = null;
    let quadro = 0;
    let ult: PointerEvent | null = null;

    const soltar = (el: HTMLElement) => {
      el.style.transition = "transform .55s cubic-bezier(.2,.8,.2,1)";
      el.style.transform = "";
      el.style.willChange = "";
      el.removeAttribute("data-tilt-ativo");
      window.setTimeout(() => { if (el !== atual) el.style.transition = ""; }, 600);
    };

    const aplicar = () => {
      quadro = 0;
      const e = ult;
      if (!e || !atual) return;
      const r = atual.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const max = Number(atual.dataset.tilt) || PADRAO;
      const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      const rx = (0.5 - y) * 2 * max;
      const ry = (x - 0.5) * 2 * max;
      atual.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-${LEVANTE}px) scale(1.012)`;
      atual.style.setProperty("--tilt-x", `${(x * 100).toFixed(1)}%`);
      atual.style.setProperty("--tilt-y", `${(y * 100).toFixed(1)}%`);
    };

    const mover = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || reduzido.matches) return;
      const alvo = (e.target as Element | null)?.closest?.<HTMLElement>("[data-tilt]") ?? null;
      if (alvo !== atual) {
        if (atual) soltar(atual);
        atual = alvo;
        if (atual) {
          atual.style.transition = "transform .14s ease-out, box-shadow .3s";
          atual.style.willChange = "transform";
          atual.setAttribute("data-tilt-ativo", "");
          // reflexo de luz que acompanha o mouse (só em cartões posicionados, para não bagunçar o layout)
          if (!atual.querySelector(":scope > .tilt-brilho") && getComputedStyle(atual).position !== "static") {
            const b = document.createElement("span");
            b.className = "tilt-brilho";
            b.setAttribute("aria-hidden", "true");
            atual.appendChild(b);
          }
        }
      }
      ult = e;
      if (atual && !quadro) quadro = requestAnimationFrame(aplicar);
    };
    const sair = () => { if (atual) { soltar(atual); atual = null; } };

    document.addEventListener("pointermove", mover, { passive: true });
    document.addEventListener("pointerleave", sair);
    window.addEventListener("blur", sair);
    window.addEventListener("scroll", sair, { passive: true });
    return () => {
      document.removeEventListener("pointermove", mover);
      document.removeEventListener("pointerleave", sair);
      window.removeEventListener("blur", sair);
      window.removeEventListener("scroll", sair);
      if (quadro) cancelAnimationFrame(quadro);
      if (atual) soltar(atual);
    };
  }, []);
  return null;
}
