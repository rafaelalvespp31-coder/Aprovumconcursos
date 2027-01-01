import type { ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, LockKeyhole } from "lucide-react";
import type { ParteDaAula } from "./cabecalho";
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

export interface Parada { chave: string; numero: number | null; titulo: string; detalhe: string; estado: "feita" | "livre" | "presa"; proxima: boolean; testid?: string; /** partes do módulo, para o aluno ver o que vem antes de entrar */ partes?: string[]; abrir: () => void }
/** O percurso da aula: cada módulo é uma ficha com o que tem dentro; os níveis de questões e o fechamento vêm em seguida, com o próximo passo aceso. */
export function Percurso({ grupos }: { grupos: Array<{ nome: string; paradas: Parada[] }> }) {
  return (
    <nav className="es-per" aria-label="Sumário da aula">
      {grupos.map((g, k) => (
        <div key={g.nome} data-g={k}><h3>{g.nome}</h3>
          <ol>{g.paradas.map((p) => <li key={p.chave} data-estado={p.estado} data-proxima={p.proxima ? "" : undefined}><button type="button" onClick={p.abrir} data-testid={p.testid} aria-disabled={p.estado === "presa" || undefined}>
            {p.numero !== null && <i className="es-per-n" aria-hidden>{p.numero}</i>}
            <span><b>{p.titulo}</b><small>{p.detalhe}</small>{p.partes && p.partes.length > 1 && <em>{p.partes.map((t, i) => <span key={i}>{t}</span>)}</em>}</span>
            <i className="es-per-s" aria-hidden>{p.estado === "feita" ? <Check size={17} strokeWidth={3} /> : p.estado === "presa" ? <LockKeyhole size={16} /> : <ArrowRight size={19} />}</i>
          </button></li>)}</ol>
        </div>
      ))}
    </nav>
  );
}

/** Abertura do módulo: a placa com a cena da matéria, o número, o objetivo e as partes, que já servem de atalho. */
export function Capitulo({ n, total, titulo, minutos, objetivo, cena, partes, aoIr }: { n: number; total: number; titulo: string; minutos: number; objetivo: string | null; cena: string; partes: ParteDaAula[]; aoIr: (id: string) => void }) {
  return (
    <header className="es-placa" data-placa="">
      {/* eslint-disable-next-line @next/next/no-img-element -- arte já em WebP no tamanho de uso */}
      <img data-cena="" src={cena} alt="" width={680} height={470} decoding="async" draggable={false} />
      <span className="es-placa-n" data-num="" aria-hidden>{n}</span>
      <div className="es-placa-t">
        <p data-mv="">Módulo {n} de {total}</p>
        <h2 className="es-t1"><Cinetico>{titulo}</Cinetico></h2>
        {objetivo && <p className="es-placa-o" data-mv=""><span>Objetivo da aula</span>{objetivo}</p>}
      </div>
      <ol className="es-placa-p" aria-label={`Partes deste módulo, cerca de ${minutos} min de leitura`} data-mv="">
        {partes.map((p, i) => <li key={p.id} data-fam={p.familia}><button type="button" onClick={() => aoIr(p.id)}><i aria-hidden>{n}.{i + 1}</i><span><b>{p.titulo}</b>{p.categoria !== p.titulo && <small>{p.categoria}</small>}</span><ArrowDown size={18} aria-hidden /></button></li>)}
      </ol>
    </header>
  );
}

export interface Pendencia { id: string; titulo: string }
/** Fecho do módulo: o que ainda falta, num lugar só, e o passo seguinte. */
export function Fecho({ n, faltam, totalExemplos, alerta, feito, salvando, rotulo, aoIr, onVoltar, onConcluir }: { n: number; faltam: Pendencia[]; totalExemplos: number; alerta: boolean; feito: boolean; salvando: boolean; rotulo: string; aoIr: (id: string) => void; onVoltar: () => void; onConcluir: () => void }) {
  return (
    <section className="es-fecho" aria-label="Fim do módulo" data-feito={feito ? "" : undefined}>
      <h3>{feito ? `Módulo ${n} concluído` : faltam.length ? "Falta pouco para fechar" : `Fim do Módulo ${n}`}</h3>
      {faltam.length > 0 ? (
        <div className={`es-falta ${alerta ? "is-alerta" : ""}`} role="status" data-testid="trava-exemplos">
          <p>Para avançar: faça o “Pensei — ver a resposta” nos exemplos ({totalExemplos - faltam.length}/{totalExemplos}).</p>
          <ul>{faltam.map((f) => <li key={f.id}><button type="button" onClick={() => aoIr(f.id)}>{f.titulo}<ArrowUp size={17} aria-hidden /></button></li>)}</ul>
        </div>
      ) : !feito && <p>{totalExemplos ? "Você leu tudo e resolveu os exemplos." : "Terminou a leitura? Siga para o próximo passo."}</p>}
      <div className="es-fecho-b">
        <button type="button" className="es-fecho-v" onClick={onVoltar} aria-label="Página anterior"><ArrowLeft size={20} aria-hidden /></button>
        <button type="button" className="es-cta" data-feito={feito ? "" : undefined} disabled={salvando || feito} aria-disabled={faltam.length > 0 || undefined} onClick={onConcluir} data-testid={`concluir-modulo-${n}`}>{feito ? "Concluído" : salvando ? "Salvando…" : rotulo}{feito ? <Check size={21} strokeWidth={3} aria-hidden /> : <ArrowRight size={21} aria-hidden />}</button>
      </div>
    </section>
  );
}
export function TituloDePagina({ children, sub }: { children: string; sub?: ReactNode }) { return <header className="es-capi" data-curta=""><h2 className="es-t1"><Cinetico>{children}</Cinetico></h2>{sub && <p className="es-capi-i" data-mv="">{sub}</p>}</header>; }
