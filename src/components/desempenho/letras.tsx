"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";

const Camada = ({ texto, velha }: { texto: string; velha?: boolean }) => <span className="dl-camada" data-velha={velha ? "" : undefined} aria-hidden>{texto.split(" ").map((p, i, t) => <span key={i}><span className="dl-pal">{[...p].map((l, k) => <span key={k} data-l="">{l}</span>)}</span>{i < t.length - 1 ? " " : ""}</span>)}</span>;

/** Frase que troca letra a letra girando no mesmo eixo das bolinhas da parede: a antiga vira para trás e a nova chega pela frente. */
export function Letras({ children: texto, className = "" }: { children: string; className?: string }) {
  const raiz = useRef<HTMLSpanElement>(null), [par, setPar] = useState({ agora: texto, antes: "" }); if (par.agora !== texto) setPar({ agora: texto, antes: par.agora });
  useLayoutEffect(() => {
    const el = raiz.current; if (!el) return; const nova = el.querySelectorAll(".dl-camada:not([data-velha]) [data-l]"), velha = el.querySelectorAll(".dl-camada[data-velha] [data-l]");
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { gsap.set(velha, { opacity: 0 }); return; }
    const cx = gsap.context(() => {
      const e = { amount: 0.24, from: "start" as const };
      gsap.fromTo(velha, { rotateX: 0, opacity: 1, transformPerspective: 420, transformOrigin: "50% 50% -14px" }, { rotateX: 92, opacity: 0, duration: 0.26, ease: "power2.in", stagger: e });
      gsap.fromTo(nova, { rotateX: -96, opacity: 0, transformPerspective: 420, transformOrigin: "50% 50% -14px" }, { rotateX: 0, opacity: 1, duration: 0.62, delay: 0.12, ease: "back.out(1.9)", stagger: e, clearProps: "transform,opacity" });
    }, el);
    return () => cx.revert();
  }, [par.agora]);
  return <span ref={raiz} className={`dl ${className}`}><span className="sr-only">{par.agora}</span><Camada texto={par.agora} />{par.antes && <Camada key={par.antes} texto={par.antes} velha />}</span>;
}
