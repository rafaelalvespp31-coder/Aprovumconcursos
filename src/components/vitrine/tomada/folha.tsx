import type { CSSProperties } from "react";
import { G, MATERIAS } from "./dados";

/** Conteúdo da folha do edital em texto real (serve a cada dobra da folha) ou, com `raio`, a radiografia: questões por matéria. Decorativo: o texto acessível está nos capítulos. */
export function Folha({ raio = false }: { raio?: boolean }) {
  return (
    <div className={raio ? "tm-fl tm-raio" : "tm-fl"}>
      <div className="tm-fl-h">
        <b>{raio ? "Raio X" : "Edital nº 04/2024"}</b>
        <span>{raio ? "Questões por matéria" : "Polícia Civil de Minas Gerais\nInvestigador de Polícia I"}</span>
      </div>
      {MATERIAS.map((m, i) => (
        <div className="tm-ln" key={m.n} data-top={m.q >= 8 ? "" : undefined} style={{ top: G.TOPO + G.PASSO * i, "--q": m.q / 10 } as CSSProperties}>
          <i>{i + 1}</i>
          <p><b>{m.n}</b>{raio ? <u /> : <span>{m.t}</span>}</p>
          {raio && <em>{m.q}</em>}
        </div>
      ))}
    </div>
  );
}
