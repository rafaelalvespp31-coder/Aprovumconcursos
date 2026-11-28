import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { requireUser } from "@/server/auth";
import { carregarLogs, diagnosticoDoPlano, diasParaProvaDoAluno, historicoVersoes, resumoDoPlano, topicosDoPlano } from "@/server/services/inteligencia";
import { brDay } from "@/domain/plans/limits";
import { diaDaSemana, somaDias } from "@/domain/inteligencia/agendador";
import { classificar, ROTULO_NIVEL } from "@/domain/inteligencia/dominio";
import { compor } from "@/domain/inteligencia/simulado";
import { montarRota } from "@/domain/inteligencia/rota";
import { calcularProntidao } from "@/domain/inteligencia/prontidao";
import { IniciarDiagnostico } from "@/components/inteligencia/diagnostico";

export const metadata = { title: "Evolução e prontidão" };
export const dynamic = "force-dynamic";

const h = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);

export default async function DesempenhoPage() {
  const user = await requireUser("/meu-plano-de-estudo/desempenho");
  const hoje = brDay().day;
  const [plano, logs, totalTopicos, versoes, diag, diasProva] = await Promise.all([resumoDoPlano(user.id), carregarLogs(user.id, somaDias(hoje, -365)), topicosDoPlano(user.id), historicoVersoes(user.id), diagnosticoDoPlano(user.id).catch(() => null), diasParaProvaDoAluno(user.id).catch(() => null)]);
  if (!plano) {
    return (
      <div className="ip-card" data-testid="evolucao-vazia"><p className="ip-tit" style={{ fontSize: 18 }}>Ainda não há dados de evolução.</p><p className="ip-p">Gere o seu cronograma e conclua atividades: o painel é calculado só com o que você registrar.</p><div style={{ marginTop: 14 }}><Link href="/meu-plano-de-estudo/cronograma" className="ip-btn">Gerar cronograma</Link></div></div>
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
    <>
      <div className="ip-top" style={{ padding: "0 4px" }}>
        <h1 className="ip-h1">Evolução e prontidão</h1>
        <p className="ip-sub">{plano.contest}. Tudo aqui vem do que você registrou nas atividades.</p>
      </div>

      {criticas.length > 0 && <div className="ip-aten" role="alert"><AlertTriangle aria-hidden /><div><b>Atenção: {criticas.length === 1 ? "1 disciplina crítica" : `${criticas.length} disciplinas críticas`}</b><span>{criticas.map((c) => c.nome).join(", ")}. Priorize a revisão e as questões nelas.</span></div></div>}

      <section className="ip-card" aria-label="Índice de prontidão" data-testid="prontidao">
        <p className="ip-card-t">Índice de prontidão para a prova</p>
        {pr.indice === null ? (
          <p className="ip-p">Ainda não há dados suficientes para calcular. Registre pelo menos 30 questões nas atividades concluídas e o índice aparece.</p>
        ) : (
          <div className="ip-gauge" style={{ marginTop: 12 }}>
            <div className="ip-arc" role="img" aria-label={`Prontidão ${pr.indice} de 100`}>
              <svg viewBox="0 0 120 120" aria-hidden>
                <defs><linearGradient id="ip-g2" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a5a" /><stop offset="1" stopColor="#ff3b46" /></linearGradient></defs>
                <circle className="t" cx="60" cy="60" r="50" pathLength={100} />
                <circle className="v" cx="60" cy="60" r="50" pathLength={100} strokeDasharray={`${Math.max(1, pr.indice * 0.75)} 100`} />
              </svg>
              <b>{pr.indice}<small>de 100</small></b>
            </div>
            <p className="ip-mini" style={{ margin: 0 }}>Confiança {pr.confianca === "razoavel" ? "razoável" : "baixa"}. É um indicador do seu preparo, não uma previsão de aprovação.</p>
          </div>
        )}
        <ul className="ip-comp">
          {pr.componentes.map((c) => (
            <li key={c.id}>
              <div className="r"><span>{c.nome}</span><span>{c.valor === null ? "sem dados" : `${c.valor}%`}</span></div>
              <div className="ip-cap"><span style={{ width: `${c.valor ?? 0}%` }} /></div>
              <p>{c.detalhe}</p>
            </li>
          ))}
        </ul>
        {pr.melhorar.length > 0 && <div className="ip-prox"><b>O que ainda precisa melhorar</b><ul style={{ margin: "6px 0 0", paddingLeft: 18, fontWeight: 500, color: "#b9bdc9" }}>{pr.melhorar.map((m) => <li key={m}>{m}</li>)}</ul></div>}
      </section>

      <section className="ip-card" aria-label="Rota da Aprovação" data-testid="rota">
        <p className="ip-card-t">Rota da Aprovação</p>
        <p className="ip-p">{rota.diasParaProva !== null ? `Faltam ${rota.diasParaProva} dias para a prova. ` : "Data da prova ainda não conhecida: a fase vem do seu progresso. "}A rota mostra onde você está, não garante resultado.</p>
        <ol className="ip-rota">
          {rota.fases.map((f, i) => (
            <li key={f.id} className="ip-fase" data-e={f.estado} aria-current={f.estado === "atual" ? "step" : undefined}>
              <span className="n">{f.estado === "concluida" ? "✓" : i + 1}</span>
              <p className="t" style={{ marginTop: 0 }}><span>{f.nome}</span><em>{f.estado === "atual" ? "Você está aqui" : f.estado === "concluida" ? "Etapa passada" : "Próxima"}</em></p>
              <p>{f.objetivo}</p>
              <ul>{f.criterios.map((c) => <li key={c.texto}>{c.ok === null ? "○" : c.ok ? "✓" : "✗"} {c.texto}{c.ok === null ? " (sem dados)" : ""}</li>)}</ul>
            </li>
          ))}
        </ol>
        <p className="ip-prox">Próximo passo: {rota.proximoPasso}</p>
      </section>

      {diag && (
        <section className="ip-card" aria-label="Diagnóstico inicial" data-testid="diagnostico">
          <p className="ip-card-t">Diagnóstico inicial</p>
          <p className="ip-p">Responda questões reais da plataforma das disciplinas do seu edital. O nível de cada disciplina só aparece com 10 ou mais questões respondidas.</p>
          <ul className="ip-lista" style={{ marginTop: 12 }}>{diag.disciplinas.map((d) => (
            <li key={d.nome} className="ip-bx"><span style={{ minWidth: 0 }}><strong>{d.nome}</strong><small>{d.subjectId ? `${d.disponiveis} questões na plataforma` : "sem questões na plataforma"} · {d.valid} respondidas</small></span><span className="ip-nivel" data-n={d.nivel}>{ROTULO_NIVEL[d.nivel]}</span></li>
          ))}</ul>
          {diag.disciplinas.some((d) => d.disponiveis > 0) ? <IniciarDiagnostico rotulo={diag.disciplinas.some((d) => d.valid > 0) ? "Continuar diagnóstico" : "Começar diagnóstico"} /> : <p className="ip-mini">Ainda não há questões publicadas para essas disciplinas.</p>}
        </section>
      )}

      {simulado.length > 0 && (
        <section className="ip-card" aria-label="Simulado estratégico" data-testid="simulado">
          <p className="ip-card-t">Simulado estratégico</p>
          <p className="ip-p">Sugestão de 20 questões, com mais peso onde o edital cobra mais e onde você está mais fraco:</p>
          <ul className="ip-lista" style={{ marginTop: 12 }}>{simulado.map((c) => <li key={c.nome} className="ip-bx"><span style={{ minWidth: 0 }}><strong>{c.nome}</strong><small>{c.motivo}</small></span><b style={{ fontSize: 22, fontVariantNumeric: "tabular-nums", color: "#fff" }}>{c.questoes}</b></li>)}</ul>
          <p className="ip-mini">O caderno abre com essas disciplinas; faça a quantidade sugerida de cada uma. Ele ainda não tem cronômetro nem contagem automática: cronometre por fora e registre as respostas normalmente.</p>
          <IniciarDiagnostico rotulo="Abrir simulado estratégico" tipo="simulado" />
        </section>
      )}

      <section className="ip-card" aria-label="Horas por semana">
        <p className="ip-card-t">Horas por semana</p>
        <p className="ip-p">Esta semana: <b style={{ color: "#fff" }}>{h(atual.feito)}</b> de {h(atual.planejado)} planejadas{dm === null ? "." : ` (${dm >= 0 ? "+" : ""}${dm}% sobre a semana anterior).`}</p>
        <div className="ip-barras" role="img" aria-label="Minutos planejados e estudados nas últimas 6 semanas">
          {porSemana.map((s, i) => (
            <div key={s.ini}>
              <div className="p"><i style={{ height: `${(s.planejado / max) * 100}%`, animationDelay: `${i * 70}ms` }} /><i style={{ height: `${(s.feito / max) * 100}%`, animationDelay: `${i * 70 + 80}ms` }} /></div>
              <span>{s.ini.slice(8, 10)}/{s.ini.slice(5, 7)}</span>
            </div>
          ))}
        </div>
        <p className="ip-leg"><span><b />planejado</span><span><b className="r" />estudado</span></p>
        <p className="ip-p">Questões na semana: <b style={{ color: "#fff" }}>{atual.questoes}</b>{atual.questoes ? ` · ${Math.round((atual.acertos / atual.questoes) * 100)}% de acertos` : ""}{ant.questoes ? ` (anterior: ${Math.round((ant.acertos / ant.questoes) * 100)}%)` : ""}.</p>
      </section>

      <section className="ip-card" aria-label="Domínio por disciplina">
        <p className="ip-card-t">Domínio por disciplina</p>
        {disciplinas.length === 0 ? <p className="ip-p">Sem questões registradas ainda. Ao concluir atividades de questões, informe os acertos.</p> : (
          <ul className="ip-lista" style={{ marginTop: 12 }}>{disciplinas.map((d) => (
            <li key={d.nome} className="ip-bx"><span style={{ minWidth: 0 }}><strong>{d.nome}</strong><small>{d.correct} de {d.valid} questões{d.pct !== null ? ` · ${d.pct}%` : ""}</small></span><span className="ip-nivel" data-n={d.nivel}>{ROTULO_NIVEL[d.nivel]}</span></li>
          ))}</ul>
        )}
        {criticas.length > 0 && <p className="ip-erro">Disciplinas críticas ou básicas: {criticas.map((c) => c.nome).join(", ")}.</p>}
        <p className="ip-mini">Abaixo de 10 questões por disciplina o resultado é “não diagnosticado”; “avançado” e “consolidado” exigem 25 ou mais.</p>
      </section>

      <section className="ip-card" aria-label="Histórico de versões do plano">
        <p className="ip-card-t">Versões do plano</p>
        <ul className="ip-ver">
          {versoes.map((v) => (
            <li key={v.version}><b>v{v.version}{v.active ? " · ativa" : ""}</b> · {new Date(v.criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })}<div>{v.motivo ?? "Plano gerado ou refeito por você."}</div>{v.mudancas.length > 0 && <ul>{v.mudancas.map((m) => <li key={m}>{m}</li>)}</ul>}</li>
          ))}
        </ul>
      </section>
    </>
  );
}
