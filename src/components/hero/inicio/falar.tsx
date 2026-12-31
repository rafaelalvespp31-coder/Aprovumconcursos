"use client";

import { useEffect, useRef, type CSSProperties, type MouseEvent } from "react";
import { GlassEffect, type ControleVidro } from "@/components/vidro/glass-effect";
import { ligarVidroFalar, type VidroFalar } from "./falar-4d";
import "./falar.css";

/** "Falar com o Mentor": uma gota do cristal da esfera cai, pousa e se abre numa cápsula de vidro. Abre a conversa por voz. */
export function FalarMentor({ x, y, aoAbrir, aoPreparar }: { x: number; y: number; aoAbrir: (e: MouseEvent) => void; aoPreparar: () => void }) {
  const bt = useRef<HTMLButtonElement>(null), vidro = useRef<ControleVidro>(null), luz = useRef<VidroFalar | null>(null);
  useEffect(() => { const v = ligarVidroFalar(bt.current!, () => vidro.current?.pecas() ?? { pecas: [], folga: 0 }); luz.current = v; return () => { luz.current = null; v?.fim(); }; }, []);
  // as peças andam por CSS na chegada: o contorno e a luz as acompanham quadro a quadro
  const segue = () => { vidro.current?.acompanhar(1500); luz.current?.acordar(1500); }, animo = (n: number) => { luz.current?.animo(n); }, solta = () => animo(0);
  return (
    <button ref={bt} type="button" className="fm" aria-haspopup="dialog" aria-label="Falar com o Mentor IA" style={{ "--x": x, "--y": y } as CSSProperties} onClick={aoAbrir} onFocus={aoPreparar} onAnimationStart={segue}
      onPointerDown={() => { animo(1); aoPreparar(); }} onPointerUp={solta} onPointerCancel={solta} onPointerEnter={(e) => { if (e.pointerType !== "touch") { animo(0.6); aoPreparar(); } }} onPointerLeave={solta}>
      <GlassEffect ref={vidro} spacing={15} />
      <span className="fm-corpo" data-glass="" data-glass-toque="" />
      <span className="fm-lente" data-glass="" data-glass-toque=""><i aria-hidden="true"><b /><b /><b /><b /><b /></i></span>
      <span className="fm-tx"><strong>Falar com o Mentor</strong><small>Conversa por voz</small></span>
    </button>
  );
}
