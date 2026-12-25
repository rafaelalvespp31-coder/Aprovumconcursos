"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Check, ChevronRight, FolderInput, ListChecks, SlidersHorizontal } from "lucide-react";
import { isStudied, TrailRow } from "@/app/(app)/trilhas/folder-board";
import { moveTrailAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import { dataCurta, plural, type EstudoFolder, type EstudoTrail } from "./base";
import { Regua } from "./laminas/pasta";
import { corDaPasta, Palco } from "./palco";

interface Props {
  /** null = área "Sem pasta". */
  pasta: EstudoFolder | null;
  aulas: EstudoTrail[];
  folders: EstudoFolder[];
  pending: boolean;
  modoInicial?: Modo;
  act: (fn: () => Promise<FolderResult>, after?: () => void) => void;
  onVoltar: () => void;
  /** Está em transição a partir do card. */
  vt?: boolean;
}
type Modo = "ver" | "organizar" | "selecionar";

/** Visão interna da pasta: resumo, lista de aulas e os modos de organização (mesmas ações de sempre). */
export function PastaAberta({ pasta, aulas, folders, pending, modoInicial = "ver", act, onVoltar, vt }: Props) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [destino, setDestino] = useState("");
  const proxima = aulas.find((t) => !isStudied(t));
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
    <section className="lm-aberta" style={{ "--c": corDaPasta(pasta) } as React.CSSProperties} aria-label={pasta ? `Pasta ${pasta.name}` : "Aulas sem pasta"} data-testid="pasta-aberta">
      <button type="button" className="lm-voltar" onClick={onVoltar}><ArrowLeft size={20} strokeWidth={2.4} aria-hidden /> Todas as pastas</button>
      <Palco id="lm-pasta-titulo" dentro maior={Math.max(...(pasta?.name ?? "Sem pasta").split(/\s+/).map((x) => x.length))} vt={vt} titulo={<h1 id="lm-pasta-titulo"><b>{pasta ? pasta.name : "Sem pasta"}</b></h1>} trails={aulas} folders={folders} atual={proxima?.id ?? null} cor={corDaPasta(pasta)} leituras={{ total: aulas.length, concluidas: aulas.filter(isStudied).length }} />

      {aulas.length > 0 && (
        <div className="lm-modos" role="group" aria-label="Opções de organização">
          <button type="button" className="lm-pilula" aria-pressed={modo === "organizar"} onClick={() => trocar("organizar")}><SlidersHorizontal size={16} aria-hidden /> Organizar</button>
          <button type="button" className="lm-pilula" aria-pressed={modo === "selecionar"} onClick={() => trocar("selecionar")}><ListChecks size={16} aria-hidden /> Selecionar várias</button>
        </div>
      )}

      {aulas.length === 0 ? (
        <p className="lm-aviso">
          {pasta ? "Nenhuma aula aqui ainda. Abra “Sem pasta” e mova as aulas para cá, ou use “Mover para…” em qualquer aula." : "Tudo organizado: nenhuma aula fora de uma pasta."}
        </p>
      ) : modo === "organizar" ? (
        <ol className="lm-organizar" data-testid="lista-aulas">
          {aulas.map((t, i) => (
            <TrailRow key={t.id} trail={t} folders={folders} pending={pending} act={act} order={pasta ? { i, total: aulas.length } : undefined} />
          ))}
        </ol>
      ) : (
        <ol className="lm-aulas" data-testid="lista-aulas">
          {aulas.map((t, i) => {
            const feito = isStudied(t);
            const conteudo = (
              <>
                <span className="lm-linha-txt">
                  <b>{t.title}</b>
                  <small>{t.bancaLabel} · {t.lastStudiedAt ? `estudada em ${dataCurta(t.lastStudiedAt)}` : "ainda não estudada"}{!feito && t.status.tone !== "verde" ? ` · ${t.status.label}` : ""}</small>
                  <Regua feitas={t.progress.done} total={t.progress.total} />
                </span>
                <span className="lm-linha-n">{feito ? <><Check size={18} strokeWidth={3} aria-hidden /> Concluída</> : t.progress.total ? <><b>{t.progress.done}</b> de {t.progress.total}</> : "Nova"}</span>
              </>
            );
            return (
              <li key={t.id} style={{ "--i": Math.min(i, 10) } as React.CSSProperties} data-seguir={t.id === proxima?.id ? "" : undefined} data-estudado={feito ? "sim" : undefined}>
                {modo === "selecionar" ? (
                  <label className="lm-linha">
                    <input type="checkbox" checked={marcadas.has(t.id)} onChange={() => marcar(t.id)} />
                    <span className="lm-caixa" aria-hidden><Check size={14} strokeWidth={3.5} /></span>
                    {conteudo}
                  </label>
                ) : (
                  <Link href={`/trilhas/${t.id}`} className="lm-linha">
                    {conteudo}
                    <ChevronRight size={18} className="lm-linha-seta" aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {modo === "selecionar" && aulas.length > 0 && (
        <div className="lm-lote" data-testid="mover-lote">
          <span>{plural(marcadas.size, "selecionada", "selecionadas")}</span>
          <button type="button" className="lm-lote-todas" onClick={() => setMarcadas(marcadas.size === aulas.length ? new Set() : new Set(aulas.map((t) => t.id)))}>
            {marcadas.size === aulas.length ? "Limpar" : "Todas"}
          </button>
          <select value={destino} onChange={(e) => setDestino(e.target.value)} aria-label="Mover para">
            <option value="">Mover para…</option>
            {destinos.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            {pasta && <option value="__fora">Tirar da pasta</option>}
          </select>
          <button type="button" className="lm-pilula lm-claro" disabled={pending || !marcadas.size || !destino} onClick={moverMarcadas}>
            <FolderInput size={16} aria-hidden /> {pending ? "Movendo…" : "Mover"}
          </button>
        </div>
      )}
    </section>
  );
}
