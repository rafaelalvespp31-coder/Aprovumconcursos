"use client";

import { useEffect, useRef } from "react";
import { densidade, desenharIris, semMovimento, temMotor } from "@/components/meu-estudo/laminas/motor";

/** Estado vivo do fundo, em px de tela: os cartões de vidro refratam exatamente o que está atrás deles. */
export const estadoIris = { cx: 0, cy: 0, r: 0, rola: 0, voz: 0, escuro: false, aviso: null as (() => void) | null };

/** Fundo da página inicial: o diafragma em volta da esfera. Redesenha só quando a página rola ou há voz; parado, não custa nada. */
export function FundoIris({ voz, falando }: { voz: React.RefObject<number>; falando: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const pedirRef = useRef<() => void>(() => {});
  const vivo = useRef(falando);
  useEffect(() => { vivo.current = falando; pedirRef.current(); }, [falando]);
  useEffect(() => {
    const c = cv.current, esfera = document.querySelector<HTMLElement>("[data-esfera]");
    if (!c || !esfera || !temMotor()) return;
    const parado = semMovimento();
    let raf = 0, S = 1, giro = 0, nv = 0, zoom = 1, ox = 0, oy = 0, r0 = 1;
    // a posição é medida uma vez (em relação à página); rolar só soma, sem reler o layout
    const quadro = () => {
      raf = 0;
      const alvo = parado ? 0 : window.scrollY / 900; giro += (alvo - giro) * 0.12; nv += (voz.current - nv) * 0.3;
      Object.assign(estadoIris, { cx: ox, cy: oy - window.scrollY / zoom, r: r0, rola: giro, voz: nv, escuro: document.documentElement.dataset.tema === "escuro" });
      desenharIris(c, S, estadoIris); estadoIris.aviso?.();
      c.dataset.gl = "";
      if (vivo.current || Math.abs(alvo - giro) > 0.0008 || nv > 0.01) raf = requestAnimationFrame(quadro);
    };
    const pedir = () => { raf ||= requestAnimationFrame(quadro); };
    pedirRef.current = pedir;
    const medir = () => {
      const cr = c.getBoundingClientRect(), e = esfera.getBoundingClientRect(); if (!cr.width || !e.width) return;
      zoom = cr.width / c.clientWidth || 1;
      ox = (e.left + e.width / 2) / zoom; oy = (e.top + window.scrollY + e.height / 2) / zoom; r0 = e.width / 2 / zoom;
      S = c.clientWidth > 900 ? 1 : Math.min(1.5, densidade()); const w = Math.round(c.clientWidth * S), h = Math.round(c.clientHeight * S);
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      cancelAnimationFrame(raf); quadro();
    };
    const ro = new ResizeObserver(medir); ro.observe(c); ro.observe(esfera); ro.observe(document.body); medir();
    const mo = new MutationObserver(pedir); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    window.addEventListener("scroll", pedir, { passive: true });
    return () => { cancelAnimationFrame(raf); ro.disconnect(); mo.disconnect(); window.removeEventListener("scroll", pedir); };
  }, [voz]);
  return <div className="in-fundo" aria-hidden="true"><canvas ref={cv} /></div>;
}
