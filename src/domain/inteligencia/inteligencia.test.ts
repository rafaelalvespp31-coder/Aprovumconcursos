import { describe, expect, it } from "vitest";
import { classificar, prioridade, urgencia } from "./dominio";
import { normalizarJanelas, resumoSemanal, paraMin, type Disponibilidade } from "./disponibilidade";
import { diaDaSemana, gerarCronograma, type TopicoEntrada } from "./agendador";

const topicos = (n = 12, f?: (i: number) => Partial<TopicoEntrada>): TopicoEntrada[] =>
  Array.from({ length: n }, (_, i) => ({ disciplina: ["Português", "Direito Penal", "Constitucional"][i % 3]!, topico: `Assunto ${i + 1}`, pesoDisciplina: 50, valid: 0, correct: 0, ...f?.(i) }));
const disp = (janelas: Array<[number, string, string]>): Disponibilidade => ({ windows: janelas.map(([weekday, start, end]) => ({ weekday, start, end })), blockMin: 50, breakMin: 10 });
const semana10h = disp([[1, "19:00", "21:00"], [2, "19:00", "21:00"], [4, "19:00", "21:00"], [6, "08:00", "12:00"]]);
const semana40h = disp([1, 2, 3, 4, 5].map((d) => [d, "18:00", "22:00"] as [number, string, string]).concat([[6, "08:00", "14:00"], [0, "08:00", "14:00"]]));
const HOJE = "2026-12-07"; // segunda

describe("diagnóstico", () => {
  it("poucas questões nunca viram domínio", () => {
    expect(classificar(5, 5).nivel).toBe("nao_diagnosticado");
    expect(classificar(12, 12).nivel).toBe("intermediario");
    expect(classificar(20, 20).nivel).toBe("intermediario"); // < 25 questões: no máximo intermediário
    expect(classificar(40, 38).nivel).toBe("consolidado");
    expect(classificar(40, 10).nivel).toBe("critico");
    expect(classificar(40, 20).nivel).toBe("basico");
  });
  it("prioridade ignora fatores sem dado e renormaliza", () => {
    expect(prioridade({ peso: 100, deficit: 100 })).toBe(100);
    expect(prioridade({})).toBe(0);
    expect(prioridade({ deficit: 80, urgencia: 40 })).toBeGreaterThan(prioridade({ deficit: 40, urgencia: 40 }));
    expect(urgencia(null)).toBeUndefined();
    expect(urgencia(10)).toBe(100);
  });
});

describe("disponibilidade", () => {
  it("valida, junta sobreposições e calcula horas líquidas", () => {
    const { ok, erros } = normalizarJanelas([{ weekday: 1, start: "19:00", end: "20:00" }, { weekday: 1, start: "19:30", end: "22:00" }, { weekday: 2, start: "22:00", end: "21:00" }]);
    expect(ok).toEqual([{ weekday: 1, start: 1140, end: 1320 }]);
    expect(erros).toHaveLength(1);
    const r = resumoSemanal(semana10h);
    expect(r.brutoMin).toBe(10 * 60);
    expect(r.liquidoMin).toBeLessThan(r.brutoMin);
    expect(paraMin("25:00")).toBeNull();
  });
});

