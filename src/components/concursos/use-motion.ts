"use client";

import { useEffect, type RefObject } from "react";

/**
 * Movimento da página Concursos (GSAP + ScrollTrigger, carregados sob demanda). Rápido e discreto:
 * entrada do topo, revelação dos cards ao rolar e profundidade sutil no leque de brasões.
 * Sem `prefers-reduced-motion: no-preference` nada é animado; sem JavaScript tudo continua visível.
 * `chave` muda quando entram cards novos (filtro, "carregar mais"); só os ainda não vistos animam.
 */
export function useConcursosMotion(root: RefObject<HTMLElement | null>, chave: string) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    let off = false;
    let cleanup: (() => void) | undefined;
    void (async () => {
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import("gsap"), import("gsap/ScrollTrigger")]);
      if (off) return;
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const topo = el.querySelectorAll<HTMLElement>("[data-hero]:not([data-visto])");
        if (topo.length) {
          topo.forEach((n) => n.setAttribute("data-visto", ""));
          gsap.from(topo, { autoAlpha: 0, y: 14, duration: 0.55, ease: "power3.out", stagger: 0.07 });
        }
        const novos = Array.from(el.querySelectorAll<HTMLElement>("[data-reveal]:not([data-visto])"));
        if (novos.length) {
          gsap.set(novos, { autoAlpha: 0, y: 18 });
          ScrollTrigger.batch(novos, {
            start: "top 94%",
            once: true,
            onEnter: (lote) => {
              lote.forEach((n) => n.setAttribute("data-visto", ""));
              gsap.to(lote, { autoAlpha: 1, y: 0, duration: 0.45, ease: "power3.out", stagger: 0.06, overwrite: true, clearProps: "transform" });
            },
          });
        }
        // Profundidade sutil: só com ponteiro de precisão (mouse) e tela larga.
        const leque = el.querySelector<HTMLElement>("[data-leque]");
        if (leque && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
          const rx = gsap.quickTo(leque, "rotationY", { duration: 0.6, ease: "power3.out" });
          const ry = gsap.quickTo(leque, "rotationX", { duration: 0.6, ease: "power3.out" });
          const mover = (e: PointerEvent) => {
            const r = leque.getBoundingClientRect();
            rx(((e.clientX - (r.left + r.width / 2)) / r.width) * 8);
            ry(((e.clientY - (r.top + r.height / 2)) / r.height) * -6);
          };
          window.addEventListener("pointermove", mover, { passive: true });
          return () => window.removeEventListener("pointermove", mover);
        }
      });
      cleanup = () => mm.revert();
    })();
    return () => {
      off = true;
      cleanup?.();
    };
  }, [root, chave]);
}
