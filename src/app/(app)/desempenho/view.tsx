"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, BookOpen } from "lucide-react";
import "@fontsource-variable/mona-sans/wdth.css";
import { gsap } from "@/motion/gsap";
import { Chave } from "@/components/desempenho/chave";
import { Letras } from "@/components/desempenho/letras";
import { Palco } from "@/components/desempenho/palco";
import { quadroDe, VISTAS, type Leitura, type Modo, type Vista } from "@/domain/progress/painel";
import type { PerformanceSummary, RecurringError } from "@/domain/progress/performance";
import "@/components/desempenho/desempenho.css";

export interface PerformanceData {
  summary: PerformanceSummary;
  daily: Array<{ day: string; correct: number; wrong: number }>;
  truncated: boolean;
}
const TITULO: Record<Modo, string> = { hoje: "Até aqui", tudo: "Até aqui", "30": "Nos 30 dias", "7": "Nos 7 dias", materia: "Por matéria", assunto: "Assuntos com mais dificuldade", nivel: "Por dificuldade", banca: "Por estilo de banca" };
const EXPLICA: Partial<Record<Modo, string>> = { materia: "Primeiro as que mais precisam de atenção. Toque para praticar.", assunto: "Itens do conteúdo com pelo menos 2 questões respondidas. Toque para praticar.", nivel: "Toque para praticar cada nível." };
const nf = (n: number) => n.toLocaleString("pt-BR");
const menos = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Canaleta de vidro com laca até a proporção certa. */
const Fileira = ({ certas, total }: { certas: number; total: number }) => <span className="dp-fio" style={{ "--q": total ? certas / total : 0 } as React.CSSProperties} aria-hidden />;

/** Filhos com data-gira entram virando quando `sinal` muda. */
function useGiro(sinal: string) {
  const ref = useRef<HTMLDivElement>(null), estreia = useRef(true);
  useLayoutEffect(() => { const el = ref.current; if (!el || menos()) return; if (estreia.current) { estreia.current = false; return; } const c = gsap.context(() => { gsap.fromTo("[data-gira]", { rotateX: -58, y: 16, opacity: 0, transformPerspective: 900, transformOrigin: "50% 0%" }, { rotateX: 0, y: 0, opacity: 1, duration: 0.6, ease: "power3.out", stagger: 0.045, clearProps: "transform,opacity" }); }, el); return () => c.revert(); }, [sinal]);
  return ref;
}

export function PerformanceView({ data }: { data: PerformanceData }) {
  const { summary: s, daily } = data, prefixo = usePathname().startsWith("/dev/galeria") ? "/dev/galeria" : "";
  const [vista, setVista] = useState<Vista>("agora"), [modos, setModos] = useState<Record<Vista, Modo>>({ agora: "hoje", ritmo: "30", conteudo: "materia", prova: "nivel" }), modo = modos[vista];
  const quadro = useMemo(() => quadroDe(s, daily, modo), [s, daily, modo]), [foco, setFoco] = useState<number | null>(null), marcado = quadro.geral ? foco : quadro.itens.length ? Math.min(foco ?? 0, quadro.itens.length - 1) : null;
  const lista = useGiro(modo);
  if (s.attempts === 0) return <Vazio />;
  return (
    <div className="dp">
      <div className="dp-fundo" aria-hidden />
      <h1 className="sr-only">Desempenho</h1>
      <Palco vista={vista} modo={modo} quadro={quadro} foco={marcado} prefixo={prefixo} aoFoco={setFoco} aoVista={(v) => { setFoco(null); setVista(v); }} aoModo={(m) => { setFoco(null); setModos((x) => ({ ...x, [vista]: m })); }} />
      <div className="dp-corpo">
        <section className="dp-bloco" aria-labelledby="dp-lista">
          <h2 id="dp-lista"><Letras>{TITULO[modo]}</Letras></h2>
          {EXPLICA[modo] && <p className="dp-nota">{EXPLICA[modo]}</p>}
          <div ref={lista} key={modo}>
            {quadro.geral ? <Numeros itens={vista === "agora" ? doTotal(s) : doPeriodo(quadro.itens, quadro.geral)} /> : quadro.itens.length ? <ul className="dp-lista">{quadro.itens.map((i) => <Linha key={i.id} i={i} prefixo={prefixo} />)}</ul> : <p className="dp-nota">{quadro.vazio}</p>}
          </div>
        </section>
        <Erros erros={s.recurringErrors} prefixo={prefixo} />
        <Certeza c={s.calibration} />
        <p className="dp-rodape">Calculado só com as suas respostas.{data.truncated && " Considera as 5.000 tentativas mais recentes."}</p>
      </div>
    </div>
  );
}