describe("cronograma", () => {
  const dentro = (r: ReturnType<typeof gerarCronograma>, d: Disponibilidade) => {
    const { ok } = normalizarJanelas(d.windows);
    return r.atividades.every((a) => ok.some((j) => j.weekday === diaDaSemana(a.day) && a.startMin >= j.start && a.endMin <= j.end));
  };
  it("sem disponibilidade ou sem tópicos não inventa nada", () => {
    expect(gerarCronograma({ hoje: HOJE, dias: 7, disp: disp([]), topicos: topicos(), diasParaProva: null }).atividades).toHaveLength(0);
    expect(gerarCronograma({ hoje: HOJE, dias: 7, disp: semana10h, topicos: [], diasParaProva: null }).atividades).toHaveLength(0);
  });
  it("T1/T2: 10h e 40h por semana cabem nas janelas, sem sobreposição", () => {
    for (const d of [semana10h, semana40h]) {
      const r = gerarCronograma({ hoje: HOJE, dias: 14, disp: d, topicos: topicos(40), diasParaProva: null });
      expect(r.atividades.length).toBeGreaterThan(0);
      expect(dentro(r, d)).toBe(true);
      const porDia = new Map<string, typeof r.atividades>();
      r.atividades.forEach((a) => porDia.set(a.day, [...(porDia.get(a.day) ?? []), a]));
      for (const lista of porDia.values()) {
        const o = [...lista].sort((a, b) => a.startMin - b.startMin);
        o.slice(1).forEach((a, i) => expect(a.startMin).toBeGreaterThanOrEqual(o[i]!.endMin));
      }
    }
    const a = gerarCronograma({ hoje: HOJE, dias: 7, disp: semana10h, topicos: topicos(40), diasParaProva: null }).atividades.reduce((s, x) => s + x.endMin - x.startMin, 0);
    const b = gerarCronograma({ hoje: HOJE, dias: 7, disp: semana40h, topicos: topicos(40), diasParaProva: null }).atividades.reduce((s, x) => s + x.endMin - x.startMin, 0);
    expect(b).toBeGreaterThan(a * 2);
  });
  it("T3: assunto crítico vem antes de assunto dominado", () => {
    const t = topicos(6, (i) => (i === 4 ? { valid: 40, correct: 8 } : i === 0 ? { valid: 40, correct: 38 } : {}));
    const r = gerarCronograma({ hoje: HOJE, dias: 14, disp: semana40h, topicos: t, diasParaProva: null });
    const pos = (nome: string) => r.atividades.findIndex((a) => a.topic === nome);
    expect(pos("Assunto 5")).toBeLessThan(pos("Assunto 1"));
  });
  it("T4: assunto consolidado recebe manutenção (questões), não teoria", () => {
    const t = topicos(3, () => ({ valid: 50, correct: 48 }));
    const r = gerarCronograma({ hoje: HOJE, dias: 7, disp: semana40h, topicos: t, diasParaProva: null });
    expect(r.atividades.some((a) => a.kind === "teoria")).toBe(false);
    expect(r.atividades.every((a) => a.kind !== "questoes" || /Manutenção|Resolver/.test(a.goal))).toBe(true);
  });
  it("T6: prova em 30 dias tem simulado e avisa reta final", () => {
    const r = gerarCronograma({ hoje: HOJE, dias: 14, disp: semana40h, topicos: topicos(20), diasParaProva: 30 });
    expect(r.atividades.some((a) => a.kind === "simulado")).toBe(true);
    expect(r.avisos.join(" ")).toMatch(/reta final/);
  });
  it("T7: sem diagnóstico marca prioridade provisória", () => {
    const r = gerarCronograma({ hoje: HOJE, dias: 7, disp: semana10h, topicos: topicos(6), diasParaProva: null });
    expect(r.prioridades.every((p) => p.provisorio)).toBe(true);
    expect(r.avisos.join(" ")).toMatch(/provisória/);
  });
  it("revisões D1/D7 entram no cronograma e respeitam o limite", () => {
    const r = gerarCronograma({ hoje: HOJE, dias: 21, disp: semana40h, topicos: topicos(9), diasParaProva: null });
    const rev = r.atividades.filter((a) => a.kind === "revisao");
    expect(rev.length).toBeGreaterThan(0);
    expect(new Set(rev.map((a) => a.reviewStep))).toContain(1);
    expect(new Set(rev.map((a) => a.reviewStep))).toContain(7);
    for (const dia of new Set(r.atividades.map((a) => a.day))) {
      const doDia = r.atividades.filter((a) => a.day === dia);
      expect(doDia.filter((a) => a.kind === "revisao").length).toBeLessThanOrEqual(Math.max(1, Math.ceil(doDia.length * 0.5)));
    }
  });
  it("T9: dois alunos do mesmo concurso, perfis diferentes, cronogramas diferentes", () => {
    const base = topicos(10);
    const a = gerarCronograma({ hoje: HOJE, dias: 14, disp: semana10h, topicos: base.map((t, i) => (i < 3 ? { ...t, valid: 40, correct: 8 } : t)), diasParaProva: null });
    const b = gerarCronograma({ hoje: HOJE, dias: 14, disp: semana40h, topicos: base.map((t, i) => (i > 6 ? { ...t, valid: 40, correct: 8 } : t)), diasParaProva: null });
    expect(JSON.stringify(a.atividades.slice(0, 6))).not.toBe(JSON.stringify(b.atividades.slice(0, 6)));
  });
  it("T8: não passa por cima de horário ocupado (decisão manual)", () => {
    const r = gerarCronograma({ hoje: HOJE, dias: 7, disp: semana40h, topicos: topicos(10), diasParaProva: null, ocupados: { [HOJE]: [{ start: 18 * 60 + 30, end: 20 * 60 }] } });
    expect(r.atividades.filter((a) => a.day === HOJE).every((a) => a.endMin <= 18 * 60 + 30 || a.startMin >= 20 * 60)).toBe(true);
  });
});

