"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { DICA_ERRO, ROTULO_ERRO, TIPOS_ERRO, type ErroReg, type TipoErro } from "@/domain/inteligencia/erros";
import { marcarErroAction, registrarErroAction } from "@/app/(app)/meu-plano-de-estudo/actions";

export function FormErro({ assuntos }: { assuntos: Array<{ subject: string; topic: string }> }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [subject, setSubject] = useState(assuntos[0]?.subject ?? "");
  const [topic, setTopic] = useState(assuntos[0]?.topic ?? "");
  const [tipo, setTipo] = useState<TipoErro>("conteudo");
  const [nota, setNota] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const disciplinas = useMemo(() => [...new Set(assuntos.map((a) => a.subject))], [assuntos]);
  const topicos = useMemo(() => assuntos.filter((a) => a.subject === subject).map((a) => a.topic), [assuntos, subject]);
  const campo = "min-h-11 w-full rounded-xl border border-[#D4D4D8] bg-white px-3 text-[14px]";
  const enviar = () => start(async () => {
    setErro(null);
    const r = await registrarErroAction({ subject, topic, tipo, anotacao: nota });
    if (!r.ok) return setErro(r.error);
    setNota(""); router.refresh();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); enviar(); }} className="rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Registrar erro">
      <h2 className="text-[15px] font-extrabold">Registrar um erro</h2>
      <div className="mt-3 flex flex-col gap-2.5">
        {assuntos.length ? (
          <>
            <label className="text-[12.5px] font-bold">Disciplina
              <select className={campo} value={subject} onChange={(e) => { setSubject(e.target.value); setTopic(assuntos.find((a) => a.subject === e.target.value)?.topic ?? ""); }}>{disciplinas.map((d) => <option key={d}>{d}</option>)}</select></label>
            <label className="text-[12.5px] font-bold">Assunto
              <select className={campo} value={topic} onChange={(e) => setTopic(e.target.value)}>{topicos.map((t) => <option key={t}>{t}</option>)}</select></label>
          </>
        ) : (
          <>
            <label className="text-[12.5px] font-bold">Disciplina<input className={campo} value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} /></label>
            <label className="text-[12.5px] font-bold">Assunto<input className={campo} value={topic} maxLength={160} onChange={(e) => setTopic(e.target.value)} /></label>
          </>
        )}
        <fieldset><legend className="text-[12.5px] font-bold">Por que errou?</legend>
          <div className="mt-1 grid grid-cols-2 gap-1.5">{TIPOS_ERRO.map((t) => (
            <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} className={`min-h-11 rounded-xl border px-2 text-[12.5px] font-bold active:scale-95 ${tipo === t ? "border-[#E10600] bg-[#FFF1F0] text-[#C40500]" : "border-[#D4D4D8] bg-white text-[#3F3F46]"}`}>{ROTULO_ERRO[t]}</button>
          ))}</div>
          <p className="mt-1.5 text-[12px] text-[#52525B]">{DICA_ERRO[tipo]}</p>
        </fieldset>
        <label className="text-[12.5px] font-bold">O que aprendi (opcional)
          <textarea className={`${campo} py-2`} rows={2} maxLength={600} value={nota} onChange={(e) => setNota(e.target.value)} /></label>
        <button type="submit" disabled={pend || !subject.trim() || !topic.trim()} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#E10600] text-[14.5px] font-extrabold text-white active:scale-95 disabled:opacity-50">{pend && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Salvar no caderno</button>
        {erro && <p role="alert" className="text-[12.5px] font-semibold text-[#C40500]">{erro}</p>}
      </div>
    </form>
  );
}

export function ItemErro({ e }: { e: ErroReg }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const alternar = () => start(async () => { const r = await marcarErroAction(e.id, !e.resolvido); if (r.ok) router.refresh(); });
  return (
    <li className={`rounded-xl border px-3 py-2.5 ${e.resolvido ? "border-[#E4E4E7] bg-[#FAFAFA] opacity-70" : "border-[#E4E4E7] bg-white"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0"><p className="truncate text-[13.5px] font-bold">{e.topic}</p><p className="text-[11.5px] text-[#71717A]">{e.subject} · {e.day.split("-").reverse().slice(0, 2).join("/")} · {ROTULO_ERRO[e.tipo]}</p></div>
        <button type="button" disabled={pend} onClick={alternar} aria-label={e.resolvido ? "Reabrir erro" : "Marcar como superado"} className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border border-[#D4D4D8] px-2.5 text-[12px] font-bold active:scale-95 disabled:opacity-50">{e.resolvido ? <><RotateCcw className="h-3.5 w-3.5" aria-hidden />Reabrir</> : <><Check className="h-3.5 w-3.5" aria-hidden />Superado</>}</button>
      </div>
      {e.anotacao && <p className="mt-1 text-[12.5px] text-[#3F3F46]">{e.anotacao}</p>}
    </li>
  );
}