const doTotal = (s: PerformanceSummary) => [{ n: nf(s.questions), t: s.questions === 1 ? "questão respondida" : "questões respondidas" }, { n: nf(s.attempts), t: s.attempts === 1 ? "tentativa" : "tentativas" }, { n: nf(s.recurringErrors.filter((e) => !e.lastCorrect).length), t: "erros a corrigir", v: true }];
function doPeriodo(dias: Leitura[], g: Leitura) { const com = dias.filter((d) => d.total > 0), maior = com.reduce<Leitura | null>((m, d) => (!m || d.total > m.total ? d : m), null); return [{ n: nf(com.length), t: com.length === 1 ? "dia com resposta" : "dias com resposta" }, { n: nf(maior?.total ?? 0), t: maior ? `no melhor dia, ${maior.titulo}` : "no melhor dia" }, { n: g.total ? `${Math.round((g.certas / g.total) * 100)}%` : "0", t: "de acerto no período" }]; }
const Numeros = ({ itens }: { itens: Array<{ n: string; t: string; v?: boolean }> }) => <dl className="dp-numeros">{itens.map((i) => <div key={i.t} data-gira="" data-v={i.v ? "" : undefined}><dd>{i.n}</dd><dt>{i.t}</dt></div>)}</dl>;

function Linha({ i, prefixo }: { i: Leitura; prefixo: string }) {
  const dentro = <><span className="dp-l-nome">{i.titulo}</span><span className="dp-l-num">{i.numero}</span><Fileira certas={i.certas} total={i.total} /><span className="dp-l-det">{i.certas} de {i.total}</span></>, dito = `${i.titulo}: ${i.numero}, ${i.apoio}`;
  return <li data-gira="">{i.href ? <Link href={`${prefixo}${i.href}`} className="dp-linha" aria-label={`${dito}. Abrir questões`}>{dentro}</Link> : <div className="dp-linha"><span className="sr-only">{dito}</span><span aria-hidden className="dp-l-tudo">{dentro}</span></div>}</li>;
}