import { analisarExecucao, evidenciaPorTopico, type LogAtividade } from "./adaptacao";
import { calcularProntidao } from "./prontidao";

const log = (o: Partial<LogAtividade>): LogAtividade => ({ day: "2026-12-05", kind: "questoes", subject: "Português", topic: "Crase", status: "concluido", plannedMin: 30, actualMin: 30, questions: 10, correct: 8, difficulty: "nenhuma", ...o });

describe("replanejamento adaptativo", () => {
  it("A: dificuldade registrada gera sugestão de reforço, com explicação completa", () => {
    const s = analisarExecucao([log({ difficulty: "alta" })], "2026-12-08");
    expect(s).toHaveLength(1);
    expect(s[0]!.cenario).toBe("dificuldade");
    expect(s[0]!.oQueMudou.length).toBeGreaterThan(0);
    expect(s[0]!.porQue).toBeTruthy();
    expect(s[0]!.beneficio).toBeTruthy();
    expect(s[0]!.ajustes.reforcar).toEqual(["Português|Crase"]);
  });
  it("A: aproveitamento baixo com 10+ questões também reforça; com poucas questões, não", () => {
    expect(analisarExecucao([log({ questions: 10, correct: 5 })], "2026-12-08")[0]?.cenario).toBe("dificuldade");
    expect(analisarExecucao([log({ questions: 4, correct: 1 })], "2026-12-08")).toHaveLength(0);
  });
  it("B: alto desempenho consistente alivia; amostra pequena não", () => {
    const fortes = [log({ questions: 12, correct: 11 }), log({ day: "2026-12-06", questions: 12, correct: 11 })];
    expect(analisarExecucao(fortes, "2026-12-08")[0]?.cenario).toBe("alto_desempenho");
    expect(analisarExecucao([log({ questions: 5, correct: 5 }), log({ day: "2026-12-06", questions: 5, correct: 5 })], "2026-12-08")).toHaveLength(0);
  });
  it("C: 3+ atividades atrasadas sugerem redistribuir (T5)", () => {
    const at = [1, 2, 3].map((i) => log({ day: `2026-12-0${i + 2}`, status: "pendente", questions: 0, correct: null, topic: `T${i}` }));
    const s = analisarExecucao(at, "2026-12-08");
    expect(s.find((x) => x.cenario === "atraso")?.ajustes.redistribuir).toBe(true);
    expect(analisarExecucao(at.slice(0, 2), "2026-12-08")).toHaveLength(0);
  });
  it("evidência por assunto soma questões e acertos registrados", () => {
    const m = evidenciaPorTopico([log({}), log({ questions: 20, correct: 10 })]);
    expect(m.get("Português|Crase")).toMatchObject({ valid: 30, correct: 18 });
  });
  it("reforço sobe a prioridade e antecipa revisões; alívio vira manutenção", () => {
    const t = topicos(6, () => ({ valid: 30, correct: 24 }));
    const base = gerarCronograma({ hoje: HOJE, dias: 21, disp: semana40h, topicos: t, diasParaProva: null });
    const ref = gerarCronograma({ hoje: HOJE, dias: 21, disp: semana40h, topicos: t, diasParaProva: null, reforcar: ["Constitucional|Assunto 3"] });
    const idx = (r: typeof base) => r.atividades.findIndex((a) => a.topic === "Assunto 3");
    expect(idx(ref)).toBeLessThanOrEqual(idx(base));
    expect(ref.atividades.some((a) => a.kind === "revisao" && a.topic === "Assunto 3" && a.reviewStep === 3)).toBe(true);
    const ali = gerarCronograma({ hoje: HOJE, dias: 21, disp: semana40h, topicos: t, diasParaProva: null, aliviar: ["Português|Assunto 1"] });
    expect(ali.atividades.some((a) => a.topic === "Assunto 1" && a.kind === "teoria")).toBe(false);
  });
});

