"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, CircleHelp, Lightbulb, RotateCcw } from "lucide-react";
import { Markdown } from "./markdown";
import type { PracticeCase } from "@/domain/content/practice";
import { ComicStrip } from "./comic/strip";
import { SchemeDiagram } from "./comic/scheme";
import { EMPTY_PRACTICE, usePracticeProgress, type PracticeState } from "./aula/practice-progress";
import "./practice-card.css";

const ETAPAS = ["Situação", "Resolução", "Entendi"] as const;
/** A primeira frase da própria resposta serve de síntese; se ela for longa demais, não há síntese. */
export function sintese(md: string): string | null { const t = md.replace(/^\s*[-*]\s+/, "").split(/\n/)[0]!.trim(), m = /^[\s\S]{8,190}?[.!?](?=\s|$|\*\*(\s|$))(\*\*)?/.exec(t); const f = (m ? m[0] : t.length <= 190 ? t : "").trim(); return f && f.length < md.trim().length - 20 ? ((f.match(/\*\*/g)?.length ?? 0) % 2 ? f.replace(/\*\*/g, "") : f) : null; }

/**
 * "Na prática": o assunto que acabou de ser ensinado num caso concreto, em três etapas: situação, resolução e entendi.
 * O texto, a tirinha, o esquema e o carimbo são os da aula. Com `progressKey`, o que o aluno já fez fica gravado.
 */
export function PracticeCard({ cases, onReread, progressKey, nome = "Na prática", titulos }: { cases: PracticeCase[]; onReread?: () => void; progressKey?: string; nome?: string; titulos?: string[] }) {
  const store = usePracticeProgress(), saved: PracticeState | undefined = progressKey && store ? store.progress[progressKey] : undefined, [local, setLocal] = useState<PracticeState>(EMPTY_PRACTICE);
  const st = progressKey && store ? saved ?? EMPTY_PRACTICE : local, save = (next: PracticeState) => (progressKey && store ? store.update(progressKey, next) : setLocal(next));
  const idx = Math.min(st.i, Math.max(0, cases.length - 1)), palco = useRef<HTMLDivElement>(null), resposta = useRef<HTMLDivElement>(null), abriu = useRef(false), virou = useRef(false);
  useEffect(() => { if (virou.current) { virou.current = false; palco.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); } }, [idx]);
  const revelado = st.o.includes(idx), entendido = st.g.includes(idx);
  useEffect(() => { if (abriu.current && revelado) { abriu.current = false; resposta.current?.focus({ preventScroll: true }); } }, [revelado]);
  if (!cases.length) return null;
  const c = cases[idx]!, etapa = entendido ? 2 : revelado ? 1 : 0, resumo = entendido ? sintese(c.answer) : null, titulo = titulos?.[idx];
  const irPara = (i: number) => { virou.current = true; save({ ...st, i }); }, abrir = () => { abriu.current = true; save({ ...st, o: [...st.o, idx] }); }, entendi = () => save({ ...st, g: [...st.g, idx] });

  return (
    <section ref={palco} className="np not-prose" aria-label={`${nome}: ${titulo ?? "exemplo do tema"}`} data-testid={titulos ? "casos" : "na-pratica"} data-etapa={etapa}>
      <header className="np-topo">
        <p>{nome}</p>{cases.length > 1 && <span>{titulos ? "Caso" : "Exemplo"} {idx + 1} de {cases.length}</span>}
      </header>
      <ol className="np-etapas" aria-label="Etapas do exemplo" style={{ "--e": etapa } as React.CSSProperties}>
        {ETAPAS.map((e, i) => <li key={e} data-feita={i < etapa || (i === 2 && entendido) ? "" : undefined} aria-current={i === etapa ? "step" : undefined}><i aria-hidden>{i < etapa || (i === 2 && entendido) ? <Check size={14} strokeWidth={3} /> : i + 1}</i>{e}</li>)}
      </ol>
      <div key={idx} className="np-corpo">
        {c.strip && <div className="np-cena"><ComicStrip strip={c.strip} stamp={revelado ? c.stamp : null} /></div>}
        {titulo && <h4 className="np-titulo">{titulo}</h4>}
        <div className="np-sit"><Markdown>{c.situation}</Markdown></div>
        {c.question && <p className="np-per"><CircleHelp size={22} strokeWidth={1.9} aria-hidden /><span>{c.question}</span></p>}
        {!revelado ? (
          <button type="button" className="np-bt" data-forte="" onClick={abrir}><Lightbulb size={19} aria-hidden /> Pensei — ver a resposta</button>
        ) : (
          <div ref={resposta} tabIndex={-1} className="np-res" role="status">
            <p className="np-rot">Resolução</p>
            {!c.strip && c.stamp && <p className="np-carimbo" data-tom={c.stamp.tone}>{c.stamp.text}</p>}
            <div className="np-txt"><Markdown>{c.answer}</Markdown></div>
            {c.scheme && <SchemeDiagram scheme={c.scheme} />}
          </div>
        )}
        {revelado && !entendido && <div className="np-acoes"><button type="button" className="np-bt" data-forte="" data-ok="" onClick={entendi}><Check size={19} aria-hidden /> Entendi</button>{onReread && <button type="button" className="np-bt" onClick={onReread}><RotateCcw size={17} aria-hidden /> Reler a explicação</button>}</div>}
        {entendido && (
          <div className="np-fim" role="status">
            <svg viewBox="0 0 48 48" aria-hidden><circle cx="24" cy="24" r="21" pathLength={1} /><path d="m15 25 6.4 6.4L34 18" pathLength={1} /></svg>
            <div><p className="np-rot">Boa! Você aplicou o tema.</p>{resumo && <div className="np-sin"><Markdown>{resumo}</Markdown></div>}</div>
          </div>
        )}
        {cases.length > 1 && (
          <nav className="np-nav" aria-label="Exemplos">
            <button type="button" className="ed-redondo" onClick={() => irPara(idx - 1)} disabled={idx === 0} aria-label="Exemplo anterior"><ArrowLeft size={19} aria-hidden /></button>
            <span aria-hidden>{cases.map((_, i) => <i key={i} data-aqui={i === idx ? "" : undefined} data-ok={st.g.includes(i) ? "" : undefined} />)}</span>
            <button type="button" className="ed-redondo" data-forte={entendido ? "" : undefined} onClick={() => irPara(idx + 1)} disabled={idx === cases.length - 1} aria-label="Próximo exemplo"><ArrowRight size={19} aria-hidden /></button>
          </nav>
        )}
      </div>
    </section>
  );
}
