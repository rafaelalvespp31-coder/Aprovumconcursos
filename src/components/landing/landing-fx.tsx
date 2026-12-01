"use client";

import { useEffect } from "react";

/** Brilho que segue o cursor e leve inclinação 3D nos painéis (só com mouse; respeita "reduzir movimento"). */
export function LandingFx() {
  useEffect(() => {
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const alvo = (e: Event) => (e.target as HTMLElement | null)?.closest<HTMLElement>(".lx-hud, .lx-tile") ?? null;
    const move = (e: PointerEvent) => {
      const el = alvo(e);
      if (!el) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        if (!reduz) {
          el.style.setProperty("--ry", `${((x - 0.5) * 5).toFixed(2)}deg`);
          el.style.setProperty("--rx", `${((0.5 - y) * 4).toFixed(2)}deg`);
        }
      });
    };
    const sai = (e: PointerEvent) => {
      const el = alvo(e);
      if (!el) return;
      el.style.setProperty("--rx", "0deg");
      el.style.setProperty("--ry", "0deg");
    };
    document.addEventListener("pointermove", move, { passive: true });
    document.addEventListener("pointerout", sai, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("pointermove", move);
      document.removeEventListener("pointerout", sai);
    };
  }, []);
  return null;
}
