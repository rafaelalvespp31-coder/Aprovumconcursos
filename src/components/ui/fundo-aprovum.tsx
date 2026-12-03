"use client";

import { useEffect, useRef } from "react";
import "./fundo-aprovum.css";

const LINHAS = [250, 640, 1030, 1420] as const;

/** Pano de fundo com "APROVUM" em contorno pontilhado (decorativo). A rolagem desloca o desenho de leve (paralaxe). */
export function FundoAprovum() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    // a rolagem pode ser da janela ou de um contêiner (a Home rola dentro de .hc): escuta em captura
    const aoRolar = (e: Event) => {
      const alvo = e.target;
      const y = alvo instanceof Element ? alvo.scrollTop : window.scrollY;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => el.style.setProperty("--sy", String(y)));
    };
    document.addEventListener("scroll", aoRolar, { passive: true, capture: true });
    return () => { document.removeEventListener("scroll", aoRolar, true); cancelAnimationFrame(raf); };
  }, []);
  return (
    <div ref={ref} className="fa" aria-hidden>
      <svg viewBox="0 0 900 1600" preserveAspectRatio="xMidYMin slice" role="presentation">
        {LINHAS.map((y, i) => (
          <text key={y} className={i === 1 ? "v" : undefined} x="24" y={y} fontSize="190" textLength="852" lengthAdjust="spacingAndGlyphs">APROVUM</text>
        ))}
      </svg>
    </div>
  );
}
