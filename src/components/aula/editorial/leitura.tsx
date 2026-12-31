import type { ReactNode } from "react";
import type { LinhaFicha, Precedente } from "@/domain/content/blocos";
import { SINAIS } from "./icones";

/** Ficha de um dispositivo: cada linha do texto com a sua função (texto da lei, em linguagem simples, requisitos, pegadinha…). */
export function Ficha({ linhas, legenda, texto }: { linhas: LinhaFicha[]; legenda: Record<string, string>; texto: (md: string) => ReactNode }) {
  return (
    <dl className="ed-fi" data-testid="ficha">
      {linhas.map((l, i) => { const s = SINAIS[l.emoji]!; return <div key={i} data-fam={s.fam} data-sinal={l.emoji === "📜" ? "lei" : l.emoji === "🧠" ? "fixar" : l.emoji === "🚨" ? "prova" : undefined}><dt><s.I size={17} strokeWidth={2} aria-hidden />{legenda[l.emoji] ?? s.nome}</dt><dd>{texto(l.md)}</dd></div>; })}
    </dl>
  );
}

/** Precedentes: o tribunal, a identificação e, em separado, tese ou enunciado, contexto, aplicação e limites. */
export function Precedentes({ itens, texto }: { itens: Precedente[]; texto: (md: string) => ReactNode }) {
  return (
    <div className="ed-pc" data-testid="precedentes">
      {itens.map((p, i) => (
        <article key={i}>
          <header>{p.corte && <span className="pc-corte">{p.corte}</span>}<h4>{texto(p.titulo)}</h4></header>
          {p.partes.map((x, k) => x.rotulo ? <div key={k} className="pc-p" data-tese={/^(tese|enunciado|entendimento)/i.test(x.rotulo) ? "" : undefined}><b>{x.rotulo}</b><div>{texto(x.md)}</div></div> : <div key={k} className="pc-s">{texto(x.md)}</div>)}
        </article>
      ))}
    </div>
  );
}
