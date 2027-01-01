"use client";
import { useEffect, type RefObject } from "react";
import { nivelAtual } from "./movimento";

const QUADROS = 12;
/** Os objetos 3D que abrem cada parte giram com a rolagem: um ouvinte só, e apenas os que estão na tela. Sem movimento, ficam no ângulo do meio. */
export function useGiro(raiz: RefObject<HTMLElement | null>, chave: string) {
  useEffect(() => {
    const el = raiz.current; if (!el || nivelAtual() === "performance" || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const visiveis = new Set<HTMLElement>(); let raf = 0;
    const pintar = () => { raf = 0; const h = innerHeight; visiveis.forEach((o) => { const r = o.getBoundingClientRect(), p = 1 - (r.top + r.height / 2) / h, f = `${Math.max(0, Math.min(QUADROS - 1, Math.round(p * (QUADROS + 1) - 1)))}`; if (o.dataset.f !== f) { o.dataset.f = f; o.style.setProperty("--f", f); } }); };
    const pedir = () => { if (!raf && visiveis.size) raf = requestAnimationFrame(pintar); };
    const io = new IntersectionObserver((l) => { l.forEach((e) => { if (e.isIntersecting) visiveis.add(e.target as HTMLElement); else visiveis.delete(e.target as HTMLElement); }); pedir(); });
    el.querySelectorAll<HTMLElement>("[data-giro]").forEach((o) => io.observe(o)); window.addEventListener("scroll", pedir, { passive: true });
    return () => { io.disconnect(); cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); };
  }, [raiz, chave]);
}
