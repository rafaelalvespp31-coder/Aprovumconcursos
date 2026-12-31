"use client";

import { useState, type ReactNode } from "react";
import { Brain, Eye } from "lucide-react";
import type { PerguntaResposta } from "@/domain/content/blocos";

/** Resumo em pergunta e resposta. "Testar a memória" cobre as respostas; tocar em cada uma revela. */
export function Perguntas({ itens, texto }: { itens: PerguntaResposta[]; texto: (md: string) => ReactNode }) {
  const [teste, setTeste] = useState(false), [vistas, setVistas] = useState<ReadonlySet<number>>(new Set());
  return (
    <div className="ed-pr" data-testid="perguntas" data-teste={teste ? "" : undefined}>
      <div className="pr-topo">
        <p role="status">{teste ? `${vistas.size} de ${itens.length} conferidas` : `${itens.length} pontos indispensáveis`}</p>
        <button type="button" className="ed-mini" aria-pressed={teste} onClick={() => { setVistas(new Set()); setTeste((v) => !v); }}>{teste ? <Eye size={17} aria-hidden /> : <Brain size={17} aria-hidden />}{teste ? "Mostrar respostas" : "Testar a memória"}</button>
      </div>
      <dl>
        {itens.map((q, i) => (
          <div key={i}>
            <dt>{texto(q.pergunta)}</dt>
            <dd>{teste && !vistas.has(i) ? <button type="button" className="pr-tapa" onClick={() => setVistas((s) => new Set(s).add(i))}>Ver a resposta</button> : <span className="pr-r">{texto(q.resposta)}</span>}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
