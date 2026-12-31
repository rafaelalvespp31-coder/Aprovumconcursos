"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { gsap } from "@/motion/gsap";

const parado = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Painel de vidro que nasce do botão que o abriu e volta para ele. É um <dialog>: prende o foco, fecha com Esc e devolve o foco. */
export function Painel({ aberto, titulo, origem, aoFechar, children, testId }: { aberto: boolean; titulo: string; origem: () => HTMLElement | null; aoFechar: () => void; children: ReactNode; testId?: string }) {
  const ref = useRef<HTMLDialogElement>(null), de = useRef(origem); useEffect(() => { de.current = origem; });
  useEffect(() => {
    const d = ref.current; if (!d) return; const b = () => { const o = de.current()?.getBoundingClientRect(), r = d.getBoundingClientRect(); return o ? { x: o.left + o.width / 2 - (r.left + r.width / 2), y: o.top + o.height / 2 - (r.top + r.height / 2), scaleX: Math.max(0.1, o.width / r.width), scaleY: Math.max(0.06, o.height / r.height) } : { y: 60, scaleX: 0.9, scaleY: 0.9 }; };
    if (aberto && !d.open) { d.showModal(); d.focus(); if (!parado()) { gsap.fromTo(d, { ...b(), borderRadius: 60, opacity: 0.4 }, { x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 30, opacity: 1, duration: 0.5, ease: "expo.out", clearProps: "transform,borderRadius,opacity" }); gsap.fromTo(d.querySelectorAll("[data-pp]"), { opacity: 0, y: 22, rotateX: -24, transformPerspective: 700 }, { opacity: 1, y: 0, rotateX: 0, duration: 0.45, delay: 0.12, stagger: 0.04, ease: "power3.out", clearProps: "all" }); } }
    if (!aberto && d.open) { if (parado()) { d.close(); return; } gsap.to(d, { ...b(), opacity: 0, duration: 0.26, ease: "power2.in", onComplete: () => { d.close(); gsap.set(d, { clearProps: "all" }); } }); }
  }, [aberto]);
  return (
    <dialog ref={ref} tabIndex={-1} className="fp" aria-label={titulo} data-testid={testId} onCancel={(e) => { e.preventDefault(); aoFechar(); }} onClick={(e) => { if (e.target === ref.current) aoFechar(); }}>
      <div className="fp-dentro"><div className="fp-topo"><h2>{titulo}</h2><button type="button" onClick={aoFechar} aria-label="Fechar"><X aria-hidden /></button></div>{children}</div>
    </dialog>
  );
}
