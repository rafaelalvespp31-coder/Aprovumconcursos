"use client";

import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { MoveHorizontal } from "lucide-react";
import { MioloBotao } from "@/components/login/pecas";
import { isStudied } from "@/app/(app)/trilhas/folder-board";
import { COR, plural, tempo, type EstudoFolder, type EstudoTrail } from "./base";
import { useContagem } from "./movimento";
import { Fichario } from "./laminas/fichario";
import { indiceDaProxima, partesDe, type Parte } from "./laminas/partes";

export interface Leituras {
  total: number;
  concluidas: number;
  segundos?: number;
  aulasPct30?: number | null;
  tempoVariacao?: number | null;
}
interface Props {
  titulo: React.ReactNode;
  id: string;
  trails: EstudoTrail[];
  folders: EstudoFolder[];
  /** aula em andamento: abre direto em `continueHref` */
  atual?: string | null;
  continueHref?: string | null;
  leituras: Leituras;
  /** dentro de uma pasta, a luz é da cor dela; na página, é o vermelho da marca */
  cor?: string;
  dentro?: boolean;
  /** letras da palavra mais longa do título: ela nunca quebra no meio */
  maior?: number;
  vt?: boolean;
}

function Numero({ n }: { n: number }) { return <>{useContagem(n).toLocaleString("pt-BR")}</>; }
function Var({ pct, de }: { pct?: number | null; de: string }) {
  if (!pct) return null;
  return <em>{pct > 0 ? "+" : "−"}{Math.abs(pct)}% <span>{de}</span></em>;
}

/** O palco: título, o fichário de lâminas e a aula escolhida, com o botão que leva direto a ela. */
export function Palco({ titulo, id, trails, folders, atual, continueHref, leituras: l, cor, dentro, maior, vt }: Props) {
  const { partes, proporcional } = useMemo(() => partesDe(trails), [trails]);
  const inicial = useMemo(() => indiceDaProxima(partes, atual), [partes, atual]);
  const [i, setI] = useState(inicial);
  const [mexeu, setMexeu] = useState(false);
  const escolher = useCallback((k: number) => { setI(k); setMexeu(true); }, []);
  const p = partes[Math.min(i, partes.length - 1)];
  const nome = useMemo(() => new Map(folders.map((f) => [f.id, f.name])), [folders]);
  const corDe = useCallback(() => cor ?? "#f00a04", [cor]);
  const estado = (x: Parte) => (isStudied(x.trail) ? "Aula concluída" : x.feita ? "Parte já estudada" : x.i === 0 || partes[partes.indexOf(x) - 1]?.feita ? "A seguir" : "Por estudar");
  const parte = (x: Parte) => (x.trail.progress.total === 0 ? "ainda sem partes" : proporcional ? `${x.trail.progress.done} de ${x.trail.progress.total} partes estudadas` : `parte ${x.i + 1} de ${x.trail.progress.total}`);
  const pasta = (x: Parte) => (dentro ? x.trail.bancaLabel : (nome.get(x.trail.folderId ?? "") ?? "Sem pasta"));
  const letras = maior ?? 6;
  const feitas = trails.reduce((s, t) => s + t.progress.done, 0), soma = trails.reduce((s, t) => s + t.progress.total, 0);
  const direto = p && p.trail.id === atual && continueHref;
  const acao = !p ? "" : isStudied(p.trail) ? "Rever a aula" : p.trail.progress.done > 0 || direto ? "Continuar" : "Começar";

  return (
    <section className={`lm-palco${dentro ? " lm-dentro" : ""}${p ? "" : " lm-palco-vazio"}`} aria-labelledby={id} style={{ "--c": cor ?? "#e10600", "--letras": letras, viewTransitionName: vt ? "lm-pasta-vt" : undefined } as React.CSSProperties}>
      <div className="lm-palco-topo">
        {titulo}
        {soma > 0 && <p className="lm-soma"><b>{feitas}</b> de {plural(soma, "parte estudada", "partes estudadas")}</p>}
      </div>
      {p && (
        <Fichario key={partes.length} partes={partes} inicial={inicial} cor={corDe} onEscolher={escolher} proporcional={proporcional} rotulo="Folhear as aulas" texto={(x) => `${x.trail.title}, ${parte(x)}, ${estado(x).toLowerCase()}`} />
      )}
      {p && (
        <div className="lm-leitura">
          <p className="lm-estado" data-ok={p.feita ? "" : undefined}><i aria-hidden />{estado(p)}{!mexeu && partes.length > 1 && <span className="lm-dica" aria-hidden><MoveHorizontal size={16} /> arraste para folhear</span>}</p>
          <h2 key={p.trail.id} className="lm-aula-nome">{p.trail.title}</h2>
          <p className="lm-aula-meta">{pasta(p)} · {parte(p)}</p>
          <Link
            href={direto ? continueHref! : `/trilhas/${p.trail.id}`} className="lm-botao" aria-label={`${acao}: ${p.trail.title}`} data-testid="palco-continuar"
            onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }}
          ><MioloBotao>{acao}</MioloBotao></Link>
        </div>
      )}
      {(p || !dentro) && (
        <dl className="lm-numeros">
          <div data-testid="kpi-total"><dt>{l.total === 1 ? "aula" : "aulas"}</dt><dd><Numero n={l.total} /></dd><Var pct={l.aulasPct30} de="em 30 dias" /></div>
          <div data-testid="kpi-concluidas"><dt>{l.concluidas === 1 ? "concluída" : "concluídas"}</dt><dd><Numero n={l.concluidas} /></dd></div>
          {l.segundos !== undefined && <div data-testid="kpi-tempo"><dt>de estudo</dt><dd>{tempo(l.segundos)}</dd><Var pct={l.tempoVariacao} de="na semana" /></div>}
        </dl>
      )}
    </section>
  );
}
export const corDaPasta = (f: EstudoFolder | null) => COR(f?.color === "preto" ? "cinza" : (f?.color ?? "cinza")).main;
