"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, CalendarClock, Check, ChevronDown, ListChecks, Loader2, NotebookPen, Play, RotateCcw, Trophy } from "lucide-react";
import type { Atividade } from "@/server/services/inteligencia";
import { abrirAtividadeAction, concluirAtividadeAction, reprogramarAtividadeAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import { fmtMin, ROTULO_TIPO } from "./nav";

const ICONE = { teoria: BookOpen, questoes: ListChecks, revisao: RotateCcw, simulado: Trophy, erros: NotebookPen } as const;

/** Cronômetro ao vivo da atividade em andamento (conta a partir do horário em que o aluno tocou em Iniciar). */
function Cronometro({ desde }: { desde: string }) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(t); }, []);
  const s = Math.max(0, Math.floor((agora - new Date(desde).getTime()) / 1000));
  const p = (n: number) => String(n).padStart(2, "0");
  return <span className="ip-cron" role="timer" aria-label="Tempo de estudo desta atividade">{p(Math.floor(s / 3600))}:{p(Math.floor((s % 3600) / 60))}:{p(s % 60)}</span>;
}

/** Uma atividade do dia (linha do tempo): toque para abrir; Iniciar → cronômetro → Concluir (tempo, acertos, dificuldade) ou Reprogramar. Tudo grava no servidor. */
export function CartaoAtividade({ a, atrasada, aberta = false, indice = 0, foco = false }: { a: Atividade; atrasada?: boolean; aberta?: boolean; indice?: number; foco?: boolean }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [on, setOn] = useState(aberta || a.status === "em_andamento");
  const [fechando, setFechando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [min, setMin] = useState(String(a.endMin - a.startMin));
  const [acertos, setAcertos] = useState("");
  const [dif, setDif] = useState<"nenhuma" | "baixa" | "media" | "alta">("nenhuma");
  const feito = a.status === "concluido";
  const rodando = a.status === "em_andamento";
  const Ico = ICONE[a.kind];
  const flag = feito ? ["feito", "Feito"] : rodando ? ["agora", "Agora"] : atrasada ? ["atras", "Atrasada"] : foco ? ["prox", "Próxima"] : null;
  // Iniciar (ou continuar) leva direto à aula catalogada do assunto (ou ao banco de questões nas atividades de questões)
  const abrir = (continuar: boolean) => start(async () => { setErro(null); const r = await abrirAtividadeAction(a.id, continuar); if (!r.ok) return setErro(r.error); router.push(r.destino); });
  const rodar = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => { setErro(null); const r = await fn(); if (!r.ok) return setErro(r.error ?? "Erro"); setFechando(false); router.refresh(); });

  return (
    <li className="ip-ativ" data-kind={a.kind} data-status={a.status} data-aberto={on ? "" : undefined} data-testid="atividade" style={{ animationDelay: `${Math.min(indice, 8) * 55}ms` }}>
      <span className="ip-hora">{fmtMin(a.startMin)}<i>{fmtMin(a.endMin)}</i></span>
      <div className="ip-ativ-c">
        <button type="button" className="ip-ativ-cab" aria-expanded={on} onClick={() => setOn((v) => !v)}>
          <span className="ip-ic" aria-hidden><Ico /></span>
          <span className="ip-cab-t">
            <span className="ip-meta">{ROTULO_TIPO[a.kind]} <span>· {a.endMin - a.startMin} min</span>{flag && <em className="ip-flag" data-f={flag[0]}>{flag[1]}</em>}</span>
            <strong>{a.topic}</strong>
            <small>{a.subject}</small>
          </span>
          <ChevronDown className="ip-seta" aria-hidden />
        </button>
        <div className="ip-det"><div className="ip-det-in"><div>
          <p className="ip-p" style={{ marginTop: 0 }}>{a.goal}</p>
          {(feito || atrasada) && (
            <p className="ip-meta-st" style={{ color: feito ? "#7ee2a8" : "#ff8a92" }}>
              {feito ? `Concluído${a.actualMin != null ? ` em ${a.actualMin} min` : ""}${a.correct != null ? ` · ${a.correct}/${a.questions} acertos` : ""}` : "Atrasada: reprograme ou faça hoje"}
            </p>
          )}
          {rodando && a.startedAt && <Cronometro desde={a.startedAt} />}
          {!feito && !fechando && (
            <div className="ip-acoes">
              {!rodando
                ? <button type="button" disabled={pend} onClick={() => abrir(false)} className="ip-btn ip-btn-p">{pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Play className="h-4 w-4" aria-hidden />} {pend ? "Abrindo…" : a.kind === "questoes" || a.kind === "simulado" ? "Iniciar questões" : "Iniciar aula"}</button>
                : <><button type="button" disabled={pend} onClick={() => abrir(true)} className="ip-btn ip-btn-p"><Play className="h-4 w-4" aria-hidden /> Continuar</button><button type="button" onClick={() => setFechando(true)} className="ip-btn-g ip-btn-p"><Check className="h-4 w-4" aria-hidden /> Concluir</button></>}
              <button type="button" disabled={pend} onClick={() => rodar(() => reprogramarAtividadeAction(a.id))} className="ip-btn-g ip-btn-p"><CalendarClock className="h-4 w-4" aria-hidden /> Reprogramar</button>
            </div>
          )}
          {fechando && (
            <form className="ip-form" onSubmit={(e) => { e.preventDefault(); rodar(() => concluirAtividadeAction(a.id, { minutos: Number(min) || 0, acertos: acertos === "" ? null : Number(acertos), dificuldade: dif })); }}>
              <label className="ip-lab">Tempo usado (min)<input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} className="ip-input" /></label>
              {a.questions > 0 && <label className="ip-lab">Acertos (de {a.questions})<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ""))} className="ip-input" /></label>}
              <label className="ip-lab full">Dificuldade
                <select value={dif} onChange={(e) => setDif(e.target.value as typeof dif)} className="ip-input ip-sel"><option value="nenhuma">Entendi bem</option><option value="baixa">Pouca dificuldade</option><option value="media">Dificuldade média</option><option value="alta">Muita dificuldade (precisa reforço)</option></select>
              </label>
              <button type="submit" disabled={pend} className="ip-btn full">{pend && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Salvar conclusão</button>
            </form>
          )}
          {erro && <p role="alert" className="ip-erro">{erro}</p>}
        </div></div></div>
      </div>
    </li>
  );
}
