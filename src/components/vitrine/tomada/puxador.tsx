"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/motion/gsap";
import { useAssinar } from "../assinar";

/**
 * "Quero o meu plano": a esfera é o puxador. No toque, só aciona arrastando até o fim; no mouse, arraste ou clique; no teclado, Enter/Espaço.
 */
export function Puxador() {
  const abrir = useAssinar();
  const ref = useRef<HTMLButtonElement>(null);
  const acao = useRef(abrir);
  useEffect(() => { acao.current = abrir; }, [abrir]);

  useEffect(() => {
    const b = ref.current;
    if (!b) return;
    const est = { x: 0 };
    let puxando = false, x0 = 0, max = 1, mexeu = false, toque = false;
    const pinta = () => { b.style.setProperty("--x", `${est.x.toFixed(1)}px`); b.style.setProperty("--r", `${(est.x * 1.6).toFixed(0)}deg`); b.style.setProperty("--p", (est.x / max).toFixed(3)); };
    const medir = () => { const k = b.querySelector<HTMLElement>(".px-k"); max = Math.max(b.clientWidth - (k?.offsetWidth ?? 60) - 14, 1); };
    const voltar = () => gsap.to(est, { x: 0, duration: 0.7, ease: "elastic.out(1,.6)", onUpdate: pinta, overwrite: true });
    const descer = (e: PointerEvent) => {
      if (e.button > 0) return;
      medir(); puxando = true; mexeu = false; toque = e.pointerType !== "mouse"; x0 = e.clientX - est.x;
      gsap.killTweensOf(est); b.setPointerCapture(e.pointerId); b.dataset.puxando = "";
    };
    const mover = (e: PointerEvent) => { if (!puxando) return; const d = e.clientX - x0; if (Math.abs(d) > 5) mexeu = true; est.x = Math.max(0, Math.min(max, d)); pinta(); };
    const soltar = () => {
      if (!puxando) return;
      puxando = false; delete b.dataset.puxando;
      if (est.x / max > 0.8) gsap.to(est, { x: max, duration: 0.14, ease: "power2.out", onUpdate: pinta, overwrite: true, onComplete: () => { acao.current(); gsap.delayedCall(0.6, voltar); } });
      else {
        if (toque && !mexeu) gsap.timeline().to(est, { x: 34, duration: 0.22, ease: "power2.out", onUpdate: pinta }).add(() => { voltar(); }); // toque simples: mostra que é para puxar
        else voltar();
      }
    };
    const clique = (e: MouseEvent) => { if (e.detail === 0 || (!toque && !mexeu)) acao.current(); };
    b.addEventListener("pointerdown", descer); b.addEventListener("pointermove", mover);
    b.addEventListener("pointerup", soltar); b.addEventListener("pointercancel", soltar); b.addEventListener("click", clique);
    return () => {
      gsap.killTweensOf(est);
      b.removeEventListener("pointerdown", descer); b.removeEventListener("pointermove", mover);
      b.removeEventListener("pointerup", soltar); b.removeEventListener("pointercancel", soltar); b.removeEventListener("click", clique);
    };
  }, []);

  return (
    <button ref={ref} type="button" className="px">
      <span className="px-f" aria-hidden="true" />
      <span className="px-t">Quero o meu plano</span>
      <span className="px-s" aria-hidden="true"><i /><i /><i /></span>
      <span className="px-k tm-orbe-img" aria-hidden="true" />
    </button>
  );
}
