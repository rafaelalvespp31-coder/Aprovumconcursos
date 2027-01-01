"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, BellOff, FileText, Landmark, MessageCircle, X } from "lucide-react";
import { usePrioridades, type PrioridadesProps } from "@/components/mentor/use-prioridades";
import { porPonte, usePonte } from "./ponte";

/**
 * O card de novidades que sai da gota da esfera. O vidro é desenhado pelo menu (dock-gl); aqui fica o conteúdo: as mesmas prioridades e avisos
 * do Mentor, com as mesmas ações (abrir, dispensar, limpar).
 */
export function CartaoAvisos({ base, concurso, equipe, aoMentor, ...props }: PrioridadesProps & { base: string; concurso: { titulo: string; texto: string; ok: () => void } | null; equipe: { ok: () => void } | null; aoMentor: () => void }) {
  const { aberto } = usePonte(), ref = useRef<HTMLDivElement>(null), dentro = useRef<HTMLDivElement>(null), fechar = () => porPonte({ aberto: false });
  const { notice, limpos, confirma, dismiss, limparTudo, opened, actionable } = usePrioridades({ ...props, onNavigate: fechar }), avisos = limpos ? [] : (props.notices ?? []), total = actionable.length + avisos.length + (concurso ? 1 : 0) + (equipe ? 1 : 0);
  // a altura real do conteúdo dá o tamanho do vidro
  useLayoutEffect(() => { const el = dentro.current; if (!el) return; const por = () => porPonte({ h: Math.min(Math.round(innerHeight * 0.62), el.offsetHeight) }); por(); const ro = new ResizeObserver(por); ro.observe(el); return () => ro.disconnect(); }, []);
  useEffect(() => {
    if (!aberto) return; const antes = document.activeElement as HTMLElement | null, t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 80), tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    window.addEventListener("keydown", tecla); return () => { clearTimeout(t); window.removeEventListener("keydown", tecla); antes?.focus?.({ preventScroll: true }); };
  }, [aberto]);
  return createPortal(
    <div ref={ref} className="nv" role="dialog" aria-label="Novidades" tabIndex={-1} inert={!aberto} data-on={aberto ? "" : undefined} data-testid="cartao-avisos">
      <div ref={dentro} className="nv-in">
        <div className="nv-topo">
          <h2>{total ? `${total} ${total === 1 ? "novidade" : "novidades"}` : "Tudo em dia"}</h2>
          {(actionable.length > 0 || avisos.length > 0) && <button type="button" className="nv-limpar" data-confirma={confirma ? "" : undefined} onClick={() => void limparTudo()}><BellOff aria-hidden />{confirma ? "Toque de novo" : "Limpar"}</button>}
          <button type="button" className="nv-x" onClick={fechar} aria-label="Fechar novidades"><X aria-hidden /></button>
        </div>
        {total > 0 ? (
          <ul>
            {equipe && <li><button type="button" className="nv-linha" onClick={() => { equipe.ok(); fechar(); aoMentor(); }}><span className="nv-ic" aria-hidden><MessageCircle /></span><span className="nv-tx"><b>Fale com a nossa equipe</b><small>Mande sua dúvida pelo chat do Mentor.</small></span><ArrowRight className="nv-seta" aria-hidden /></button></li>}
            {avisos.map((n) => <li key={n.prepId}><Link href={`${base}${n.href}`} className="nv-linha" onClick={fechar}><span className="nv-ic" aria-hidden><FileText /></span><span className="nv-tx"><b>Raio-X publicado</b><small>{n.title}</small></span><ArrowRight className="nv-seta" aria-hidden /></Link></li>)}
            {concurso && <li><Link href={`${base}/concursos`} className="nv-linha" onClick={() => { concurso.ok(); fechar(); }}><span className="nv-ic" aria-hidden><Landmark /></span><span className="nv-tx"><b>{concurso.titulo}</b><small>{concurso.texto}</small></span><ArrowRight className="nv-seta" aria-hidden /></Link></li>}
            {actionable.map((r, i) => <li key={r.key} className="nv-item">
              <Link href={`${base}${r.href}`} className="nv-linha" onClick={() => opened(r)}><span className="nv-ic nv-num" aria-hidden>{i + 1}</span><span className="nv-tx"><b>{r.explanation}</b><small>{r.reason}</small></span></Link>
              {r.storedId && <button type="button" className="nv-disp" onClick={() => void dismiss(r)} aria-label={`Dispensar: ${r.explanation}`}><X aria-hidden /></button>}
            </li>)}
          </ul>
        ) : <p className="nv-vazio">Quando surgir algo importante, aparece aqui.</p>}
        {notice && <p role="status" className="nv-nota">{notice}</p>}
        <button type="button" className="nv-mentor" onClick={() => { fechar(); aoMentor(); }}>Abrir o Mentor<ArrowRight aria-hidden /></button>
      </div>
    </div>, document.body);
}
