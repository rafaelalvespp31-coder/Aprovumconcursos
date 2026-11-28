"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Wand2, X } from "lucide-react";
import type { Sugestao } from "@/domain/inteligencia/adaptacao";
import { decidirSugestaoAction } from "@/app/(app)/meu-plano-de-estudo/actions";

/** O plano nunca muda em silêncio: mostra o que muda, por quê e o benefício esperado, e o aluno aceita ou rejeita. */
export function SugestaoCard({ s }: { s: Sugestao }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const decidir = (aceitar: boolean) => start(async () => {
    setErro(null);
    const r = await decidirSugestaoAction(s.chave, aceitar);
    if (!r.ok) return setErro(r.error);
    router.refresh();
  });
  return (
    <section className="rounded-2xl border border-[#E10600]/40 bg-[#FFF7F6] p-4" data-testid="sugestao" aria-label={`Ajuste sugerido: ${s.titulo}`}>
      <p className="flex items-center gap-1.5 text-[11.5px] font-extrabold uppercase tracking-wide text-[#C40500]"><Wand2 className="h-3.5 w-3.5" aria-hidden /> Ajuste sugerido</p>
      <h2 className="mt-1 text-[15.5px] font-extrabold leading-snug">{s.titulo}</h2>
      <dl className="mt-2 space-y-2 text-[13px] leading-snug text-[#3F3F46]">
        <div><dt className="font-extrabold text-black">O que muda</dt><dd><ul className="list-disc pl-5">{s.oQueMudou.map((x) => <li key={x}>{x}</li>)}</ul></dd></div>
        <div><dt className="font-extrabold text-black">Por que</dt><dd>{s.porQue}</dd></div>
        <div><dt className="font-extrabold text-black">Benefício esperado</dt><dd>{s.beneficio}</dd></div>
      </dl>
      <div className="mt-3 flex gap-2">
        <button type="button" disabled={pend} onClick={() => decidir(true)} className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#E10600] px-4 text-[14px] font-extrabold text-white active:scale-95 disabled:opacity-60">{pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />} Aplicar ajuste</button>
        <button type="button" disabled={pend} onClick={() => decidir(false)} className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#D4D4D8] bg-white px-4 text-[14px] font-bold active:scale-95 disabled:opacity-60"><X className="h-4 w-4" aria-hidden /> Manter como está</button>
      </div>
      {erro && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#C40500]">{erro}</p>}
    </section>
  );
}
