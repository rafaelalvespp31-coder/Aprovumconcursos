import Link from "next/link";
import { requireUser } from "@/server/auth";
import { carregarLogs, diagnosticoDoPlano, diasParaProvaDoAluno, historicoVersoes, resumoDoPlano, topicosDoPlano } from "@/server/services/inteligencia";
import { brDay } from "@/domain/plans/limits";
import { diaDaSemana, somaDias } from "@/domain/inteligencia/agendador";
import { classificar, ROTULO_NIVEL } from "@/domain/inteligencia/dominio";
import { compor } from "@/domain/inteligencia/simulado";
import { montarRota } from "@/domain/inteligencia/rota";
import { calcularProntidao } from "@/domain/inteligencia/prontidao";
import { IniciarDiagnostico } from "@/components/inteligencia/diagnostico";
import { NavInteligencia } from "@/components/inteligencia/nav";

export const metadata = { title: "Evolução e prontidão" };
export const dynamic = "force-dynamic";

const COR_NIVEL: Record<string, string> = { critico: "bg-[#FEE2E2] text-[#991B1B]", basico: "bg-[#FFEDD5] text-[#9A3412]", intermediario: "bg-[#FEF9C3] text-[#854D0E]", avancado: "bg-[#DCFCE7] text-[#166534]", consolidado: "bg-[#D1FAE5] text-[#065F46]", nao_diagnosticado: "bg-[#F4F4F5] text-[#52525B]" };
const h = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);

