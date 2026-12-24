"use client";

import { useEffect, useRef, type ReactNode } from "react";
import type { Liquido } from "./liquido/cena";
import { EVENTO_LIQUIDO, type SinalLiquido } from "./sinais";

/**
 * Palco da tela de entrada: o grafite líquido (canvas em tela cheia) atrás e o card em HTML por cima. O motor só é baixado depois da
 * página pronta; sem WebGL2 fica o card de vidro em CSS sobre uma imagem parada. O formulário avisa a cena por eventos (./sinais).
 */
export function EntradaVidro({ children, lado }: { children: ReactNode; lado: ReactNode }) {
  const raiz = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), card = useRef<HTMLElement>(null);

  useEffect(() => {
    const r = raiz.current, t = tela.current, c = card.current;
    if (!r || !t || !c) return;
    let liq: Liquido | null = null, vivo = true;
    const falhou = () => { r.classList.remove("lg-gl"); r.classList.add("lg-sem"); };
    const campos = ["email", "senha", "entrar"].map((n) => c.querySelector<HTMLElement>(`[data-campo=${n}]`) ?? c) as [HTMLElement, HTMLElement, HTMLElement];
    import("./liquido/cena")
      .then(({ iniciarLiquido }) => iniciarLiquido(t, { card: c, campos }, { pronto: () => { if (vivo) { r.classList.remove("lg-sem"); r.classList.add("lg-gl"); } }, falhou }))
      .then((m) => { if (vivo) liq = m; else m.parar(); })
      .catch(() => { if (vivo) falhou(); });
    const ouvir = (e: Event) => { const d = (e as CustomEvent<SinalLiquido>).detail; if (d.tipo === "sinal") liq?.sinal(d.campo); else liq?.ocupado(d.sim); };
    const tocar = (e: PointerEvent) => liq?.toque(e.clientX, e.clientY);
    window.addEventListener(EVENTO_LIQUIDO, ouvir); c.addEventListener("pointerdown", tocar, { passive: true });
    return () => { vivo = false; liq?.parar(); window.removeEventListener(EVENTO_LIQUIDO, ouvir); c.removeEventListener("pointerdown", tocar); };
  }, []);

  return (
    <div ref={raiz} className="lg">
      <canvas ref={tela} className="lg-tela" aria-hidden="true" />
      <main id="conteudo" className="lg-grade">
        <div className="lg-lado">{lado}</div>
        <section ref={card} className="lg-card" aria-labelledby="login-titulo">{children}</section>
      </main>
    </div>
  );
}
