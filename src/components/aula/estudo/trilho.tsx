"use client";

import { useEffect, useRef, useState } from "react";
import { BookOpenText, Check, ChevronLeft, ChevronRight, LibraryBig, LockKeyhole, Target } from "lucide-react";

export interface PaginaDoTrilho { chave: string; tipo: "inicio" | "modulo" | "questoes" | "revisao"; numero: number | null; nome: string; titulo: string; feita: boolean; livre: boolean; progresso: number; info: string }
const ICONE = { inicio: BookOpenText, modulo: BookOpenText, questoes: Target, revisao: LibraryBig } as const;

/** A aula em estações: número, nome, estado e progresso de cada módulo. Rola com encaixe; a estação atual fica sempre à vista. */
export function Trilho({ paginas, atual, concluidos, total, aoAbrir }: { paginas: PaginaDoTrilho[]; atual: number; concluidos: number; total: number; aoAbrir: (i: number) => void }) {
  const nav = useRef<HTMLElement>(null), primeira = useRef(true), [ponta, setPonta] = useState({ a: true, z: false });
  useEffect(() => { const n = nav.current, e = n?.children[atual] as HTMLElement | undefined; if (!n || !e) return; n.scrollTo({ left: Math.max(0, e.offsetLeft - (n.clientWidth - e.offsetWidth) / 2), behavior: primeira.current || matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); primeira.current = false; }, [atual]);
  useEffect(() => { const n = nav.current; if (!n) return; const ver = () => setPonta({ a: n.scrollLeft < 8, z: n.scrollLeft > n.scrollWidth - n.clientWidth - 8 }); ver(); n.addEventListener("scroll", ver, { passive: true }); const o = new ResizeObserver(ver); o.observe(n); return () => { n.removeEventListener("scroll", ver); o.disconnect(); }; }, []);
  const rolar = (d: number) => nav.current?.scrollBy({ left: d * nav.current.clientWidth * 0.7, behavior: "smooth" });
  return (
    <section className="es-tri" aria-label="Módulos da aula" data-testid="aula-modulos" data-mini={atual === 0 ? "" : undefined}>
      <div className="es-tri-t"><h2>Módulos</h2><p>{concluidos} de {total} concluídos</p><div aria-hidden={ponta.a && ponta.z}><button type="button" className="ed-redondo" aria-label="Ver módulos anteriores" disabled={ponta.a} onClick={() => rolar(-1)}><ChevronLeft size={18} aria-hidden /></button><button type="button" className="ed-redondo" aria-label="Ver próximos módulos" disabled={ponta.z} onClick={() => rolar(1)}><ChevronRight size={18} aria-hidden /></button></div></div>
      <nav ref={nav} className="es-tri-n" aria-label="Páginas da aula" data-a={ponta.a ? "" : undefined} data-z={ponta.z ? "" : undefined}>
        {paginas.map((p, i) => {
          const I = ICONE[p.tipo], estado = i === atual ? "Atual" : p.feita ? "Concluído" : !p.livre ? "Bloqueado" : p.tipo === "inicio" ? "Abertura" : "Liberado";
          return (
            <button key={p.chave} type="button" className="es-est" data-tipo={p.tipo} data-estado={i === atual ? "atual" : p.feita ? "feita" : !p.livre ? "presa" : "livre"} aria-current={i === atual ? "page" : undefined} aria-disabled={!p.livre || undefined} data-concluida={p.feita ? "1" : undefined} data-trancada={!p.livre ? "1" : undefined} onClick={() => aoAbrir(i)}>
              <span className="es-est-c">{p.numero ? <><span className="es-num" aria-hidden>{p.numero}</span><span className="ap-so">{p.nome}: </span></> : <I size={24} strokeWidth={1.7} aria-hidden />}<span className="es-sel" aria-hidden>{p.feita ? <Check size={15} strokeWidth={3} /> : !p.livre ? <LockKeyhole size={15} /> : null}</span></span>
              <b>{p.titulo}</b>
              <small>{estado}{p.info && <> <span>{p.info}</span></>}</small>
              {p.numero && <span className="es-est-p" aria-hidden><i style={{ transform: `scaleX(${p.progresso})` }} /></span>}
            </button>
          );
        })}
      </nav>
      <div className="es-pos" aria-hidden>{paginas.map((p, i) => <i key={p.chave} data-aqui={i === atual ? "" : undefined} data-ok={p.feita ? "" : undefined} />)}</div>
    </section>
  );
}
