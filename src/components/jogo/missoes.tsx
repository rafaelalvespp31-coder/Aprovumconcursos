"use client";
import { useMemo } from "react";
import { Play } from "lucide-react";
import type { QuizTopicSummary } from "@/server/services/quiz";
import { dominio, Tema } from "./tema";

/** Três temas para seguir jogando: primeiro os já começados, depois os intocados. Um toque joga. */
export function Missoes({ topics, mastered, atualId, ocupado, onJogar, onTodos }: { topics: QuizTopicSummary[]; mastered: Map<string, number>; atualId: string; ocupado: boolean; onJogar: (id: string, origem: DOMRect) => void; onTodos: () => void }) {
  // a ordem usa o progresso do início, para as linhas não trocarem de lugar no meio da rodada
  const tres = useMemo(() => {
    const p = (t: QuizTopicSummary) => t.mastered / Math.max(1, t.total);
    return topics.filter((t) => t.id !== atualId && t.mastered < t.total).sort((a, b) => Number(b.mastered > 0) - Number(a.mastered > 0) || p(b) - p(a) || a.title.localeCompare(b.title, "pt-BR")).slice(0, 3);
  }, [topics, atualId]);
  if (!tres.length) return null;
  return (
    <section className="jg-missoes" aria-labelledby="jg-missoes">
      <h2 id="jg-missoes">Outros temas</h2>
      <ul>
        {tres.map((t) => <li key={t.id}><button type="button" className="jg-linha" disabled={ocupado} aria-label={`Jogar ${t.title}`} onClick={(e) => onJogar(t.id, e.currentTarget.getBoundingClientRect())}><Tema t={t} m={dominio(t, mastered)} fim={<span className="jg-play" aria-hidden="true"><Play /></span>} /></button></li>)}
      </ul>
      {topics.length > tres.length + 1 && <button type="button" className="jg-tecla jg-osso jg-todos" onClick={onTodos}>Ver os {topics.length} temas</button>}
    </section>
  );
}