function Erros({ erros, prefixo }: { erros: RecurringError[]; prefixo: string }) {
  const pend = erros.filter((e) => !e.lastCorrect), ok = erros.filter((e) => e.lastCorrect), [aba, setAba] = useState<"pend" | "ok">(pend.length || !ok.length ? "pend" : "ok"), [tudo, setTudo] = useState(false), todos = aba === "pend" ? pend : ok, itens = tudo ? todos : todos.slice(0, 3), ref = useGiro(aba);
  return (
    <section className="dp-bloco" aria-labelledby="dp-erros">
      <h2 id="dp-erros">Erros recorrentes</h2>
      {erros.length === 0 ? <p className="dp-nota">Nenhum erro recorrente.</p> : <>
        <Chave id="erros" rotulo="Quais erros ver" className="dc-solta" opcoes={[{ id: "pend", nome: "A corrigir", n: pend.length }, { id: "ok", nome: "Corrigidos", n: ok.length }] as const} valor={aba} aoMudar={setAba} />
        <div ref={ref}>{itens.length ? <ol className="dp-erros" key={aba}>{itens.map((e) => <Erro key={e.questionId} e={e} prefixo={prefixo} />)}</ol> : <p className="dp-nota">{aba === "pend" ? "Nenhuma questão pendente: você acertou todas na última tentativa." : "Nenhum erro corrigido ainda. Refaça as erradas para trazê-las para cá."}</p>}</div>
        <div className="dp-acoes">{pend.length > 0 && <Link href={`${prefixo}/questoes?situacao=erradas`} className="dp-ir">Refazer as erradas<ArrowRight aria-hidden /></Link>}{todos.length > 3 && <button type="button" className="dp-mais" aria-expanded={tudo} onClick={() => setTudo(!tudo)}>{tudo ? "Mostrar menos" : `Ver os ${todos.length}`}</button>}</div>
      </>}
    </section>
  );
}
function Erro({ e, prefixo }: { e: RecurringError; prefixo: string }) {
  const [aberto, setAberto] = useState(false), n = Math.min(6, e.wrongCount);
  return (
    <li data-gira="">
      <p className="dp-e-pts"><span aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} data-t="2" />)}{e.lastCorrect && <i data-t="1" />}</span>{e.lastCorrect ? `Corrigida após ${e.wrongCount} ${e.wrongCount === 1 ? "erro" : "erros"}` : `Errada ${e.wrongCount} ${e.wrongCount === 1 ? "vez" : "vezes"}`}</p>
      <button type="button" className="dp-e-txt" aria-expanded={aberto} onClick={() => setAberto(!aberto)}><span>{e.statement}</span></button>
      <Link href={`${prefixo}/aula/${e.lessonId}`} className="dp-e-aula"><BookOpen aria-hidden />{e.lessonTitle}</Link>
    </li>
  );
}
function Certeza({ c }: { c: PerformanceSummary["calibration"] }) {
  return (
    <section className="dp-bloco" aria-labelledby="dp-cert">
      <h2 id="dp-cert">Sua confiança nas respostas</h2>
      {c.declared === 0 ? <p className="dp-nota">Ao responder, você pode dizer o quanto está seguro. Isso ajuda a achar acertos frágeis.</p> : <>
        <dl className="dp-cert">
          <div data-v=""><dd>{nf(c.confidentErrors)}</dd><dt>{c.confidentErrors === 1 ? "erro" : "erros"} com certeza</dt><p>Você tinha certeza e errou: sinal de conceito aprendido de forma equivocada.</p></div>
          <div><dd>{nf(c.luckyGuesses)}</dd><dt>{c.luckyGuesses === 1 ? "acerto" : "acertos"} no chute</dt><p>Você acertou, mas disse que chutou: vale revisar.</p></div>
        </dl>
        <p className="dp-nota">Em {nf(c.declared)} respostas com confiança informada. A confiança declarada não altera seu domínio: ele depende só dos acertos.</p>
      </>}
    </section>
  );
}

const NADA = { summary: { attempts: 0, questions: 0, activityAccuracy: null, currentAccuracy: null, bySubject: [], byBoard: [], byDifficulty: [], byTopic: [], recurringErrors: [], calibration: { declared: 0, luckyGuesses: 0, confidentErrors: 0 } } satisfies PerformanceSummary };
function Vazio() {
  const q = useMemo(() => { const x = quadroDe(NADA.summary, [], "hoje"); return { ...x, geral: { ...x.geral!, titulo: "Seu painel começa na primeira resposta", apoio: "Cada questão que você responder nas aulas ou no modo de questões aparece aqui." } }; }, []), [v, setV] = useState<Vista>("agora"), [m, setM] = useState<Modo>("hoje");
  const prefixo = usePathname().startsWith("/dev/galeria") ? "/dev/galeria" : "";
  return <div className="dp"><div className="dp-fundo" aria-hidden /><h1 className="sr-only">Desempenho</h1><Palco vista={v} modo={m} quadro={q} foco={null} prefixo={prefixo} aoFoco={() => {}} aoVista={(x) => { setV(x); setM(VISTAS.find((y) => y.id === x)!.modos[0].id); }} aoModo={setM} /><div className="dp-corpo dp-vazio"><Link href={`${prefixo}/questoes`} className="dp-ir">Resolver questões<ArrowRight aria-hidden /></Link></div></div>;
}
