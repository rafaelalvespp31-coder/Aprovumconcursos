"use client";

import { useEffect, useRef } from "react";
import { COR, PastaIcone, Simbolo, type Glifo } from "../base";
import { atualizar, registrar, remover, type Papel } from "./palco";

interface Props { id: string; cor: string; G: Glifo; titulo: string | null; folhas: number; modo: "cartao" | "topo" }

/** O que o palco precisa saber para filmar a pasta. */
export function papelDe(cor: string, svg: string, titulo: string | null, folhas: number, modo: Papel["modo"]): Papel {
  const c = COR(cor);
  return { cor: c.main, escura: c.dark, clara: c.light, titulo, folhas, svg, modo };
}
const NS = 'xmlns="http://www.w3.org/2000/svg"';
export const svgDe = (el: Element | null | undefined) => (el?.outerHTML ?? "").replace(/currentColor/g, "#fff").replace(/<svg /, el?.outerHTML.includes("xmlns") ? "<svg " : `<svg ${NS} `);

/** Janela da cena 3D. Sem WebGL, mostra a pasta desenhada (o cartão continua completo). */
export function CenaPasta({ id, cor, G, titulo, folhas, modo }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const molde = useRef<HTMLSpanElement>(null);
  const papel = useRef<Papel | null>(null);
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const caixa = el.closest<HTMLElement>("[data-3d]");
    papel.current = papelDe(cor, svgDe(molde.current?.firstElementChild), titulo, folhas, modo);
    let vivo = true;
    void registrar(id, el, papel.current).then((ok) => { if (vivo && caixa) { caixa.dataset["3d"] = ok ? "sim" : "nao"; if (!ok) caixa.dataset.vivo = ""; } });
    return () => { vivo = false; remover(id, el); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- mudanças de aparência entram pelo efeito abaixo, sem refazer a cena
  }, [id, modo]);
  useEffect(() => {
    const novo = papelDe(cor, svgDe(molde.current?.firstElementChild), titulo, folhas, modo);
    if (papel.current && JSON.stringify(novo) !== JSON.stringify(papel.current)) { papel.current = novo; atualizar(id, novo); }
  }, [id, cor, G, titulo, folhas, modo]);
  return (
    <span className="p3-cena" data-palco={id} aria-hidden>
      <canvas ref={canvas} />
      <span ref={molde} hidden><Simbolo G={G} size={240} strokeWidth={1.7} /></span>
      <PastaIcone cor={cor} Glifo={G} className="p3-reserva" />
    </span>
  );
}
