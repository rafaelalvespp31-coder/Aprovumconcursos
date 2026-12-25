"use client";

import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PenLine, MessageCircle, Dumbbell, RotateCcw } from "lucide-react";
import type { ComparisonView, EvaluationView, ErroView, SubmissionView } from "@/server/services/redacao";
import type { Analise, Diagnostico } from "@/domain/redacao/schemas";
import { categoriaLabel, classeDoProblema, CLASSES_PROBLEMA, tipoLabel } from "@/domain/redacao/rubricas";
import { Folha, LINHA_PX } from "./folha";
import { linhaDe } from "@/domain/redacao/texto";
import { compararAction, reescreverAction } from "@/app/(app)/redacao/actions";
import { Aviso, Lista, MODALIDADE_LABEL, Secao, dataBR } from "./ui";

const COR: Record<string, string> = {
  erro_objetivo: "bg-[#E50914]/15 decoration-[#E50914] underline decoration-wavy decoration-1 underline-offset-2",
  problema_construcao: "bg-[#F59E0B]/20 decoration-[#D97706] underline decoration-2 underline-offset-2",
  fragilidade_argumentativa: "bg-[#7C3AED]/15 decoration-[#7C3AED] underline decoration-double decoration-1 underline-offset-2",
  oportunidade: "bg-[#2563EB]/12 decoration-[#2563EB] underline decoration-dashed decoration-1 underline-offset-2",
  estilistica: "decoration-[#8A8C93] underline decoration-dotted decoration-1 underline-offset-2",
};
const PRIORIDADE = ["erro_objetivo", "problema_construcao", "fragilidade_argumentativa", "oportunidade", "estilistica"];
const GRAVIDADE: Record<string, string> = { leve: "Leve", moderada: "Moderada", grave: "Grave" };

function Marcado({ texto, erros, selecionado, onSelect }: { texto: string; erros: ErroView[]; selecionado: string | null; onSelect: (id: string) => void }) {
  const segs = useMemo(() => {
    const pts = new Set<number>([0, texto.length]);
    for (const e of erros) {
      pts.add(Math.min(e.start, texto.length));
      pts.add(Math.min(e.end, texto.length));
    }
    const ord = [...pts].sort((a, b) => a - b);
    return ord.slice(0, -1).map((a, i) => {
      const b = ord[i + 1]!;
      const cobre = erros.filter((e) => e.start <= a && e.end >= b).sort((x, y) => PRIORIDADE.indexOf(x.kind) - PRIORIDADE.indexOf(y.kind));
      return { a, b, cobre };
    });
  }, [texto, erros]);
  return (
    <Folha minLinhas={12} testId="redacao-folha-corrigida"><p className="whitespace-pre-wrap text-[15px] text-[var(--rd-tx)] [overflow-wrap:anywhere]" style={{ lineHeight: `${LINHA_PX}px` }} data-testid="redacao-texto-marcado">
      {segs.map((s) => {
        const t = texto.slice(s.a, s.b);
        const e = s.cobre[0];
        if (!e) return <span key={s.a}>{t}</span>;
        const on = s.cobre.some((x) => x.id === selecionado);
        return (
          <button key={s.a} type="button" onClick={() => onSelect(e.id)} className={`inline cursor-pointer rounded-[3px] px-[1px] text-left font-[inherit] [line-height:inherit] ${COR[e.kind] ?? ""} ${on ? "outline outline-2 outline-[#08090B]" : ""}`} aria-label={`${tipoLabel(e.kind)}, ${categoriaLabel(e.category)}: ${e.issue}`} data-testid="redacao-marca">
            {t}
          </button>
        );
      })}
    </p></Folha>
  );
}