describe("índice de prontidão", () => {
  const base = { topicosTotal: 100, topicosComTeoria: 40, questoes: 200, acertos: 140, minutosPlanejados: 1200, minutosFeitos: 960, diasPlanejados: 14, diasComEstudo: 10, revisaoQuestoes: 60, revisaoAcertos: 42, simuladoQuestoes: 40, simuladoAcertos: 28 };
  it("com dados suficientes calcula e lista o que melhorar", () => {
    const p = calcularProntidao(base);
    expect(p.indice).toBeGreaterThan(0);
    expect(p.confianca).toBe("razoavel");
    expect(p.melhorar.some((m) => m.startsWith("Cobertura"))).toBe(true);
  });
  it("T7: sem questões suficientes não afirma prontidão", () => {
    const p = calcularProntidao({ ...base, questoes: 12, acertos: 12 });
    expect(p.indice).toBeNull();
    expect(p.confianca).toBe("insuficiente");
  });
  it("componente sem dado sai da conta", () => {
    const p = calcularProntidao({ ...base, simuladoQuestoes: 0, simuladoAcertos: 0 });
    expect(p.componentes.find((c) => c.id === "simulados")?.valor).toBeNull();
    expect(p.indice).not.toBeNull();
  });
});

import { resumirErros, type ErroReg } from "./erros";
describe("caderno de erros", () => {
  const e = (o: Partial<ErroReg>): ErroReg => ({ id: "x", day: "2026-12-01", subject: "Português", topic: "Crase", tipo: "conteudo", anotacao: "", resolvido: false, ...o });
  it("resume por tipo e marca recorrência só com 3+ abertos", () => {
    const r = resumirErros([e({}), e({}), e({ tipo: "chute" }), e({ resolvido: true }), e({ topic: "Vírgula" })]);
    expect(r).toMatchObject({ abertos: 4, resolvidos: 1 });
    expect(r.recorrentes).toEqual([{ subject: "Português", topic: "Crase", n: 3 }]);
  });
  it("erros recorrentes viram sugestão de reforço", () => {
    const s = analisarExecucao([], "2026-12-08", [{ subject: "Português", topic: "Crase" }]);
    expect(s[0]?.cenario).toBe("dificuldade");
    expect(s[0]?.ajustes.reforcar).toEqual(["Português|Crase"]);
  });
});

import { montarRota } from "./rota";
describe("rota da aprovação", () => {
  const base = { diasParaProva: null, cobertura: 30, dominio: null, questoes: 0, criticas: 0, simuladoQuestoes: 0 };
  it("começa na base e avança por cobertura", () => {
    expect(montarRota(base).atual).toBe("base");
    expect(montarRota({ ...base, cobertura: 75 }).atual).toBe("consolidacao");
  });
  it("reta final por data da prova, independentemente do progresso", () => {
    const r = montarRota({ ...base, diasParaProva: 20 });
    expect(r.atual).toBe("reta_final");
    expect(r.fases.map((f) => f.estado)).toEqual(["concluida", "concluida", "atual"]);
  });
  it("sem dados, critérios ficam indeterminados (null), nunca falso positivo", () => {
    const r = montarRota({ ...base, cobertura: null });
    expect(r.fases[0]!.criterios[0]!.ok).toBeNull();
    expect(r.fases[2]!.criterios[0]!.ok).toBeNull();
  });
});

