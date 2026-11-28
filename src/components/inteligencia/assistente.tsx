"use client";

import { useState, useTransition } from "react";
import { Loader2, MessageCircleQuestion, Send } from "lucide-react";
import type { RespostaAssistente } from "@/domain/inteligencia/assistente";
import { perguntarAssistenteAction } from "@/app/(app)/meu-plano-de-estudo/actions";

const EXEMPLOS = ["O que devo estudar hoje e por quê?", "Por que esse assunto está no meu plano?", "Como estão minhas disciplinas mais fracas?"];

export function AssistentePlano() {
  const [q, setQ] = useState("");
  const [pend, start] = useTransition();
  const [r, setR] = useState<RespostaAssistente | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const enviar = (texto: string) => start(async () => {
    setErro(null); setR(null);
    const x = await perguntarAssistenteAction(texto);
    if (!x.ok) return setErro(x.error);
    setR(x.resposta);
  });
  return (
    <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Pergunte ao seu plano" data-testid="assistente">
      <h2 className="flex items-center gap-1.5 text-[15px] font-extrabold"><MessageCircleQuestion className="h-4 w-4 text-[#E10600]" aria-hidden /> Pergunte ao seu plano</h2>
      <p className="mt-1 text-[12.5px] text-[#52525B]">Explica as decisões do plano com os seus dados. Ele não altera nada: mudanças são feitas por você nas abas.</p>
      <div className="mt-2 flex flex-wrap gap-1.5">{EXEMPLOS.map((e) => <button key={e} type="button" disabled={pend} onClick={() => { setQ(e); enviar(e); }} className="min-h-11 rounded-full border border-[#D4D4D8] px-3 text-[12px] font-bold active:scale-95 disabled:opacity-50">{e}</button>)}</div>
      <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 3) enviar(q); }}>
        <input value={q} maxLength={400} onChange={(e) => setQ(e.target.value)} aria-label="Sua pergunta" placeholder="Escreva sua pergunta" className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#D4D4D8] px-3 text-[14px]" />
        <button type="submit" disabled={pend || q.trim().length < 3} aria-label="Enviar pergunta" className="inline-flex min-h-11 w-12 items-center justify-center rounded-xl bg-[#E10600] text-white active:scale-95 disabled:opacity-50">{pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}</button>
      </form>
      {erro && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#C40500]">{erro}</p>}
      {r && (
        <div className="mt-3 rounded-xl bg-[#FAFAFA] p-3" aria-live="polite">
          <p className="whitespace-pre-line text-[13.5px] leading-relaxed text-[#27272A]">{r.resposta}</p>
          {r.sugestoes.length > 0 && <ul className="mt-2 list-disc pl-5 text-[12.5px] font-semibold text-[#3F3F46]">{r.sugestoes.map((s) => <li key={s}>{s}</li>)}</ul>}
          <p className="mt-2 text-[11px] text-[#71717A]">Resposta gerada por IA a partir dos seus dados; confira nas abas.</p>
        </div>
      )}
    </section>
  );
}
