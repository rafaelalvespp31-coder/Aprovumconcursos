"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Check, Loader2, Play } from "lucide-react";
import type { Atividade } from "@/server/services/inteligencia";
import { concluirAtividadeAction, iniciarAtividadeAction, reprogramarAtividadeAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import { fmtMin, ROTULO_TIPO } from "./nav";

const COR: Record<string, string> = { teoria: "bg-[#EEF4FF] text-[#1D4ED8]", questoes: "bg-[#FFF1F0] text-[#C40500]", revisao: "bg-[#FFF8E6] text-[#92400E]", simulado: "bg-[#F3E8FF] text-[#6B21A8]", erros: "bg-[#F4F4F5] text-[#3F3F46]" };
const material = (k: Atividade["kind"]) => (k === "teoria" ? "/trilhas" : "/questoes");

/** Uma atividade do dia: Iniciar → cronômetro → Concluir (tempo, acertos, dificuldade) ou Reprogramar. Tudo grava no servidor. */
export function CartaoAtividade({ a, atrasada }: { a: Atividade; atrasada?: boolean }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [fechando, setFechando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [min, setMin] = useState(String(a.endMin - a.startMin));
  const [acertos, setAcertos] = useState("");
  const [dif, setDif] = useState<"nenhuma" | "baixa" | "media" | "alta">("nenhuma");
  const feito = a.status === "concluido";
  const rodando = a.status === "em_andamento";
  const rodar = (fn: () => Promise<{ ok: boolean; error?: string }>) => start(async () => { setErro(null); const r = await fn(); if (!r.ok) return setErro(r.error ?? "Erro"); setFechando(false); router.refresh(); });

  return (
    <li className={`rounded-2xl border bg-white p-4 ${feito ? "border-green-200 opacity-80" : rodando ? "border-[#E10600]" : "border-[#E4E4E7]"}`} data-testid="atividade" data-status={a.status}>
      <div className="flex items-center justify-between gap-2 text-[12px] font-bold">
        <span className="tabular-nums text-[#52525B]">{fmtMin(a.startMin)}–{fmtMin(a.endMin)} · {a.endMin - a.startMin} min</span>
        <span className={`rounded-full px-2.5 py-0.5 ${COR[a.kind]}`}>{ROTULO_TIPO[a.kind]}</span>
      </div>
      <p className="mt-2 text-[15px] font-extrabold leading-snug">{a.topic}</p>
      <p className="text-[12.5px] font-semibold text-[#71717A]">{a.subject}</p>
      <p className="mt-1.5 text-[13px] leading-snug text-[#3F3F46]">{a.goal}</p>
      {(feito || atrasada) && (
        <p className={`mt-2 text-[12px] font-bold ${feito ? "text-green-700" : "text-[#C40500]"}`}>
          {feito ? `Concluído${a.actualMin != null ? ` em ${a.actualMin} min` : ""}${a.correct != null ? ` · ${a.correct}/${a.questions} acertos` : ""}` : "Atrasada: reprograme ou faça hoje"}
        </p>
      )}
      {!feito && !fechando && (
        <div className="mt-3 flex flex-wrap gap-2">
          {!rodando
            ? <button type="button" disabled={pend} onClick={() => rodar(() => iniciarAtividadeAction(a.id))} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#E10600] px-4 text-[14px] font-extrabold text-white active:scale-95 disabled:opacity-60"><Play className="h-4 w-4" aria-hidden /> Iniciar</button>
            : <button type="button" onClick={() => setFechando(true)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#111] px-4 text-[14px] font-extrabold text-white active:scale-95"><Check className="h-4 w-4" aria-hidden /> Concluir</button>}
          <Link href={material(a.kind)} className="inline-flex min-h-11 items-center rounded-xl border border-[#D4D4D8] px-4 text-[14px] font-bold text-[#27272A]">Abrir material</Link>
          {rodando && <button type="button" onClick={() => setFechando(true)} className="sr-only">Registrar</button>}
          <button type="button" disabled={pend} onClick={() => rodar(() => reprogramarAtividadeAction(a.id))} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-[13px] font-bold text-[#52525B] active:scale-95"><CalendarClock className="h-4 w-4" aria-hidden /> Reprogramar</button>
        </div>
      )}
      {fechando && (
        <form className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl bg-[#FAFAFA] p-3" onSubmit={(e) => { e.preventDefault(); rodar(() => concluirAtividadeAction(a.id, { minutos: Number(min) || 0, acertos: acertos === "" ? null : Number(acertos), dificuldade: dif })); }}>
          <label className="text-[12px] font-bold text-[#52525B]">Tempo usado (min)<input inputMode="numeric" value={min} onChange={(e) => setMin(e.target.value.replace(/\D/g, ""))} className="mt-1 min-h-11 w-full rounded-lg border border-[#D4D4D8] px-3 text-[15px] text-black" /></label>
          {a.questions > 0 && <label className="text-[12px] font-bold text-[#52525B]">Acertos (de {a.questions})<input inputMode="numeric" value={acertos} onChange={(e) => setAcertos(e.target.value.replace(/\D/g, ""))} className="mt-1 min-h-11 w-full rounded-lg border border-[#D4D4D8] px-3 text-[15px] text-black" /></label>}
          <label className="col-span-2 text-[12px] font-bold text-[#52525B]">Dificuldade
            <select value={dif} onChange={(e) => setDif(e.target.value as typeof dif)} className="mt-1 min-h-11 w-full rounded-lg border border-[#D4D4D8] px-3 text-[15px] text-black"><option value="nenhuma">Entendi bem</option><option value="baixa">Pouca dificuldade</option><option value="media">Dificuldade média</option><option value="alta">Muita dificuldade (precisa reforço)</option></select>
          </label>
          <button type="submit" disabled={pend} className="col-span-2 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#E10600] text-[14px] font-extrabold text-white disabled:opacity-60">{pend && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Salvar conclusão</button>
        </form>
      )}
      {erro && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#C40500]">{erro}</p>}
    </li>
  );
}