export function Relatorio({ sub, ev, cmp }: { sub: SubmissionView; ev: EvaluationView; cmp: ComparisonView | null }) {
  const router = useRouter();
  const [sel, setSel] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<string>("todos");
  const [pend, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const painelRef = useRef<HTMLDivElement>(null);
  const analise = ev.analysis as Analise | null;
  const diag = ev.diagnostic as Diagnostico | null;
  const auditoria = ev.audit as { divergencias: { key: string; label: string; avaliador1: number | null; avaliador2: number | null; gravidade: string; final: number; motivo: string }[] } | null;
  const erroSel = ev.errors.find((e) => e.id === sel) ?? null;
  const pct = ev.score !== null && ev.max ? Math.round((ev.score / ev.max) * 100) : 0;
  const porCat = useMemo(() => {
    const m = new Map<string, ErroView[]>();
    for (const e of ev.errors) m.set(e.category, [...(m.get(e.category) ?? []), e]);
    return [...m.entries()].sort((a, b) => b[1].length - a[1].length);
  }, [ev.errors]);
  const lista = ev.errors.filter((e) => filtro === "todos" || e.kind === filtro);
  const linguisticos = ev.errors.filter((e) => ["ortografia", "gramatica", "pontuacao", "concordancia", "regencia", "vocabulario"].includes(e.category));

  const escolher = (id: string) => {
    setSel(id);
    setTimeout(() => painelRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), 30);
  };
  const reescrever = () =>
    start(async () => {
      const r = await reescreverAction(sub.id).catch(() => null);
      if (!r || !r.ok) return setErro(r && !r.ok ? r.error : "Não foi possível criar a nova versão.");
      router.push(`/redacao/escrever?id=${r.id}`);
    });
  const explicar = () =>
    start(async () => {
      const r = await compararAction(sub.id).catch(() => null);
      if (!r || !r.ok) return setErro(r && !r.ok ? r.error : "Não foi possível gerar a explicação.");
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4" data-testid="redacao-relatorio">
      {/* A. Resultado geral */}
      <section className="pc overflow-hidden p-0" data-testid="redacao-resultado">
        <div className="flex flex-wrap items-center gap-5 rd-laca p-5 text-white sm:p-7">
          <div>
            <p className="text-[14px] font-bold text-white/60">Nota obtida</p>
            <p className="rd-numero" data-testid="redacao-nota">
              {ev.score}<span className="text-[20px] font-bold text-white/60"> / {ev.max}</span>
            </p>
          </div>
          <div className="min-w-[160px] flex-1">
            <p className="text-[15px] font-semibold">{pct}% de aproveitamento · <span className="text-[#FF6B73]">{ev.classification}</span></p>
            <span className="pc-barra pc-barra-escura mt-2" role="img" aria-label={`${pct}% de aproveitamento`}><span style={{ width: `${pct}%` }} /></span>
            <p className="mt-2 text-[14px] text-white/70">{MODALIDADE_LABEL[ev.modality] ?? ev.modality} · {dataBR(ev.createdAt)}{sub.board ? ` · ${sub.board}` : ""}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2 p-4">
          <p className="text-[14.5px] text-[var(--rd-tx2)]">
            <b className="text-[var(--rd-tx2)]">{sub.title || sub.themeTitle || "Redação"}</b> · {sub.wordCount} palavras · rubrica <code>{ev.rubricKey}</code> v{ev.rubricVersion}{ev.model ? ` · modelo ${ev.model}` : ""}
          </p>
          {ev.estimated && <Aviso tom="alerta">Avaliação pedagógica <b>estimada</b>: esta metodologia pode não reproduzir a correção oficial da banca. Para uma correção alinhada ao edital, cole os critérios oficiais ao escrever.</Aviso>}
          {ev.rubricKey === "enem" && <Aviso>Nota pedagógica automatizada pelas 5 competências do ENEM. Não é a nota oficial do INEP e não tem precisão de 100%: use como guia de estudo.</Aviso>}
          {ev.humanReview && <Aviso tom="alerta">Os dois avaliadores automáticos <b>divergiram de forma relevante</b> em algum critério. A nota acima passou por auditoria, mas recomendamos revisão humana (por exemplo, com seu professor) antes de confiar nela.</Aviso>}
          {ev.zeroReason && <Aviso tom="erro">Situação de nota zero: {ev.zeroReason}</Aviso>}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" onClick={reescrever} disabled={pend} className="pc-botao" data-testid="redacao-reescrever"><RotateCcw className="h-4 w-4" aria-hidden /> Reescrever redação</button>
            <Link href={`/redacao/exercicios?avaliacao=${ev.id}`} className="mentor-sec inline-flex items-center gap-1.5"><Dumbbell className="h-4 w-4" aria-hidden /> Exercícios</Link>
            <Link href={`/redacao/professor?avaliacao=${ev.id}`} className="mentor-sec inline-flex items-center gap-1.5"><MessageCircle className="h-4 w-4" aria-hidden /> Falar com o professor</Link>
          </div>
          {erro && <Aviso tom="erro">{erro}</Aviso>}
        </div>
      </section>

      {/* Comparação de versões */}
      {cmp && (
        <Secao titulo="Comparação com a versão anterior" id="comparacao">
          <div className="grid gap-3 sm:grid-cols-3" data-testid="redacao-comparacao">
            <div className="rounded-[12px] border border-[var(--rd-fio)] p-3"><p className="text-[14px] font-bold text-[var(--rd-tx2)]">Primeira</p><p className="text-[22px] font-extrabold">{cmp.antes}</p></div>
            <div className="rounded-[12px] border border-[var(--rd-fio)] p-3"><p className="text-[14px] font-bold text-[var(--rd-tx2)]">Esta versão</p><p className="text-[22px] font-extrabold">{cmp.depois}</p></div>
            <div className="rounded-[12px] border border-[var(--rd-fio)] p-3"><p className="text-[14px] font-bold text-[var(--rd-tx2)]">Evolução</p><p className={`text-[22px] font-extrabold ${cmp.delta === null ? "" : cmp.delta >= 0 ? "text-[var(--rd-ok)]" : "text-[var(--rd-vm)]"}`}>{cmp.delta === null ? "—" : `${cmp.delta > 0 ? "+" : ""}${cmp.delta}`}</p></div>
          </div>
          {!cmp.mesmaEscala && <p className="mt-2 text-[14.5px] text-[var(--rd-tx2)]">As versões usaram escalas de nota diferentes; a diferença não é calculada.</p>}
          <div className="mt-3 grid gap-2 text-[15px] sm:grid-cols-3">
            <p><b className="text-[var(--rd-ok)]">{cmp.corrigidos}</b> erro(s) corrigido(s)</p>
            <p><b className="text-[var(--rd-am)]">{cmp.permaneceram}</b> permaneceram</p>
            <p><b className="text-[var(--rd-vm)]">{cmp.novos}</b> novo(s)</p>
          </div>
          <ul className="mt-3 flex flex-col gap-1 text-[15px]">
            {cmp.competencias.map((c) => (
              <li key={c.key} className="flex items-center justify-between gap-3 border-b border-[var(--rd-fio)] py-1 last:border-0"><span className="min-w-0">{c.label}</span><span className="shrink-0 font-bold">{c.antes} → {c.depois} <span className={c.delta >= 0 ? "text-[var(--rd-ok)]" : "text-[var(--rd-vm)]"}>({c.delta > 0 ? "+" : ""}{c.delta})</span></span></li>
            ))}
          </ul>
          {cmp.narrativa ? (
            <div className="mt-3 flex flex-col gap-2">
              <p className="text-[16px] leading-relaxed text-[var(--rd-tx)]">{cmp.narrativa.resumo}</p>
              {cmp.narrativa.melhorou.length > 0 && <div><p className="text-[14px] font-bold text-[var(--rd-ok)]">Melhorou</p><Lista itens={cmp.narrativa.melhorou} /></div>}
              {cmp.narrativa.continuaIgual.length > 0 && <div><p className="text-[14px] font-bold text-[var(--rd-am)]">Ainda precisa de trabalho</p><Lista itens={cmp.narrativa.continuaIgual} /></div>}
              {cmp.narrativa.piorou.length > 0 && <div><p className="text-[14px] font-bold text-[var(--rd-vm)]">Piorou</p><Lista itens={cmp.narrativa.piorou} /></div>}
              {cmp.narrativa.proximosPassos.length > 0 && <div><p className="text-[14px] font-bold text-[var(--rd-tx)]">Próximos passos</p><Lista itens={cmp.narrativa.proximosPassos} /></div>}
            </div>
          ) : (
            <button type="button" onClick={explicar} disabled={pend} className="mentor-sec mt-3">{pend ? "Gerando…" : "Pedir ao professor a explicação do que mudou"}</button>
          )}
        </Secao>
      )}

      {/* B. Avaliação por competência */}
      <Secao titulo="Avaliação por competência">
        <ul className="flex flex-col gap-3" data-testid="redacao-competencias">
          {ev.competencies.map((c) => {
            const p = c.max ? Math.round((c.score / c.max) * 100) : 0;
            return (
              <li key={c.key}>
                <div className="flex items-baseline justify-between gap-3"><p className="text-[16px] font-bold text-[var(--rd-tx)]">{c.label}</p><p className="shrink-0 text-[16px] font-extrabold">{c.score}<span className="text-[var(--rd-tx3)]"> / {c.max}</span></p></div>
                <span className="pc-barra mt-1" role="img" aria-label={`${p}%`}><span style={{ width: `${p}%` }} /></span>
                <p className="mt-1.5 text-[15px] leading-snug text-[var(--rd-tx2)]">{c.justification}</p>
              </li>
            );
          })}
        </ul>
        {ev.notes.length > 0 && (
          <details className="mt-3 rounded-[10px] border border-[var(--rd-fio)] p-2.5">
            <summary className="cursor-pointer text-[14.5px] font-semibold text-[var(--rd-tx2)]">Ajustes de consistência aplicados à nota ({ev.notes.length})</summary>
            <div className="mt-2"><Lista itens={ev.notes} /></div>
          </details>
        )}
        {auditoria && auditoria.divergencias.length > 0 && (
          <details className="mt-3 rounded-[10px] border border-[var(--rd-fio)] p-2.5" data-testid="redacao-dupla-avaliacao">
            <summary className="cursor-pointer text-[14.5px] font-semibold text-[var(--rd-tx2)]">Dupla avaliação e auditoria</summary>
            <p className="mt-2 text-[14px] text-[var(--rd-tx2)]">Dois avaliadores automáticos pontuam de forma independente (língua portuguesa × banca/argumentação). Só as divergências relevantes passam por auditoria; nunca se faz média cega.</p>
            <ul className="mt-2 flex flex-col gap-1.5 text-[14.5px]">
              {auditoria.divergencias.map((d) => (
                <li key={d.key} className="rounded-[8px] bg-[var(--rd-suave)] px-2.5 py-1.5">
                  <b>{d.label}</b>: avaliador 1 = {d.avaliador1 ?? "—"} · avaliador 2 = {d.avaliador2 ?? "—"} · final = {d.final}
                  {d.gravidade !== "nenhuma" && <span className="text-[var(--rd-tx2)]"> — {d.motivo}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </Secao>

      {/* Correção linha por linha */}
      <Secao titulo="Correção no seu texto" id="correcao" aside={<span className="text-[14px] text-[var(--rd-tx2)]">{ev.errors.length} marcação(ões)</span>}>
        <div className="mb-3 flex flex-wrap gap-2 text-[14px]" aria-label="Legenda">
          {["erro_objetivo", "problema_construcao", "fragilidade_argumentativa", "oportunidade", "estilistica"].map((k) => (
            <span key={k} className="inline-flex items-center gap-1.5"><span className={`inline-block h-3 w-5 rounded-[3px] ${COR[k]}`} />{tipoLabel(k)}</span>
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
          <div className="min-w-0 rounded-[12px] border border-[var(--rd-fio)] bg-[var(--rd-folha)] p-3">
            <Marcado texto={sub.body} erros={ev.errors} selecionado={sel} onSelect={escolher} />
            <p className="mt-3 text-[14px] text-[var(--rd-tx3)]">Seu texto original não é alterado. Toque em um trecho marcado para ver a explicação.</p>
          </div>
          <div ref={painelRef} className="min-w-0 self-start rounded-[12px] border border-[var(--rd-fio)] bg-[var(--rd-suave)] p-4 lg:sticky lg:top-4" data-testid="redacao-painel-erro">
            {erroSel ? (
              <div className="flex flex-col gap-2 text-[16px]">
                <p className="text-[14px] font-bold text-[var(--rd-vm)]">{CLASSES_PROBLEMA[classeDoProblema(erroSel.category, erroSel.kind)]} · {tipoLabel(erroSel.kind)} · {categoriaLabel(erroSel.category)} · {GRAVIDADE[erroSel.severity]}</p>
                <p className="text-[14px] text-[var(--rd-tx2)]">Linha ~{linhaDe(sub.body, erroSel.start)} (estimada){erroSel.paragraph ? ` · parágrafo ${erroSel.paragraph}` : ""}</p>
                <p className="rounded-[8px] bg-[var(--rd-folha)] px-2.5 py-1.5 font-semibold [overflow-wrap:anywhere]">“{erroSel.excerpt}”</p>
                <p className="font-bold text-[var(--rd-tx)]">{erroSel.issue}</p>
                <p className="leading-snug text-[var(--rd-tx)]">{erroSel.explanation}</p>
                {erroSel.rule && <p><b>Regra:</b> {erroSel.rule}</p>}
                {erroSel.corrected && <p className="rounded-[8px] bg-[var(--rd-okf)] px-2.5 py-1.5 [overflow-wrap:anywhere]"><b>Versão corrigida:</b> “{erroSel.corrected}”</p>}
                {erroSel.suggestion && <p><b>Orientação:</b> {erroSel.suggestion}</p>}
                {erroSel.avoidTip && <p><b>Como evitar:</b> {erroSel.avoidTip}</p>}
                {erroSel.example && <p className="text-[var(--rd-tx2)]"><b>Outro exemplo:</b> {erroSel.example}</p>}
                              </div>
            ) : (
              <p className="text-[15px] text-[var(--rd-tx2)]">{ev.errors.length ? "Selecione um trecho marcado no texto para ler a explicação, a regra e a sugestão de correção." : "Nenhuma marcação relevante neste texto."}</p>
            )}
          </div>
        </div>
      </Secao>

      {/* C. Erros encontrados */}
      <Secao titulo="Erros e apontamentos">
        <div className="mb-3 flex flex-wrap gap-1.5">
          {[{ id: "todos", label: `Todos (${ev.errors.length})` }, ...["erro_objetivo", "problema_construcao", "fragilidade_argumentativa", "oportunidade", "estilistica"].map((k) => ({ id: k, label: `${tipoLabel(k)} (${ev.errors.filter((e) => e.kind === k).length})` }))].map((f) => (
            <button key={f.id} type="button" onClick={() => setFiltro(f.id)} aria-pressed={filtro === f.id} className="rd-filtro">{f.label}</button>
          ))}
        </div>
        {lista.length === 0 ? <p className="text-[15px] text-[var(--rd-tx2)]">Nada a mostrar neste filtro.</p> : (
          <ul className="flex flex-col divide-y divide-[var(--rd-fio)]">
            {lista.map((e) => (
              <li key={e.id}>
                <button type="button" onClick={() => { escolher(e.id); document.getElementById("correcao")?.scrollIntoView({ behavior: "smooth", block: "start" }); }} className="flex w-full flex-col gap-0.5 py-2 text-left">
                  <span className="text-[14px] font-bold text-[var(--rd-vm)]">{categoriaLabel(e.category)} · {tipoLabel(e.kind)} · {GRAVIDADE[e.severity]}{e.paragraph ? ` · parágrafo ${e.paragraph}` : ""}</span>
                  <span className="text-[16px] font-semibold text-[var(--rd-tx)] [overflow-wrap:anywhere]">“{e.excerpt}”</span>
                  <span className="text-[15px] text-[var(--rd-tx2)]">{e.issue}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {porCat.length > 0 && <p className="mt-3 text-[14.5px] text-[var(--rd-tx2)]">Por categoria: {porCat.map(([c, l]) => `${categoriaLabel(c)} (${l.length})`).join(" · ")}</p>}
      </Secao>

      {analise && (
        <>
          <Secao titulo="Análise estrutural">
            <div className="grid gap-3 sm:grid-cols-3">
              {([["Introdução", analise.estrutura.introducao], ["Desenvolvimento", analise.estrutura.desenvolvimento], ["Conclusão", analise.estrutura.conclusao]] as const).map(([n, x]) => (
                <div key={n} className="rounded-[12px] border border-[var(--rd-fio)] p-3"><p className="text-[14px] font-bold text-[var(--rd-vm)]">{n} · {x.nivel}</p><p className="mt-1 text-[15px] leading-snug text-[var(--rd-tx)]">{x.avaliacao}</p></div>
              ))}
            </div>
            <p className="mt-3 text-[15px]"><b>Tese:</b> {analise.estrutura.tese.presente ? "presente" : "ausente ou pouco clara"}. {analise.estrutura.tese.observacao}</p>
            <p className="mt-1 text-[15px]"><b>Tema:</b> {analise.tema.compreensao} <span className="text-[var(--rd-tx2)]">(aderência: {analise.tema.aderencia}; tipo textual: {analise.tema.tipoTextual})</span></p>
            <p className="mt-1 text-[15px]"><b>Coesão e coerência ({analise.coesaoCoerencia.nivel}):</b> {analise.coesaoCoerencia.avaliacao}</p>
          </Secao>
          <Secao titulo="Análise argumentativa">
            <p className="text-[16px] leading-snug"><b>({analise.argumentacao.nivel})</b> {analise.argumentacao.avaliacao}</p>
            <p className="mt-2 text-[15px]"><b>Repertório:</b> {analise.argumentacao.repertorio.presente ? "presente" : "ausente"}. {analise.argumentacao.repertorio.avaliacao}</p>
            {analise.argumentacao.argumentosSuperficiais.length > 0 && (
              <div className="mt-2"><p className="text-[14px] font-bold text-[var(--rd-rx)]">Argumentos superficiais</p><Lista itens={analise.argumentacao.argumentosSuperficiais.map((a) => `“${a.trecho}” — ${a.motivo}`)} /></div>
            )}
            {analise.argumentacao.contradicoes.length > 0 && <div className="mt-2"><p className="text-[14px] font-bold text-[var(--rd-vm)]">Contradições</p><Lista itens={analise.argumentacao.contradicoes} /></div>}
            {analise.propostaIntervencao.exigida && <p className="mt-2 text-[15px]"><b>Proposta de intervenção:</b> {analise.propostaIntervencao.observacao}</p>}
          </Secao>
        </>
      )}
      <Secao titulo="Análise linguística">
        {linguisticos.length === 0 ? <p className="text-[15px] text-[var(--rd-tx2)]">Nenhum problema de norma culta relevante foi apontado.</p> : (
          <>
            <p className="mb-2 text-[15px] text-[var(--rd-tx2)]">{linguisticos.length} ocorrência(s): {porCat.filter(([c]) => linguisticos.some((l) => l.category === c)).map(([c, l]) => `${categoriaLabel(c)} ${l.filter((x) => linguisticos.includes(x)).length}`).join(" · ")}.</p>
            <ul className="flex flex-col gap-1 text-[15px]">
              {linguisticos.slice(0, 8).map((e) => <li key={e.id} className="[overflow-wrap:anywhere]"><button type="button" className="text-left" onClick={() => { escolher(e.id); document.getElementById("correcao")?.scrollIntoView({ behavior: "smooth" }); }}><b>“{e.excerpt}”</b> → {e.suggestion ?? e.issue}</button></li>)}
            </ul>
          </>
        )}
      </Secao>

      {diag ? (
        <>
          <div className="grid gap-4 md:grid-cols-3">
            <Secao titulo="Pontos positivos"><Lista itens={diag.pontosPositivos} vazio="Nenhum ponto positivo destacado." /></Secao>
            <Secao titulo="Pontos negativos"><Lista itens={diag.pontosNegativos} vazio="Nenhum ponto negativo relevante." /></Secao>
            <Secao titulo="Oportunidades de melhoria"><Lista itens={diag.oportunidades} vazio="Sem oportunidades adicionais." /></Secao>
          </div>

          <section className="pc rd-secao rd-diag" id="diagnostico" data-testid="redacao-diagnostico">
            <h2>Diagnóstico final</h2>
            <p className="mt-1 text-[16px] leading-relaxed text-[var(--rd-tx)]">{diag.resumo}</p>
            {diag.semProblemasRelevantes && <div className="mt-2"><Aviso>O professor não encontrou problemas relevantes nesta redação.</Aviso></div>}
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div><h3 className="mb-1 text-[15px] font-extrabold">1. O que você fez bem</h3><Lista itens={diag.fezBem} vazio="—" /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">2. O que você fez mal</h3><Lista itens={diag.fezMal} vazio="—" /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">3. O que precisa melhorar</h3><Lista itens={diag.precisaMelhorar} vazio="—" /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">4. Parágrafos a melhorar</h3><Lista itens={diag.paragrafosMelhorar.map((p) => `Parágrafo ${p.paragrafo}: ${p.motivo}`)} vazio="Nenhum parágrafo específico." /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">5. Frases para reformular</h3><Lista itens={diag.frasesReformular.map((f) => `“${f.trecho}” — ${f.motivo} Sugestão: ${f.sugestao}`)} vazio="Nenhuma frase pede reformulação." /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">6. Argumentos superficiais</h3><Lista itens={diag.argumentosSuperficiais.map((a) => `“${a.trecho}” — ${a.motivo} Como aprofundar: ${a.comoAprofundar}`)} vazio="Nenhum argumento superficial apontado." /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">7. Erros que se repetem</h3><Lista itens={diag.errosRecorrentes.map((e) => `${categoriaLabel(e.categoria)}: ${e.descricao}`)} vazio="Sem erros recorrentes." /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">8. Conteúdo de português para estudar</h3><Lista itens={diag.conteudoEstudar} vazio="—" /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">9. Como melhorar a próxima redação</h3><Lista itens={diag.proximaRedacao} vazio="—" /></div>
              <div><h3 className="mb-1 text-[15px] font-extrabold">10. Prioridade de evolução</h3><p className="text-[16px]">{diag.prioridade}</p></div>
            </div>
          </section>

          <Secao titulo="Onde você precisa melhorar" id="onde-melhorar">
            {diag.ondeMelhorar.length === 0 ? <p className="text-[15px] text-[var(--rd-tx2)]">Nenhuma deficiência relevante para detalhar.</p> : (
              <ul className="flex flex-col gap-3" data-testid="redacao-onde-melhorar">
                {diag.ondeMelhorar.map((o, i) => (
                  <li key={i} className="rounded-[12px] border border-[var(--rd-fio)] p-3 text-[16px]">
                    <p className="text-[14px] font-bold text-[var(--rd-vm)]">{o.localizacao}</p>
                    <p className="mt-1 font-bold text-[var(--rd-tx)]">{o.problema}</p>
                    <p className="mt-1"><b>Motivo:</b> {o.motivo}</p>
                    <p className="mt-1"><b>Explicação técnica:</b> {o.explicacaoTecnica}</p>
                    <p className="mt-1"><b>Sugestão:</b> {o.sugestao}</p>
                    <p className="mt-1 text-[var(--rd-tx2)]"><b>Exemplo de como desenvolver melhor:</b> {o.exemplo}</p>
                  </li>
                ))}
              </ul>
            )}
          </Secao>
          <Secao titulo="O que você não precisa mudar">
            {diag.naoMudar.length === 0 ? <p className="text-[15px] text-[var(--rd-tx2)]">Nenhum trecho específico foi destacado como adequado.</p> : <Lista itens={diag.naoMudar.map((n) => `“${n.trecho}” — ${n.motivo}`)} />}
          </Secao>
          <Secao titulo="Plano de evolução personalizado" id="plano">
            <ol className="flex flex-col gap-2" data-testid="redacao-plano">
              {[...diag.plano].sort((a, b) => a.prioridade - b.prioridade).map((p, i) => (
                <li key={i} className="flex gap-3 rounded-[12px] border border-[var(--rd-fio)] p-3">
                  <span className="pc-ico shrink-0 text-[14px] font-black" aria-hidden>{p.prioridade}</span>
                  <span className="min-w-0 text-[16px]"><b className="block text-[var(--rd-tx)]">{p.acao}</b><span className="text-[var(--rd-tx2)]">{p.porque}</span></span>
                </li>
              ))}
            </ol>
            <div className="mt-3"><button type="button" onClick={reescrever} disabled={pend} className="pc-botao"><PenLine className="h-4 w-4" aria-hidden /> Reescrever aplicando o plano</button></div>
          </Secao>
        </>
      ) : null}
    </div>
  );
}
