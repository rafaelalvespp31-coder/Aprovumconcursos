"use client";

import { useState, useTransition } from "react";
import { ChevronDown, Loader2, Send, Sparkles } from "lucide-react";
import type { RespostaAssistente } from "@/domain/inteligencia/assistente";
import { perguntarAssistenteAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import { brilho } from "./nav";

const EXEMPLOS = ["O que devo estudar hoje e por quê?", "Por que esse assunto está no meu plano?", "Como estão minhas disciplinas mais fracas?"];

/** Assistente do plano: uma barra compacta que abre o chat. Só explica, nunca altera o plano. */
export function AssistentePlano() {
  const [aberto, setAberto] = useState(false);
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
    <section className="ip-card ip-ia" data-aberto={aberto ? "" : undefined} aria-label="Pergunte ao seu plano" data-testid="assistente" onPointerMove={brilho}>
      <button type="button" className="ip-ia-cab" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <span className="ip-ia-ic" aria-hidden><Sparkles className="h-5 w-5" /></span>
        <span><strong>Pergunte ao seu plano</strong><small>Entenda cada decisão com os seus dados</small></span>
        <ChevronDown className="ip-seta" aria-hidden />
      </button>
      <div className="ip-det"><div className="ip-det-in"><div className="ip-ia-corpo">
        <p className="ip-mini" style={{ marginTop: 0 }}>Explica as decisões do plano com os seus dados. Ele não altera nada: mudanças são feitas por você nas abas.</p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>{EXEMPLOS.map((e) => <button key={e} type="button" disabled={pend} onClick={() => { setQ(e); enviar(e); }} className="ip-chip">{e}</button>)}</div>
        <form className="ip-ia-envia" onSubmit={(e) => { e.preventDefault(); if (q.trim().length >= 3) enviar(q); }}>
          <input value={q} maxLength={400} onChange={(e) => setQ(e.target.value)} aria-label="Sua pergunta" placeholder="Escreva sua pergunta" className="ip-input" />
          <button type="submit" disabled={pend || q.trim().length < 3} aria-label="Enviar pergunta" className="ip-btn" style={{ width: 52, padding: 0 }}>{pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}</button>
        </form>
        {erro && <p role="alert" className="ip-erro">{erro}</p>}
        {r && (
          <div className="ip-resp" aria-live="polite">
            <p>{r.resposta}</p>
            {r.sugestoes.length > 0 && <ul>{r.sugestoes.map((s) => <li key={s}>{s}</li>)}</ul>}
            <p className="ip-mini" style={{ whiteSpace: "normal" }}>Resposta gerada por IA a partir dos seus dados; confira nas abas.</p>
          </div>
        )}
      </div></div></div>
    </section>
  );
}
