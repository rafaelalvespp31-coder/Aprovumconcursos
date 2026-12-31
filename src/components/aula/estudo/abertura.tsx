import type { ReactNode } from "react";
import { ArrowRight, Check, LockKeyhole } from "lucide-react";
import { Cinetico } from "./cinetico";

/** Capa da aula: a cena da matéria, o assunto e o botão que leva direto ao ponto em que o aluno parou. */
export function Capa({ cena, faixa, materia, titulo, dados, progresso, botao, aoComecar }: { cena: string; /** arte da matéria enviada pela equipe (4:1): aparece inteira, sem texto por cima */ faixa: string | null; materia: string | null; titulo: string; dados: Array<[string, string]>; progresso: number; botao: string; aoComecar: () => void }) {
  return (
    <section className="es-capa" aria-label="Capa" data-faixa={faixa ? "" : undefined}>
      <div className="es-capa-c">
        {/* eslint-disable-next-line @next/next/no-img-element -- arte já em WebP no tamanho de uso */}
        <img data-cena="" src={faixa ?? cena} alt={faixa ? `Banner de ${materia ?? "matéria"}` : ""} width={faixa ? 1600 : 680} height={faixa ? 400 : 470} fetchPriority="high" decoding="async" draggable={false} />
      </div>
      <div className="es-capa-t">
        {materia && <p data-mv="">{materia}</p>}
        <h1><Cinetico>{titulo}</Cinetico></h1>
        <dl data-mv="">{dados.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
        <div className="es-capa-a" data-mv="">
          <button type="button" className="es-cta" onClick={aoComecar} data-testid="comecar-aula">{botao}<ArrowRight size={21} aria-hidden /></button>
          {progresso > 0 && <span className="es-anel" role="img" aria-label={`${progresso}% da aula concluída`}><svg viewBox="0 0 52 52" aria-hidden><circle cx="26" cy="26" r="22" pathLength={100} /><circle cx="26" cy="26" r="22" pathLength={100} strokeDasharray={`${progresso} 100`} /></svg><b aria-hidden>{progresso}%</b></span>}
        </div>
      </div>
    </section>
  );
}

export interface Parada { chave: string; numero: number | null; titulo: string; detalhe: string; estado: "feita" | "livre" | "presa"; proxima: boolean; testid?: string; abrir: () => void }
/** O percurso da aula: módulos, níveis de questões e revisão numa linha só, com o próximo passo aceso. */
export function Percurso({ grupos }: { grupos: Array<{ nome: string; paradas: Parada[] }> }) {
  return (
    <nav className="es-per" aria-label="Sumário da aula">
      {grupos.map((g) => (
        <div key={g.nome}><h3>{g.nome}</h3>
          <ol>{g.paradas.map((p) => <li key={p.chave} data-estado={p.estado} data-proxima={p.proxima ? "" : undefined}><button type="button" onClick={p.abrir} data-testid={p.testid} aria-disabled={p.estado === "presa" || undefined}><i aria-hidden>{p.estado === "feita" ? <Check size={17} strokeWidth={3} /> : p.estado === "presa" ? <LockKeyhole size={15} /> : (p.numero ?? "")}</i><span><b>{p.titulo}</b><small>{p.detalhe}</small></span>{p.proxima && <ArrowRight size={20} aria-hidden />}</button></li>)}</ol>
        </div>
      ))}
    </nav>
  );
}

/** Abertura de capítulo: o número da estação atrás, o título em cinética e o objetivo da aula no primeiro módulo. */
export function Capitulo({ n, total, titulo, partes, minutos, objetivo }: { n: number; total: number; titulo: string; partes: number; minutos: number; objetivo: string | null }) {
  return (
    <header className="es-capi">
      <span className="es-capi-n" data-num="" aria-hidden>{n}</span>
      <p data-mv="">Módulo {n} de {total}</p>
      <h2 className="es-t1"><Cinetico>{titulo}</Cinetico></h2>
      <p className="es-capi-i" data-mv="">{partes} {partes === 1 ? "parte" : "partes"}, cerca de {minutos} min de leitura</p>
      {objetivo && <div className="es-obj" data-mv=""><b>Objetivo da aula</b><p>{objetivo}</p></div>}
    </header>
  );
}
export function TituloDePagina({ children, sub }: { children: string; sub?: ReactNode }) { return <header className="es-capi" data-curta=""><h2 className="es-t1"><Cinetico>{children}</Cinetico></h2>{sub && <p className="es-capi-i" data-mv="">{sub}</p>}</header>; }
