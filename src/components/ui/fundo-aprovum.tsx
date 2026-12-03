"use client";

import "./fundo-aprovum.css";

const LINHAS = [250, 640, 1030, 1420] as const;

/** Pano de fundo com "APROVUM" em contorno pontilhado (decorativo). Estático: uma camada só, desenhada uma vez (sem animação nem paralaxe, para não pesar a rolagem). */
export function FundoAprovum() {
  return (
    <div className="fa" aria-hidden>
      <svg viewBox="0 0 900 1600" preserveAspectRatio="xMidYMin slice" role="presentation">
        {LINHAS.map((y, i) => (
          <text key={y} className={i === 1 ? "v" : undefined} x="24" y={y} fontSize="190" textLength="852" lengthAdjust="spacingAndGlyphs">APROVUM</text>
        ))}
      </svg>
    </div>
  );
}
