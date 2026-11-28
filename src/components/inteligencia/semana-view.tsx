"use client";

import { useState } from "react";
import { BookOpen, ListChecks, NotebookPen, RotateCcw, Trophy } from "lucide-react";
import type { Atividade } from "@/server/services/inteligencia";
import { fmtMin, ROTULO_TIPO } from "./nav";

export interface DiaSemana { d: string; nome: string; curto: string; dd: string; ehHoje: boolean; passado: boolean; atividades: Atividade[] }
const ICONE = { teoria: BookOpen, questoes: ListChecks, revisao: RotateCcw, simulado: Trophy, erros: NotebookPen } as const;
const STATUS: Record<string, string> = { pendente: "Pendente", em_andamento: "Em andamento", concluido: "Concluído", reprogramado: "Reprogramado" };
const hm = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);

/** Semana interativa: toque num dia para ver só as atividades dele (sem recarregar a página). */
export function SemanaView({ dias }: { dias: DiaSemana[] }) {
  const inicial = dias.findIndex((d) => d.ehHoje);
  const [sel, setSel] = useState(inicial >= 0 ? inicial : Math.max(0, dias.findIndex((d) => d.atividades.length > 0)));
  const dia = dias[sel]!;
  const todas = dias.flatMap((d) => d.atividades).filter((a) => a.status !== "reprogramado");
  const plan = todas.reduce((s, a) => s + (a.endMin - a.startMin), 0);
  const feito = todas.filter((a) => a.status === "concluido").reduce((s, a) => s + (a.actualMin ?? a.endMin - a.startMin), 0);
  return (
    <>
      <div className="ip-resumo-sem">
        <div className="ip-stat"><b>{hm(plan)}</b><span>planejadas</span></div>
        <div className="ip-stat"><b>{hm(feito)}</b><span>estudadas</span></div>
        <div className="ip-stat"><b>{plan ? Math.min(100, Math.round((feito / plan) * 100)) : 0}%</b><span>da semana</span></div>
      </div>
      <div className="ip-dias" role="group" aria-label="Dias da semana">
        {dias.map((d, i) => (
          <button key={d.d} type="button" className="ip-dia" aria-pressed={i === sel} data-hoje={d.ehHoje ? "" : undefined} onClick={() => setSel(i)} aria-label={`${d.nome} ${d.dd}${d.ehHoje ? ", hoje" : ""}: ${d.atividades.length} atividades`}>
            <small>{d.curto}</small>
            <b>{d.dd.slice(0, 2)}</b>
            <i aria-hidden>{d.atividades.slice(0, 4).map((a) => <s key={a.id} className={a.status === "concluido" ? "f" : ""} />)}</i>
          </button>
        ))}
      </div>
      <section aria-label={`${dia.nome} ${dia.dd}`} key={dia.d}>
        <p className="ip-sec-t" style={{ marginBottom: 8 }}>{dia.nome} · {dia.dd}{dia.ehHoje ? " · hoje" : ""}</p>
        {dia.atividades.length === 0 ? <p className="ip-vazio">Descanso. Aproveite para recuperar.</p> : (
          <ul className="ip-lista-dia">
            {dia.atividades.map((a) => {
              const atras = dia.passado && a.status === "pendente";
              const Ico = ICONE[a.kind];
              return (
                <li key={a.id} className="ip-li" data-kind={a.kind} data-status={a.status}>
                  <span className="ip-ic" aria-hidden><Ico /></span>
                  <span className="c"><strong>{a.topic}</strong><small>{fmtMin(a.startMin)}–{fmtMin(a.endMin)} · {ROTULO_TIPO[a.kind]}{a.questions ? ` · ${a.questions} questões` : ""}</small><small>{a.subject}</small></span>
                  <span className="ip-st" data-s={atras ? "atrasado" : a.status}>{atras ? "Atrasado" : STATUS[a.status]}</span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
