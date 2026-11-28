"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, RotateCcw } from "lucide-react";
import { DICA_ERRO, ROTULO_ERRO, TIPOS_ERRO, type ErroReg, type TipoErro } from "@/domain/inteligencia/erros";
import { marcarErroAction, registrarErroAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import { brilho } from "./nav";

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
  const enviar = () => start(async () => {
    setErro(null);
    const r = await registrarErroAction({ subject, topic, tipo, anotacao: nota });
    if (!r.ok) return setErro(r.error);
    setNota(""); router.refresh();
  });
  return (
    <form onSubmit={(e) => { e.preventDefault(); enviar(); }} className="ip-card" aria-label="Registrar erro" onPointerMove={brilho}>
      <h2 className="ip-tit" style={{ marginTop: 0 }}>Registrar um erro</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 12 }}>
        {assuntos.length ? (
          <>
            <label className="ip-lab">Disciplina
              <select className="ip-input ip-sel" value={subject} onChange={(e) => { setSubject(e.target.value); setTopic(assuntos.find((a) => a.subject === e.target.value)?.topic ?? ""); }}>{disciplinas.map((d) => <option key={d}>{d}</option>)}</select></label>
            <label className="ip-lab">Assunto
              <select className="ip-input ip-sel" value={topic} onChange={(e) => setTopic(e.target.value)}>{topicos.map((t) => <option key={t}>{t}</option>)}</select></label>
          </>
        ) : (
          <>
            <label className="ip-lab">Disciplina<input className="ip-input" value={subject} maxLength={120} onChange={(e) => setSubject(e.target.value)} /></label>
            <label className="ip-lab">Assunto<input className="ip-input" value={topic} maxLength={160} onChange={(e) => setTopic(e.target.value)} /></label>
          </>
        )}
        <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend className="ip-lab">Por que errou?</legend>
          <div className="ip-tipos">{TIPOS_ERRO.map((t) => <button key={t} type="button" aria-pressed={tipo === t} onClick={() => setTipo(t)} className="ip-chip">{ROTULO_ERRO[t]}</button>)}</div>
          <p className="ip-mini">{DICA_ERRO[tipo]}</p>
        </fieldset>
        <label className="ip-lab">O que aprendi (opcional)
          <textarea className="ip-input" rows={2} maxLength={600} value={nota} onChange={(e) => setNota(e.target.value)} /></label>
        <button type="submit" disabled={pend || !subject.trim() || !topic.trim()} className="ip-btn ip-bloco">{pend && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Salvar no caderno</button>
        {erro && <p role="alert" className="ip-erro" style={{ margin: 0 }}>{erro}</p>}
      </div>
    </form>
  );
}

export function ItemErro({ e }: { e: ErroReg }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const alternar = () => start(async () => { const r = await marcarErroAction(e.id, !e.resolvido); if (r.ok) router.refresh(); });
  return (
    <li className="ip-erro-li" data-res={e.resolvido ? "" : undefined}>
      <div className="l">
        <div style={{ minWidth: 0 }}><strong>{e.topic}</strong><small>{e.subject} · {e.day.split("-").reverse().slice(0, 2).join("/")} · {ROTULO_ERRO[e.tipo]}</small></div>
        <button type="button" disabled={pend} onClick={alternar} aria-label={e.resolvido ? "Reabrir erro" : "Marcar como superado"} className="ip-btn-g ip-btn-p" style={{ flex: "none" }}>{e.resolvido ? <><RotateCcw className="h-3.5 w-3.5" aria-hidden />Reabrir</> : <><Check className="h-3.5 w-3.5" aria-hidden />Superado</>}</button>
      </div>
      {e.anotacao && <p>{e.anotacao}</p>}
    </li>
  );
}
