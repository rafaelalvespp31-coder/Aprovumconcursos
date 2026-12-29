import { useEffect, useRef } from "react";

/** Arrastar para os lados dentro de um card sem prender a rolagem da página nem disparar o link que está embaixo. */
export interface Gesto { /** dx em px desde o começo */ mover: (dx: number) => void; /** soltou: dx e velocidade em px/s */ soltar: (dx: number, v: number) => void; tocou?: () => void }
export function useArrasto(alvo: React.RefObject<HTMLElement | null>, gesto: Gesto) {
  const g = useRef(gesto); useEffect(() => { g.current = gesto; });
  useEffect(() => {
    const el = alvo.current; if (!el) return; let vai = false, andou = false, x0 = 0, y0 = 0, x = 0, t = 0, v = 0;
    const baixo = (e: PointerEvent) => { if (e.button) return; vai = true; andou = false; x0 = x = e.clientX; y0 = e.clientY; t = performance.now(); v = 0; g.current.tocou?.(); };
    const move = (e: PointerEvent) => { if (!vai) return; const dx = e.clientX - x0, dy = e.clientY - y0; if (!andou) { if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; andou = true; try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } } const n = performance.now(); if (n - t > 6) { v = (e.clientX - x) / ((n - t) / 1000); x = e.clientX; t = n; } g.current.mover(dx); };
    const fim = (e: PointerEvent) => { if (!vai) return; vai = false; if (andou) { g.current.soltar(e.type === "pointercancel" ? 0 : e.clientX - x0, e.type === "pointercancel" ? 0 : v); setTimeout(() => { andou = false; }, 60); } };
    const clique = (e: MouseEvent) => { if (andou) { e.preventDefault(); e.stopPropagation(); } };
    el.addEventListener("pointerdown", baixo); el.addEventListener("pointermove", move); addEventListener("pointerup", fim); el.addEventListener("pointercancel", fim); el.addEventListener("click", clique, true);
    return () => { el.removeEventListener("pointerdown", baixo); el.removeEventListener("pointermove", move); removeEventListener("pointerup", fim); el.removeEventListener("pointercancel", fim); el.removeEventListener("click", clique, true); };
  }, [alvo]);
}
export const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** chama `f` a cada `ms` enquanto o elemento estiver na tela e ninguém tiver mexido nele */
export function useAuto(alvo: React.RefObject<HTMLElement | null>, mexeu: React.RefObject<boolean>, ms: number, f: () => void, chegou?: () => void) {
  const fn = useRef(f), ch = useRef(chegou); useEffect(() => { fn.current = f; ch.current = chegou; });
  useEffect(() => {
    const el = alvo.current; if (!el) return; let t = 0, ja = false; const io = new IntersectionObserver((es) => { const v = es[es.length - 1]!.isIntersecting; clearInterval(t); if (!v) return; if (!ja) { ja = true; ch.current?.(); } if (!calmo()) t = window.setInterval(() => { if (!mexeu.current && !document.hidden) fn.current(); }, ms); }, { threshold: 0.55 }); io.observe(el); return () => { clearInterval(t); io.disconnect(); };
  }, [alvo, mexeu, ms]);
}
