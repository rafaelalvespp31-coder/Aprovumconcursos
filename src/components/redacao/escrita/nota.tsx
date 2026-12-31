"use client";
import { useLayoutEffect, useRef } from "react";
import "@fontsource-variable/mona-sans/wdth.css";
import { gsap } from "@/motion/gsap";
import "./correcao.css";

/** A nota no alto da folha corrigida. Na primeira vez a câmera se aproxima da página e os algarismos rolam até a nota real; depois, já aparece pronta. */
export function Nota({ id, nota, max, pct, classe, rotulo }: { id: string; nota: number; max: number; pct: number; classe: string | null; rotulo: string }) {
  const ref = useRef<HTMLDivElement>(null), ds = String(nota).split("");
  useLayoutEffect(() => {
    const el = ref.current, folha = el?.closest<HTMLElement>(".nt-folha"); if (!el || !folha || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ch = `redacao-nota-${id}`; try { if (sessionStorage.getItem(ch)) return; } catch { /* modo privado */ }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ onComplete: () => { try { sessionStorage.setItem(ch, "1"); } catch { /* modo privado */ } } });
      tl.fromTo(folha, { transformPerspective: 1150, transformOrigin: "50% 30%", rotateX: 38, rotateZ: -4, z: -420, opacity: 0 }, { rotateX: 0, rotateZ: 0, z: 0, opacity: 1, duration: 1.15, ease: "power3.inOut", clearProps: "transform,transformOrigin,opacity" }, 0)
        .fromTo(el.querySelectorAll(".nt-rolo"), { y: 0, yPercent: 0 }, { y: 0, yPercent: (_, t: HTMLElement) => -100 * Number(t.dataset.v) / Number(t.dataset.n), duration: 1.5, ease: "expo.out", stagger: 0.12 }, 0.75)
        .fromTo(el.querySelector(".nt-fio i"), { scaleX: 0 }, { scaleX: 1, duration: 1.1, ease: "power3.out" }, 1).fromTo(el.querySelectorAll("[data-nt]"), { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: "power3.out", clearProps: "all" }, 1.2);
    });
    return () => ctx.revert();
  }, [id]);
  return (
    <div ref={ref} className="nt">
      <p className="nt-r">{rotulo}</p>
      <p className="nt-n" data-testid="redacao-nota" aria-label={`Nota ${nota} de ${max}`}><span aria-hidden className="nt-ds">{ds.map((d, i) => /\d/.test(d) ? <span key={i} className="nt-d"><span className="nt-rolo" data-v={10 + Number(d)} data-n={20} style={{ transform: `translateY(${(-100 * (10 + Number(d))) / 20}%)` }}>{Array.from({ length: 20 }, (_, k) => <i key={k}>{k % 10}</i>)}</span></span> : <span key={i}>{d}</span>)}</span><small aria-hidden>de {max}</small></p>
      <span className="nt-fio" role="img" aria-label={`${pct}% de aproveitamento`}><i style={{ width: `${pct}%` }} /></span>
      <p className="nt-c" data-nt=""><b>{classe}</b>{pct}% de aproveitamento</p>
    </div>
  );
}
