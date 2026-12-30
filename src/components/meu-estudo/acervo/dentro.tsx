"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, EllipsisVertical, FolderInput, Lock } from "lucide-react";
import { isStudied, TrailRow } from "@/app/(app)/trilhas/folder-board";
import { moveTrailAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import type { AulaDoAssunto } from "@/domain/studies/meu-estudo";
import { dataCurta, plural, type EstudoFolder, type EstudoTrail } from "../base";
import { porcento, somar, type NaGaveta } from "../arquivo/dados";

export type Modo = "ver" | "organizar" | "selecionar";
const h = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}min` : ""}` : `${min} min`);
const Barra = ({ p, rotulo }: { p: number; rotulo: string }) => <span className="ac-barra" role="progressbar" aria-label={rotulo} aria-valuenow={p} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${p}%` }} /></span>;
/** Aula que vale abrir agora: a primeira liberada e não concluída. */
export const proximaAula = (as: readonly AulaDoAssunto[]) => as.find((a) => !a.feita && !a.trancada) ?? as.find((a) => !a.feita) ?? null;

/** Dentro da pasta: matéria → assuntos → aulas, numa folha de vidro que sai dela. */
export function Dentro({ m, assunto, aulas, folders, pending, act, modo, setModo, menu, onVoltar, onAssunto, atual, continueHref, base }: {
  m: NaGaveta; assunto: EstudoTrail | null; aulas: Record<string, AulaDoAssunto[]>; folders: EstudoFolder[]; pending: boolean; act: (fn: () => Promise<FolderResult>, after?: () => void) => void; modo: Modo; setModo: (m: Modo) => void;
  /** ações da pasta (renomear, cor, excluir); null na área Sem pasta */ menu: { renomear: () => void; aparencia: () => void; excluir: () => void } | null; onVoltar: () => void; onAssunto: (id: string) => void; atual: string | null; continueHref: string | null; base: string;
}) {
  const { feitas, partes } = somar(m.aulas), pct = porcento(feitas, partes), titulo = useRef<HTMLHeadingElement>(null), [mais, setMais] = useState(false), [marcadas, setMarcadas] = useState<Set<string>>(new Set()), [destino, setDestino] = useState("");
  const nivel = assunto?.id ?? m.id; useEffect(() => { titulo.current?.focus({ preventScroll: true }); }, [nivel]);
  useEffect(() => { if (!mais) return; const f = (e: Event) => { if (!(e.target as HTMLElement).closest?.("[data-ac-menu]")) setMais(false); }; document.addEventListener("pointerdown", f); return () => document.removeEventListener("pointerdown", f); }, [mais]);
  const trocar = (x: Modo) => { setMais(false); setMarcadas(new Set()); setModo(modo === x ? "ver" : x); };
  const mover = () => { const ids = [...marcadas], alvo = destino === "__fora" ? null : destino; act(async () => { for (const id of ids) { const r = await moveTrailAction(id, alvo); if (!r.ok) return r; } return { ok: true }; }, () => { setMarcadas(new Set()); setDestino(""); setModo("ver"); }); };
  const segue = m.proxima, lista = assunto ? aulas[assunto.id] ?? [] : [], prox = assunto ? proximaAula(lista) : null, min = lista.reduce((s, a) => s + a.minutos, 0);

  if (assunto) {
    const p = porcento(assunto.progress.done, assunto.progress.total);
    return (
      <section className="ac-vidro ac-dentro" key={assunto.id} data-testid="assunto-aberto" aria-label={assunto.title}>
        <button type="button" className="ac-volta" onClick={onVoltar}><ArrowLeft aria-hidden />{m.nome}</button>
        <h2 ref={titulo} tabIndex={-1}>{assunto.title}</h2>
        <p className="ac-resumo">{plural(lista.length, "aula", "aulas")}{min > 0 && `, ${h(min)}`}, {assunto.bancaLabel}</p>
        {lista.length > 0 && <div className="ac-andou"><Barra p={p} rotulo="Assunto concluído" /><b>{p}%</b></div>}
        {lista.length === 0 ? <div className="ac-nada"><p>As aulas deste assunto ainda estão sendo preparadas.</p><Link className="ac-ir" href={`${base}/trilhas/${assunto.id}`}>Acompanhar</Link></div> : (
          <ol className="ac-aulas" data-testid="lista-aulas">{lista.map((a) => {
            const vez = a.id === prox?.id, corpo = <><i className="ac-num" aria-hidden="true">{a.feita ? <Check strokeWidth={3.6} /> : a.trancada ? <Lock /> : a.n}</i><span><b>{a.titulo}</b><small>Aula {a.n}{a.minutos > 0 && `, ${a.minutos} min`}{a.feita ? ", concluída" : a.trancada ? ", libera depois da anterior" : a.pct > 0 ? `, ${a.pct}% feita` : ""}</small>{a.pct > 0 && !a.feita && <Barra p={a.pct} rotulo={`Aula ${a.n} concluída`} />}</span><em>{a.trancada ? "" : a.feita ? "Rever" : a.pct > 0 ? "Continuar" : "Começar"}</em></>;
            return <li key={a.id} data-feita={a.feita ? "" : undefined} data-vez={vez ? "" : undefined} data-trancada={a.trancada ? "" : undefined}>{a.trancada ? <div>{corpo}</div> : <Link href={`${base}/aula/${a.id}`}>{corpo}</Link>}</li>;
          })}</ol>)}
      </section>
    );
  }
  const alvo = segue ? (segue.id === atual && continueHref ? continueHref : (() => { const a = proximaAula(aulas[segue.id] ?? []); return a && !a.trancada ? `${base}/aula/${a.id}` : `${base}/trilhas/${segue.id}`; })()) : null;
  return (
    <section className="ac-vidro ac-dentro" key={m.id} data-testid="pasta-aberta" aria-label={m.pasta ? `Pasta ${m.nome}` : "Assuntos sem pasta"}>
      <button type="button" className="ac-volta" onClick={onVoltar}><ArrowLeft aria-hidden />Todas as pastas</button>
      {(menu || m.aulas.length > 0) && <div className="ac-menu" data-ac-menu><button type="button" aria-label={`Ações da pasta ${m.nome}`} aria-haspopup="menu" aria-expanded={mais} onClick={() => setMais(!mais)}><EllipsisVertical aria-hidden /></button>{mais && <div role="menu">{m.aulas.length > 0 && <><button role="menuitem" type="button" onClick={() => trocar("organizar")}>Organizar assuntos</button><button role="menuitem" type="button" onClick={() => trocar("selecionar")}>Selecionar vários</button></>}{menu && <><button role="menuitem" type="button" onClick={() => { setMais(false); menu.renomear(); }}>Renomear pasta</button><button role="menuitem" type="button" onClick={() => { setMais(false); menu.aparencia(); }}>Alterar cor e ícone</button><button role="menuitem" type="button" data-perigo="" onClick={() => { setMais(false); menu.excluir(); }}>Excluir pasta</button></>}</div>}</div>}
      <h2 ref={titulo} tabIndex={-1}>{m.nome}</h2>
      <p className="ac-resumo">{plural(m.aulas.length, "assunto", "assuntos")}, {feitas} de {plural(partes, "aula concluída", "aulas concluídas")}</p>
      {partes > 0 && <div className="ac-andou"><Barra p={pct} rotulo="Matéria concluída" /><b>{pct}%</b></div>}
      {modo === "ver" && segue && alvo && <Link href={alvo} className="ac-ir ac-segue" data-testid="pasta-continuar"><b>{segue.progress.done > 0 ? "Continuar" : "Começar"}</b><span>{segue.title}</span></Link>}
      {m.aulas.length === 0 ? <div className="ac-nada"><p>{m.pasta ? "Esta pasta ainda não tem assuntos. Comece um estudo ou mova um que já existe para cá." : "Tudo organizado: nenhum assunto fora de uma pasta."}</p><Link className="ac-ir" href={`${base}/nova-trilha`}>Novo estudo</Link></div>
        : modo === "organizar" ? <><div className="ac-modo"><p>Mude a ordem, mova, renomeie ou exclua.</p><button type="button" onClick={() => setModo("ver")}>Pronto</button></div><ol className="ac-organizar" data-testid="lista-aulas">{m.aulas.map((t, i) => <TrailRow key={t.id} trail={t} folders={folders} pending={pending} act={act} order={m.pasta ? { i, total: m.aulas.length } : undefined} />)}</ol></>
        : <ol className="ac-assuntos" data-testid="lista-assuntos">{m.aulas.map((t) => {
          const f = isStudied(t), p = porcento(t.progress.done, t.progress.total), corpo = <><span><b>{t.title}</b><small>{t.progress.total ? `${t.progress.done} de ${plural(t.progress.total, "aula", "aulas")}` : t.status.label}, {t.bancaLabel}{t.lastStudiedAt ? `, ${dataCurta(t.lastStudiedAt)}` : ""}</small><Barra p={p} rotulo={`${t.title} concluído`} /></span><em>{f ? <Check strokeWidth={3.4} aria-label="Concluído" /> : `${p}%`}</em></>;
          return <li key={t.id} data-feita={f ? "" : undefined} data-vez={t.id === segue?.id ? "" : undefined}>{modo === "selecionar" ? <label><input type="checkbox" checked={marcadas.has(t.id)} onChange={() => setMarcadas((s) => { const n = new Set(s); if (!n.delete(t.id)) n.add(t.id); return n; })} /><i aria-hidden="true"><Check strokeWidth={3.8} /></i>{corpo}</label> : <button type="button" onClick={() => onAssunto(t.id)}>{corpo}<ChevronRight aria-hidden /></button>}</li>;
        })}</ol>}
      {modo === "selecionar" && <div className="ac-lote" data-testid="mover-lote"><span>{plural(marcadas.size, "selecionado", "selecionados")}</span><select value={destino} onChange={(e) => setDestino(e.target.value)} aria-label="Mover para"><option value="">Mover para…</option>{folders.filter((f) => f.id !== m.pasta?.id).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}{m.pasta && <option value="__fora">Tirar da pasta</option>}</select><button type="button" className="ac-ir" disabled={pending || !marcadas.size || !destino} onClick={mover}><FolderInput aria-hidden />{pending ? "Movendo" : "Mover"}</button><button type="button" className="ac-cancela" onClick={() => trocar("selecionar")}>Cancelar</button></div>}
    </section>
  );
}
