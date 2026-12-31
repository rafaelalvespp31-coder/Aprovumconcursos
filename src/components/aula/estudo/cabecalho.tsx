"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronUp, NotebookPen, X } from "lucide-react";
import { formatHMS } from "@/domain/study-clock";
import { useStudyClock } from "@/components/pastel/use-study-clock";
import { Ajustes } from "./ajustes";

export interface ParteDaAula { id: string; titulo: string; familia: string; categoria: string }

/** Tempo de estudo líquido do dia. Existe um só por aula: cada relógio soma os próprios segundos. */
function Relogio() {
  const r = useStudyClock(), h = formatHMS(r.seconds);
  return <span className="es-rel" role="timer" aria-live="off" aria-label={`Estudo líquido hoje: ${h}${r.paused ? ", pausado por inatividade" : ""}`} data-testid="estudo-relogio" data-pausado={r.paused || undefined}><i aria-hidden /><b>{h}</b><span>{r.paused ? "em pausa" : "estudando"}</span></span>;
}

/**
 * Cabeçalho da aula em três estados: aberto ao entrar; ao rolar, vira uma faixa fina sob as ferramentas; e, ao passar de uma parte
 * para outra, a faixa mostra onde o aluno está. Tocar nela abre o índice do módulo.
 */
export function Cabecalho({ trilha, trilhaHref, materia, aula, posicao, anotacoes, aoAnotacoes, progresso, pagina, partes, atual, aoIr }: {
  trilha: string; trilhaHref: string; materia: string | null; aula: string; posicao: { index: number; total: number } | null; anotacoes: number; aoAnotacoes: () => void; progresso: number;
  /** nome da página aberta ("Módulo 2 · Repouso noturno") */ pagina: string; partes: ParteDaAula[]; atual: number; aoIr: (id: string) => void;
}) {
  const topo = useRef<HTMLElement>(null), indice = useRef<HTMLDialogElement>(null), [compacto, setCompacto] = useState(false), parte = partes[atual];
  useEffect(() => { const e = topo.current; if (!e) return; const o = new IntersectionObserver(([x]) => setCompacto(!x!.isIntersecting && x!.boundingClientRect.top < 0), { rootMargin: "-64px 0px 0px" }); o.observe(e); return () => o.disconnect(); }, []);
  const ir = (id: string) => { indice.current?.close(); aoIr(id); };
  return (
    <>
      <header ref={topo} className="es-cab">
        <div className="es-cab-l">
          <Link href={trilhaHref} className="es-volta"><ChevronLeft size={20} aria-hidden /><span><small>{materia ?? "Estudo"}</small>{trilha}</span></Link>
          <div className="es-cab-a">
            <Ajustes />
            <button type="button" className="ed-redondo" onClick={aoAnotacoes} aria-label={`Minhas anotações${anotacoes ? ` (${anotacoes})` : ""}`}><NotebookPen size={20} aria-hidden />{anotacoes > 0 && <em aria-hidden>{anotacoes}</em>}</button>
          </div>
        </div>
        <div className="es-sess">
          {posicao && <span>Aula {String(posicao.index + 1).padStart(2, "0")} de {posicao.total}</span>}
          <Relogio />
          <span className="es-pct"><b>{progresso}%</b> da aula</span>
        </div>
        <span className="es-linha" role="progressbar" aria-label="Progresso da aula" aria-valuenow={progresso} aria-valuemin={0} aria-valuemax={100}><i style={{ transform: `scaleX(${progresso / 100})` }} /></span>
      </header>

      <div className="es-faixa" data-on={compacto ? "" : undefined} inert={!compacto} data-testid="faixa-aula">
        <button type="button" onClick={() => partes.length ? indice.current?.showModal() : window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" })} aria-label={partes.length ? `Você está em ${parte?.titulo}. Abrir o índice do módulo` : `${pagina}. Voltar ao topo`}>
          <span className="es-fx-t"><small>{partes.length ? pagina : aula}</small><b key={parte?.id ?? pagina}>{parte?.titulo ?? pagina}</b></span>
          {partes.length > 1 && <span className="es-fx-n">{atual + 1}/{partes.length}</span>}<ChevronUp size={18} aria-hidden />
        </button>
        <span className="es-fx-p" aria-hidden>{(partes.length ? partes : [null]).map((_, i) => <i key={i} data-ok={partes.length ? (i <= atual ? "" : undefined) : ""} />)}</span>
      </div>

      <dialog ref={indice} className="es-folha-b" aria-label="Índice do módulo" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="es-fb-in">
          <header><h2>{pagina}</h2><button type="button" className="ed-redondo" aria-label="Fechar índice" onClick={() => indice.current?.close()}><X size={19} aria-hidden /></button></header>
          <Indice partes={partes} atual={atual} aoIr={ir} />
        </div>
      </dialog>
    </>
  );
}

/** As partes do módulo aberto, com a categoria de cada uma. Na folha do celular e na lateral do computador. */
export function Indice({ partes, atual, aoIr }: { partes: ParteDaAula[]; atual: number; aoIr: (id: string) => void }) {
  return <ol className="es-ind">{partes.map((p, i) => <li key={p.id} data-fam={p.familia}><button type="button" aria-current={i === atual ? "location" : undefined} data-lida={i < atual ? "" : undefined} onClick={() => aoIr(p.id)}><i aria-hidden /><span><b>{p.titulo}</b><small>{p.categoria}</small></span></button></li>)}</ol>;
}
