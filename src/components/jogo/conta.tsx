"use client";
import { useEffect, useRef } from "react";
import { gsap } from "@/motion/gsap";

/** Número que conta até o valor quando aparece e sempre que muda. O leitor de tela lê só o valor final. */
export function Conta({ valor, sinal = false }: { valor: number; sinal?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null), de = useRef(0), txt = (n: number) => `${sinal && n > 0 ? "+" : ""}${n.toLocaleString("pt-BR")}`;
  useEffect(() => {
    const el = ref.current; if (!el) return; const escreve = (n: number) => { el.textContent = `${sinal && n > 0 ? "+" : ""}${n.toLocaleString("pt-BR")}`; };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { escreve(valor); return; }
    const o = { n: de.current }; let tw: gsap.core.Tween | null = null; escreve(o.n);
    const io = new IntersectionObserver(([e]) => { if (!e?.isIntersecting) return; io.disconnect(); tw = gsap.to(o, { n: valor, duration: 0.9, ease: "power3.out", onUpdate: () => { de.current = Math.round(o.n); escreve(de.current); } }); }, { threshold: 0.3 });
    io.observe(el); return () => { io.disconnect(); tw?.kill(); };
  }, [valor, sinal]);
  return <><span className="patio-sr">{txt(valor)}</span><span ref={ref} aria-hidden="true">{txt(valor)}</span></>;
}
