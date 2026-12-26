"use client";
import type { QuizTopicSummary } from "@/server/services/quiz";
import { TIPOS_PERGUNTA, type TipoPergunta } from "@/domain/quiz/tipos";

export const siglaDe = (t: QuizTopicSummary) => (t.lawCode ?? t.discipline.replace(/^Direito /, "").slice(0, 3)).toUpperCase();
export const dominio = (t: QuizTopicSummary, m: Map<string, number>) => Math.min(t.total, m.get(t.id) ?? t.mastered);

/** Um tema como peça: a sigla da lei no bloco, o nome, e quanto dele já está dominado. */
export function Tema({ t, m, fim }: { t: QuizTopicSummary; m: number; fim?: React.ReactNode }) {
  const s = siglaDe(t);
  return (
    <>
      <span className="jg-bloco" aria-hidden="true" style={{ "--l": Math.max(2, s.length) } as React.CSSProperties}>{s}</span>
      <span className="jg-tema-t"><b>{t.title}</b><small>{m >= t.total ? `Dominado, ${t.total} de ${t.total}` : m ? `${m} de ${t.total} dominados` : "Ainda não jogado"}</small><i className="jg-trilho" aria-hidden="true"><i style={{ transform: `scaleX(${m / Math.max(1, t.total)})` }} /></i></span>
      {fim}
    </>
  );
}

const CURTO: Record<TipoPergunta, string> = { todas: "Tudo", lacunas: "Frases", vf: "V ou F", escolha: "Múltipla" };
/** O que cai na rodada: quatro posições numa chave só, com a explicação da escolhida embaixo. */
export function Tipos({ valor, onChange }: { valor: TipoPergunta; onChange: (t: TipoPergunta) => void }) {
  const i = TIPOS_PERGUNTA.findIndex((t) => t.id === valor);
  return (
    <div className="jg-chave">
      <div role="radiogroup" aria-label="O que cai na rodada" style={{ "--i": i } as React.CSSProperties}
        onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const n = (i + d + TIPOS_PERGUNTA.length) % TIPOS_PERGUNTA.length; onChange(TIPOS_PERGUNTA[n]!.id); (e.currentTarget.querySelectorAll("button")[n] as HTMLElement).focus(); }}>
        <i aria-hidden="true" />
        {TIPOS_PERGUNTA.map((t) => <button key={t.id} type="button" role="radio" aria-checked={t.id === valor} aria-label={t.rotulo} tabIndex={t.id === valor ? 0 : -1} onClick={() => onChange(t.id)}>{CURTO[t.id]}</button>)}
      </div>
      <p key={valor}>{TIPOS_PERGUNTA[i]?.dica}</p>
    </div>
  );
}
