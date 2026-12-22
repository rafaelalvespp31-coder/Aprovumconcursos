"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, FileText, FolderInput, ListChecks, Play, SlidersHorizontal } from "lucide-react";
import { isStudied, TrailRow } from "@/app/(app)/trilhas/folder-board";
import { moveTrailAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import { COR, dataCurta, glifoDa, plural, Simbolo, type EstudoFolder, type EstudoTrail } from "./base";
import { CenaPasta } from "./pasta-3d/cena-pasta";
import "./dossie.css";
import "./pasta-3d/pasta-3d.css";

interface Props {
  /** null = área "Sem pasta". */
  pasta: EstudoFolder | null;
  aulas: EstudoTrail[];
  folders: EstudoFolder[];
  pending: boolean;
  modoInicial?: Modo;
  act: (fn: () => Promise<FolderResult>, after?: () => void) => void;
  onVoltar: () => void;
}
/** Anel de andamento da aula: enche conforme as partes estudadas; concluída = visto. */
function Anel({ trail }: { trail: EstudoTrail }) {
  const { done, total } = trail.progress;
  const feito = isStudied(trail);
  return (
    <span className={`fa-anel${feito ? " ok" : ""}`} role="img" aria-label={feito ? "Concluída" : total ? `${done} de ${total} partes concluídas` : "Ainda não iniciada"}>
      <svg viewBox="0 0 44 44" aria-hidden><circle cx="22" cy="22" r="19" pathLength={1} /><circle className="v" cx="22" cy="22" r="19" pathLength={1} style={{ "--p": total ? done / total : 0 } as React.CSSProperties} /></svg>
      {feito ? <Check size={18} strokeWidth={3} aria-hidden /> : <b aria-hidden>{total ? `${Math.round((done / total) * 100)}` : "–"}</b>}
    </span>
  );
}

type Modo = "ver" | "organizar" | "selecionar";

/** Visão interna da pasta: resumo, lista de aulas e os modos de organização (mesmas ações de sempre). */
export function PastaAberta({ pasta, aulas, folders, pending, modoInicial = "ver", act, onVoltar }: Props) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [destino, setDestino] = useState("");
  const cor = pasta?.color ?? "cinza";
  const c = COR(cor);
  const G = pasta ? glifoDa(pasta.name, pasta.icon) : FileText;
  const feitas = aulas.reduce((s, t) => s + t.progress.done, 0);
  const total = aulas.reduce((s, t) => s + t.progress.total, 0);
  const pct = total ? Math.round((feitas / total) * 100) : 0;
  const proxima = aulas.find((t) => !isStudied(t));
  const ultimo = aulas.reduce<string | null>((m, t) => (t.lastStudiedAt && (!m || t.lastStudiedAt > m) ? t.lastStudiedAt : m), null);
  const destinos = folders.filter((f) => f.id !== pasta?.id);
  const marcar = (id: string) =>
    setMarcadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const moverMarcadas = () => {
    const ids = [...marcadas];
    const alvo = destino === "__fora" ? null : destino;
    act(
      async () => {
        for (const id of ids) {
          const r = await moveTrailAction(id, alvo);
          if (!r.ok) return r;
        }
        return { ok: true };
      },
      () => {
        setMarcadas(new Set());
        setDestino("");
        setModo("ver");
      },
    );
  };
  const trocar = (m: Modo) => {
    setModo(modo === m ? "ver" : m);
    setMarcadas(new Set());
  };

  return (
    <section className="me-aberta" style={{ "--c": c.main, "--cd": c.dark, "--tint": c.tint } as React.CSSProperties} aria-label={pasta ? `Pasta ${pasta.name}` : "Aulas sem pasta"} data-testid="pasta-aberta">
      <button type="button" className="me-voltar" onClick={onVoltar}><ArrowLeft size={18} aria-hidden /> Todas as pastas</button>
      <header className="fa-topo" data-3d={pasta ? "espera" : "nao"} style={{ "--cl": c.light, "--p": pct / 100, viewTransitionName: pasta ? undefined : "me-pasta-vt" } as React.CSSProperties}>
        {pasta && <CenaPasta key={`${pasta.color}${pasta.icon}`} id={`topo-${pasta.id}`} cor={cor} G={G} titulo={proxima?.title ?? null} folhas={Math.min(3, Math.max(1, aulas.length))} modo="topo" />}
        <div className="fd-cab">
          <span className="fd-selo" aria-hidden><Simbolo G={G} size={22} strokeWidth={2} /></span>
          <div className="fd-nome">
            <h2>{pasta ? pasta.name : "Sem pasta"}</h2>
            <p>{plural(aulas.length, "aula", "aulas")}{ultimo && ` · último estudo em ${dataCurta(ultimo)}`}</p>
          </div>
        </div>
        <div className="fd-pe">
          <span className="fd-barra" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`${pct}% concluído`}><i style={{ "--p": pct / 100 } as React.CSSProperties} /></span>
          <b className="fd-pct" aria-hidden>{pct}%</b>
        </div>
        {proxima && <Link href={`/trilhas/${proxima.id}`} className="fa-continuar"><Play size={15} fill="currentColor" aria-hidden /> <span>{proxima.progress.done > 0 ? "Continuar" : "Começar"}: <b>{proxima.title}</b></span></Link>}
      </header>

      {aulas.length > 0 && (
        <div className="me-aberta-modos" role="group" aria-label="Opções de organização">
          <button type="button" className="me-modo" aria-pressed={modo === "organizar"} onClick={() => trocar("organizar")}><SlidersHorizontal size={16} aria-hidden /> Organizar</button>
          <button type="button" className="me-modo" aria-pressed={modo === "selecionar"} onClick={() => trocar("selecionar")}><ListChecks size={16} aria-hidden /> Selecionar várias</button>
        </div>
      )}

      {aulas.length === 0 ? (
        <p className="me-aviso me-aberta-vazia">
          {pasta ? "Nenhuma aula aqui ainda. Abra “Sem pasta” e mova as aulas para cá, ou use “Mover para…” em qualquer aula." : "Tudo organizado: nenhuma aula fora de uma pasta."}
        </p>
      ) : modo === "organizar" ? (
        <ol className="me-lista" data-testid="lista-aulas">
          {aulas.map((t, i) => (
            <TrailRow key={t.id} trail={t} folders={folders} pending={pending} act={act} order={pasta ? { i, total: aulas.length } : undefined} />
          ))}
        </ol>
      ) : (
        <ol className="me-aulas fa-lista" data-testid="lista-aulas">
          {aulas.map((t, i) => {
            const feito = isStudied(t);
            const conteudo = (
              <>
                <Anel trail={t} />
                <span className="me-aula-txt">
                  {t.id === proxima?.id && <em className="fa-seguir">A seguir</em>}
                  <b>{t.title}</b>
                  <small>
                    {t.bancaLabel} <i aria-hidden>•</i> {t.lastStudiedAt ? `último estudo em ${dataCurta(t.lastStudiedAt)}` : "ainda não estudada"}
                    {t.progress.total > 0 && <> <i aria-hidden>•</i> {t.progress.done}/{t.progress.total} aulas</>}
                  </small>
                </span>
                {(feito || t.status.tone !== "verde") && <span className={`me-status${feito ? " me-status-ok" : ""}`}>{feito ? "Concluída" : t.status.label}</span>}
              </>
            );
            return (
              <li key={t.id} style={{ "--i": Math.min(i, 10), viewTransitionName: !pasta && (proxima ? t.id === proxima.id : i === 0) ? "me-folha-vt" : undefined } as React.CSSProperties} data-seguir={t.id === proxima?.id ? "" : undefined} data-estudado={feito ? "sim" : undefined}>
                {modo === "selecionar" ? (
                  <label className="me-aula">
                    <input type="checkbox" checked={marcadas.has(t.id)} onChange={() => marcar(t.id)} />
                    <span className="me-caixa" aria-hidden><Check size={14} strokeWidth={3.5} /></span>
                    {conteudo}
                  </label>
                ) : (
                  <Link href={`/trilhas/${t.id}`} className="me-aula">
                    {conteudo}
                    <ChevronRight size={18} className="me-aula-seta" aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {modo === "selecionar" && aulas.length > 0 && (
        <div className="me-lote" data-testid="mover-lote">
          <span>{plural(marcadas.size, "selecionada", "selecionadas")}</span>
          <button type="button" className="me-lote-todas" onClick={() => setMarcadas(marcadas.size === aulas.length ? new Set() : new Set(aulas.map((t) => t.id)))}>
            {marcadas.size === aulas.length ? "Limpar" : "Todas"}
          </button>
          <select value={destino} onChange={(e) => setDestino(e.target.value)} aria-label="Mover para">
            <option value="">Mover para…</option>
            {destinos.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            {pasta && <option value="__fora">Tirar da pasta</option>}
          </select>
          <button type="button" className="me-nova me-nova-sm" disabled={pending || !marcadas.size || !destino} onClick={moverMarcadas}>
            <FolderInput size={16} aria-hidden /> {pending ? "Movendo…" : "Mover"}
          </button>
        </div>
      )}
    </section>
  );
}