import { montarContexto, RespostaAssistenteSchema } from "./assistente";
describe("assistente do plano", () => {
  const f = { concurso: "PP-MG", versao: 3, diasParaProva: null, hoje: [{ hora: "19:00", tipo: "Teoria", disciplina: "Português", assunto: "Crase", status: "pendente" }], proximosDias: 12, niveis: [{ disciplina: "Português", nivel: "Crítico", respondidas: 14 }], sugestoesPendentes: [], errosAbertos: 2, errosRecorrentes: [], prontidao: null };
  it("contexto declara o que não se sabe e não vaza ids", () => {
    const t = montarContexto(f);
    expect(t).toContain("Data da prova: desconhecida");
    expect(t).toContain("ainda sem dados suficientes");
    expect(t).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}/);
  });
  it("contexto é limitado em tamanho", () => {
    expect(montarContexto({ ...f, hoje: Array(500).fill(f.hoje[0]!), niveis: Array(500).fill(f.niveis[0]!) }).length).toBeLessThanOrEqual(3500);
  });
  it("resposta exige texto e limita sugestões", () => {
    expect(RespostaAssistenteSchema.safeParse({ resposta: "" }).success).toBe(false);
    expect(RespostaAssistenteSchema.safeParse({ resposta: "ok", sugestoes: ["a", "b", "c", "d"] }).success).toBe(false);
  });
});

import { compor } from "./simulado";
describe("simulado estratégico", () => {
  const d = (nome: string, peso: number, valid: number, correct: number, disponiveis: number) => ({ nome, peso, valid, correct, disponiveis });
  it("soma exatamente o total e dá mais questões a disciplina fraca e pesada", () => {
    const r = compor([d("A", 100, 30, 12, 50), d("B", 100, 30, 28, 50), d("C", 20, 0, 0, 50)], 20);
    expect(r.reduce((s, x) => s + x.questoes, 0)).toBe(20);
    expect(r.find((x) => x.nome === "A")!.questoes).toBeGreaterThan(r.find((x) => x.nome === "B")!.questoes);
  });
  it("respeita o que existe no banco e ignora disciplina sem questões", () => {
    const r = compor([d("A", 100, 0, 0, 3), d("B", 100, 0, 0, 0)], 20);
    expect(r).toEqual([{ nome: "A", questoes: 3, motivo: "ainda sem diagnóstico" }]);
  });
  it("sem questões disponíveis não monta nada", () => expect(compor([d("A", 50, 0, 0, 0)], 20)).toEqual([]));
});

describe("rodízio entre disciplinas", () => {
  const DISC = ["Português", "Matemática", "Informática", "Constitucional", "Administrativo", "Penal", "Processo Penal", "Humanos"];
  const base = Array.from({ length: 48 }, (_, i) => ({ disciplina: DISC[i % 8]!, topico: `T${i + 1}`, pesoDisciplina: i % 8 === 0 || i % 8 === 5 ? 100 : 40, valid: 0, correct: 0 }));
  const tresHoras = disp([1, 2, 3, 4, 5].map((d) => [d, "18:00", "21:00"] as [number, string, string]));
  const r = gerarCronograma({ hoje: HOJE, dias: 14, disp: tresHoras, topicos: base, diasParaProva: null });
  const porDia = new Map<string, string[]>();
  for (const a of r.atividades) porDia.set(a.day, [...(porDia.get(a.day) ?? []), a.subject]);

  it("cada dia mistura várias disciplinas e não repete a mesma no dia", () => {
    for (const [, subs] of porDia) {
      expect(new Set(subs).size).toBe(subs.length);
      expect(subs.length).toBeGreaterThanOrEqual(3);
    }
  });
  it("todas as disciplinas aparecem em cada semana de estudo", () => {
    const sem1 = new Set(r.atividades.filter((a) => a.day < "2026-12-14").map((a) => a.subject));
    expect(sem1.size).toBe(8);
  });
  it("disciplinas de maior prioridade aparecem mais, sem excluir as outras", () => {
    const n = (d: string) => r.atividades.filter((a) => a.subject === d).length;
    expect(n("Português")).toBeGreaterThanOrEqual(n("Humanos"));
    expect(n("Humanos")).toBeGreaterThan(0);
  });
});
