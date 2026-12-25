"use client";

import { useEffect, useRef } from "react";
import { densidade, desenharFundo, semMovimento, temMotor } from "./motor";

/** O fundo da página: as folhas gigantes. Só redesenha enquanto a rolagem anda; parado, não custa nada. */
export function FundoFolhas() {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    if (!c || !temMotor()) return;
    const fixo = semMovimento() || document.documentElement.hasAttribute("data-leve");
    let raf = 0, S = 1, atual = window.scrollY, escuro = document.documentElement.dataset.tema === "escuro";
    const alvo = () => (fixo ? 0 : window.scrollY);
    const pinta = () => desenharFundo(c, S, 0.35 + atual / 1500, escuro);
    const quadro = () => { raf = 0; const d = alvo() - atual; atual = Math.abs(d) < 0.6 ? alvo() : atual + d * 0.14; pinta(); if (atual !== alvo()) raf = requestAnimationFrame(quadro); };
    const pedir = () => { raf ||= requestAnimationFrame(quadro); };
    const medir = () => {
      // telas grandes desenham em 1×: as folhas são suaves e o custo por quadro fica baixo
      S = c.clientWidth > 900 ? 1 : Math.min(1.5, densidade()); const w = Math.round(c.clientWidth * S), h = Math.round(c.clientHeight * S);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } if (fixo) atual = 0; pinta(); c.dataset.gl = "";
    };
    const ro = new ResizeObserver(medir); ro.observe(c); medir();
    const mo = new MutationObserver(() => { escuro = document.documentElement.dataset.tema === "escuro"; pinta(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    if (!fixo) window.addEventListener("scroll", pedir, { passive: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); window.removeEventListener("scroll", pedir); };
  }, []);
  return <div className="lm-folhas" aria-hidden><canvas ref={cv} /></div>;
}