export default async function DesempenhoPage() {
  const user = await requireUser("/meu-plano-de-estudo/desempenho");
  const hoje = brDay().day;
  const [plano, logs, totalTopicos, versoes, diag, diasProva] = await Promise.all([resumoDoPlano(user.id), carregarLogs(user.id, somaDias(hoje, -365)), topicosDoPlano(user.id), historicoVersoes(user.id), diagnosticoDoPlano(user.id).catch(() => null), diasParaProvaDoAluno(user.id).catch(() => null)]);
  if (!plano) {
    return (
      <div className="mx-auto max-w-xl"><NavInteligencia ativa="evolucao" />
        <div className="rounded-2xl border border-[#E4E4E7] bg-white p-5" data-testid="evolucao-vazia"><p className="text-[15px] font-extrabold">Ainda não há dados de evolução.</p><p className="mt-1 text-[13px] text-[#52525B]">Gere o seu cronograma e conclua atividades: o painel é calculado só com o que você registrar.</p><Link href="/meu-plano-de-estudo/cronograma" className="mt-3 inline-flex min-h-11 items-center rounded-xl bg-[#E10600] px-5 text-[14px] font-bold text-white">Gerar cronograma</Link></div>
      </div>
    );
  }
  const feitas = logs.filter((l) => l.status === "concluido");
  const minFeito = (l: (typeof logs)[number]) => l.actualMin ?? l.plannedMin;
  const segunda = (d: string) => somaDias(d, -((diaDaSemana(d) + 6) % 7));
  const semanaAtual = segunda(hoje);
  const semanas = Array.from({ length: 6 }, (_, i) => somaDias(semanaAtual, -7 * (5 - i)));
  const porSemana = semanas.map((ini) => {
    const fim = somaDias(ini, 6);
    const doPeriodo = logs.filter((l) => l.day >= ini && l.day <= fim && l.day <= hoje);
    const concl = doPeriodo.filter((l) => l.status === "concluido");
    return { ini, planejado: doPeriodo.filter((l) => l.status !== "reprogramado").reduce((s, l) => s + l.plannedMin, 0), feito: concl.reduce((s, l) => s + minFeito(l), 0), questoes: concl.reduce((s, l) => s + (l.correct !== null ? l.questions : 0), 0), acertos: concl.reduce((s, l) => s + (l.correct ?? 0), 0) };
  });
  const max = Math.max(60, ...porSemana.map((s) => Math.max(s.planejado, s.feito)));
  const atual = porSemana[5]!, ant = porSemana[4]!;
  const dm = ant.feito === 0 ? null : Math.round(((atual.feito - ant.feito) / ant.feito) * 100);

  const disc = new Map<string, { valid: number; correct: number }>();
  for (const l of feitas) if (l.questions > 0 && l.correct !== null) { const d = disc.get(l.subject) ?? { valid: 0, correct: 0 }; d.valid += l.questions; d.correct += Math.min(l.correct, l.questions); disc.set(l.subject, d); }
  const disciplinas = [...disc].map(([nome, v]) => ({ nome, ...v, ...classificar(v.valid, v.correct) })).sort((a, b) => (a.pct ?? 101) - (b.pct ?? 101));
  const criticas = disciplinas.filter((d) => d.nivel === "critico" || d.nivel === "basico");

  const q28 = feitas.filter((l) => l.day >= somaDias(hoje, -28) && l.questions > 0 && l.correct !== null);
  const soma = (xs: typeof q28, k: "questions" | "correct") => xs.reduce((s, l) => s + (l[k] ?? 0), 0);
  const d14 = logs.filter((l) => l.day >= somaDias(hoje, -14) && l.day <= hoje && l.status !== "reprogramado");
  const teoriaFeita = new Set(feitas.filter((l) => l.kind === "teoria").map((l) => `${l.subject}|${l.topic}`));
  const pr = calcularProntidao({
    topicosTotal: totalTopicos, topicosComTeoria: Math.min(totalTopicos, teoriaFeita.size),
    questoes: soma(q28, "questions"), acertos: soma(q28, "correct"),
    minutosPlanejados: d14.reduce((s, l) => s + l.plannedMin, 0), minutosFeitos: d14.filter((l) => l.status === "concluido").reduce((s, l) => s + minFeito(l), 0),
    diasPlanejados: new Set(d14.map((l) => l.day)).size, diasComEstudo: new Set(d14.filter((l) => l.status === "concluido").map((l) => l.day)).size,
    revisaoQuestoes: soma(q28.filter((l) => l.kind === "revisao"), "questions"), revisaoAcertos: soma(q28.filter((l) => l.kind === "revisao"), "correct"),
    simuladoQuestoes: soma(q28.filter((l) => l.kind === "simulado"), "questions"), simuladoAcertos: soma(q28.filter((l) => l.kind === "simulado"), "correct"),
  });
  const cob = pr.componentes.find((c) => c.id === "cobertura")?.valor ?? null;
  const rota = montarRota({ diasParaProva: diasProva, cobertura: cob, dominio: pr.componentes.find((c) => c.id === "dominio")?.valor ?? null, questoes: soma(q28, "questions"), criticas: criticas.length, simuladoQuestoes: soma(q28.filter((l) => l.kind === "simulado"), "questions") });
  const simulado = diag ? compor(diag.disciplinas, 20) : [];
  return (
    <div className="mx-auto max-w-2xl">
      <NavInteligencia ativa="evolucao" />
      <h1 className="text-[22px] font-extrabold">Evolução e prontidão</h1>
      <p className="mb-4 mt-1 text-[13px] text-[#52525B]">{plano.contest}. Tudo aqui vem do que você registrou nas atividades.</p>

      <section className="rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Índice de prontidão" data-testid="prontidao">
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Índice de prontidão para a prova</h2>
        {pr.indice === null ? (
          <p className="mt-2 text-[14px] font-semibold text-[#3F3F46]">Ainda não há dados suficientes para calcular. Registre pelo menos 30 questões nas atividades concluídas e o índice aparece.</p>
        ) : (
          <>
            <p className="mt-1 text-[40px] font-extrabold leading-none tabular-nums">{pr.indice}<span className="text-[18px] text-[#71717A]">/100</span></p>
            <p className="mt-1 text-[12px] text-[#71717A]">Confiança {pr.confianca === "razoavel" ? "razoável" : "baixa"}. É um indicador do seu preparo, não uma previsão de aprovação.</p>
          </>
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {pr.componentes.map((c) => (
            <li key={c.id}>
              <div className="flex items-baseline justify-between text-[12.5px]"><span className="font-bold">{c.nome}</span><span className="font-extrabold tabular-nums">{c.valor === null ? "sem dados" : `${c.valor}%`}</span></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#F4F4F5]"><div className="h-full rounded-full bg-[#E10600]" style={{ width: `${c.valor ?? 0}%` }} /></div>
              <p className="mt-0.5 text-[11.5px] text-[#71717A]">{c.detalhe}</p>
            </li>
          ))}
        </ul>
        {pr.melhorar.length > 0 && <div className="mt-3 rounded-xl bg-[#FAFAFA] p-3"><p className="text-[12.5px] font-extrabold">O que ainda precisa melhorar</p><ul className="mt-1 list-disc pl-5 text-[12.5px] text-[#3F3F46]">{pr.melhorar.map((m) => <li key={m}>{m}</li>)}</ul></div>}
      </section>

      <section className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Rota da Aprovação" data-testid="rota">
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Rota da Aprovação</h2>
        <p className="mt-1 text-[12.5px] text-[#52525B]">{rota.diasParaProva !== null ? `Faltam ${rota.diasParaProva} dias para a prova. ` : "Data da prova ainda não conhecida: a fase vem do seu progresso. "}A rota mostra onde você está, não garante resultado.</p>
        <ol className="mt-3 flex flex-col gap-2">
          {rota.fases.map((f, i) => (
            <li key={f.id} aria-current={f.estado === "atual" ? "step" : undefined} className={`rounded-xl border p-3 ${f.estado === "atual" ? "border-[#E10600] bg-[#FFF7F6]" : "border-[#E4E4E7] bg-[#FAFAFA]"} ${f.estado === "proxima" ? "opacity-75" : ""}`}>
              <p className="flex items-center justify-between text-[14px] font-extrabold"><span>{i + 1}. {f.nome}</span><span className="text-[11px] font-bold uppercase text-[#71717A]">{f.estado === "atual" ? "Você está aqui" : f.estado === "concluida" ? "Etapa passada" : "Próxima"}</span></p>
              <p className="text-[12.5px] text-[#3F3F46]">{f.objetivo}</p>
              <ul className="mt-1.5 flex flex-col gap-0.5 text-[12px] text-[#52525B]">{f.criterios.map((c) => <li key={c.texto}>{c.ok === null ? "○" : c.ok ? "✓" : "✗"} {c.texto}{c.ok === null ? " (sem dados)" : ""}</li>)}</ul>
            </li>
          ))}
        </ol>
        <p className="mt-3 rounded-xl bg-[#FAFAFA] p-3 text-[13px] font-semibold">Próximo passo: {rota.proximoPasso}</p>
      </section>

      {diag && (
        <section className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Diagnóstico inicial" data-testid="diagnostico">
          <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Diagnóstico inicial</h2>
          <p className="mt-1 text-[13px] text-[#3F3F46]">Responda questões reais da plataforma das disciplinas do seu edital. O nível de cada disciplina só aparece com 10 ou mais questões respondidas.</p>
          <ul className="mt-2 flex flex-col gap-2">{diag.disciplinas.map((d) => (
            <li key={d.nome} className="flex items-center justify-between gap-2 rounded-xl bg-[#FAFAFA] px-3 py-2.5"><span className="min-w-0"><span className="block truncate text-[13.5px] font-bold">{d.nome}</span><span className="text-[11.5px] text-[#71717A]">{d.subjectId ? `${d.disponiveis} questões na plataforma` : "sem questões na plataforma"} · {d.valid} respondidas</span></span><span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${COR_NIVEL[d.nivel]}`}>{ROTULO_NIVEL[d.nivel]}</span></li>
          ))}</ul>
          {diag.disciplinas.some((d) => d.disponiveis > 0) ? <IniciarDiagnostico rotulo={diag.disciplinas.some((d) => d.valid > 0) ? "Continuar diagnóstico" : "Começar diagnóstico"} /> : <p className="mt-2 text-[12.5px] font-semibold text-[#71717A]">Ainda não há questões publicadas para essas disciplinas.</p>}
        </section>
      )}

      {simulado.length > 0 && (
        <section className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Simulado estratégico" data-testid="simulado">
          <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Simulado estratégico</h2>
          <p className="mt-1 text-[13px] text-[#3F3F46]">Sugestão de 20 questões, com mais peso onde o edital cobra mais e onde você está mais fraco:</p>
          <ul className="mt-2 flex flex-col gap-1.5">{simulado.map((c) => <li key={c.nome} className="flex items-center justify-between rounded-xl bg-[#FAFAFA] px-3 py-2 text-[13px]"><span className="min-w-0 truncate font-bold">{c.nome}</span><span className="shrink-0 tabular-nums"><b>{c.questoes}</b> <span className="text-[11.5px] text-[#71717A]">· {c.motivo}</span></span></li>)}</ul>
          <p className="mt-2 text-[11.5px] text-[#71717A]">O caderno abre com essas disciplinas; faça a quantidade sugerida de cada uma. Ele ainda não tem cronômetro nem contagem automática: cronometre por fora e registre as respostas normalmente.</p>
          <IniciarDiagnostico rotulo="Abrir simulado estratégico" tipo="simulado" />
        </section>
      )}

      <section className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Horas por semana">
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Horas por semana</h2>
        <p className="mt-1 text-[13px] text-[#3F3F46]">Esta semana: <b>{h(atual.feito)}</b> de {h(atual.planejado)} planejadas{dm === null ? "." : ` (${dm >= 0 ? "+" : ""}${dm}% sobre a semana anterior).`}</p>
        <div className="mt-3 flex h-28 items-end gap-2" role="img" aria-label="Minutos planejados e estudados nas últimas 6 semanas">
          {porSemana.map((s) => (
            <div key={s.ini} className="flex flex-1 flex-col items-center gap-1">
              <div className="flex h-24 w-full items-end gap-0.5"><div className="w-1/2 rounded-t bg-[#E4E4E7]" style={{ height: `${(s.planejado / max) * 100}%` }} /><div className="w-1/2 rounded-t bg-[#E10600]" style={{ height: `${(s.feito / max) * 100}%` }} /></div>
              <span className="text-[10.5px] tabular-nums text-[#71717A]">{s.ini.slice(8, 10)}/{s.ini.slice(5, 7)}</span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-[11.5px] text-[#71717A]"><span className="mr-1 inline-block size-2 rounded-sm bg-[#E4E4E7]" />planejado <span className="ml-2 mr-1 inline-block size-2 rounded-sm bg-[#E10600]" />estudado</p>
        <p className="mt-2 text-[13px] text-[#3F3F46]">Questões na semana: <b>{atual.questoes}</b>{atual.questoes ? ` · ${Math.round((atual.acertos / atual.questoes) * 100)}% de acertos` : ""}{ant.questoes ? ` (anterior: ${Math.round((ant.acertos / ant.questoes) * 100)}%)` : ""}.</p>
      </section>

      <section className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Domínio por disciplina">
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Domínio por disciplina</h2>
        {disciplinas.length === 0 ? <p className="mt-2 text-[13px] text-[#52525B]">Sem questões registradas ainda. Ao concluir atividades de questões, informe os acertos.</p> : (
          <ul className="mt-2 flex flex-col gap-2">{disciplinas.map((d) => (
            <li key={d.nome} className="flex items-center justify-between gap-2 rounded-xl bg-[#FAFAFA] px-3 py-2.5"><span className="min-w-0"><span className="block truncate text-[13.5px] font-bold">{d.nome}</span><span className="text-[11.5px] text-[#71717A]">{d.correct} de {d.valid} questões{d.pct !== null ? ` · ${d.pct}%` : ""}</span></span><span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${COR_NIVEL[d.nivel]}`}>{ROTULO_NIVEL[d.nivel]}</span></li>
          ))}</ul>
        )}
        {criticas.length > 0 && <p className="mt-2 text-[12.5px] font-semibold text-[#C40500]">Disciplinas críticas ou básicas: {criticas.map((c) => c.nome).join(", ")}.</p>}
        <p className="mt-2 text-[11.5px] text-[#71717A]">Abaixo de 10 questões por disciplina o resultado é “não diagnosticado”; “avançado” e “consolidado” exigem 25 ou mais.</p>
      </section>

      <section className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-4" aria-label="Histórico de versões do plano">
        <h2 className="text-[13px] font-extrabold uppercase tracking-wide text-[#71717A]">Versões do plano</h2>
        <ul className="mt-2 flex flex-col gap-2">
          {versoes.map((v) => (
            <li key={v.version} className="rounded-xl bg-[#FAFAFA] px-3 py-2.5 text-[13px]"><span className="font-extrabold">v{v.version}{v.active ? " · ativa" : ""}</span> <span className="text-[#71717A]">· {new Date(v.criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}</span><p className="text-[12.5px] text-[#3F3F46]">{v.motivo ?? "Plano gerado ou refeito por você."}</p>{v.mudancas.length > 0 && <ul className="list-disc pl-5 text-[12px] text-[#52525B]">{v.mudancas.map((m) => <li key={m}>{m}</li>)}</ul>}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
