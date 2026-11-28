"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Wand2, X } from "lucide-react";
import type { Sugestao } from "@/domain/inteligencia/adaptacao";
import { decidirSugestaoAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import { brilho } from "./nav";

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
    <section className="ip-card ip-sug" data-testid="sugestao" aria-label={`Ajuste sugerido: ${s.titulo}`} onPointerMove={brilho}>
      <p className="k"><Wand2 className="h-3.5 w-3.5" aria-hidden /> Ajuste sugerido</p>
      <h2 className="ip-tit">{s.titulo}</h2>
      <dl>
        <div><dt>O que muda</dt><dd><ul>{s.oQueMudou.map((x) => <li key={x}>{x}</li>)}</ul></dd></div>
        <div><dt>Por que</dt><dd>{s.porQue}</dd></div>
        <div><dt>Benefício esperado</dt><dd>{s.beneficio}</dd></div>
      </dl>
      <div className="ip-acoes">
        <button type="button" disabled={pend} onClick={() => decidir(true)} className="ip-btn" style={{ flex: 1 }}>{pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />} Aplicar ajuste</button>
        <button type="button" disabled={pend} onClick={() => decidir(false)} className="ip-btn-g"><X className="h-4 w-4" aria-hidden /> Manter como está</button>
      </div>
      {erro && <p role="alert" className="ip-erro">{erro}</p>}
    </section>
  );
}
