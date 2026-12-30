import { describe, expect, it } from "vitest";
import { aulasPorAssunto, missaoDaRotina, missaoDoPlano, painelDoEstudo } from "./meu-estudo";

const aula = (id: string, trail_id: string, sort_order: number) => ({ id, trail_id, title: `Aula ${id}`, sort_order, estimated_minutes: 20 });
const prog = (lesson_id: string, levels_passed: number, passed_at: string | null = null, state = "em_andamento", lida = true) => ({ lesson_id, state, levels_passed, reading_completed_at: lida ? "2026-12-01T00:00:00Z" : null, passed_at });

describe("Meu Estudo", () => {
  it("põe as aulas em ordem dentro do assunto, com andamento e trava reais", () => {
    const r = aulasPorAssunto([aula("b", "t1", 2), aula("a", "t1", 1), aula("c", "t2", 1)], [prog("a", 3, "2026-12-10T00:00:00Z", "dominada"), prog("b", 0, null, "nao_iniciada", false)]);
    expect(r.t1!.map((x) => [x.id, x.n, x.pct, x.feita, x.trancada])).toEqual([["a", 1, 100, true, false], ["b", 2, 0, false, true]]); expect(r.t2![0]!.trancada).toBe(true);
  });
  it("painel: geral, avanço do mês, hoje e precisão, sem contar estudo arquivado nem inventar número", () => {
    const p = painelDoEstudo({ ativos: new Set(["t1"]), aulas: [aula("a", "t1", 1), aula("b", "t1", 2), aula("c", "t1", 3), aula("x", "arquivado", 1)], progresso: [prog("a", 3, "2026-12-10T00:00:00Z"), prog("b", 3, "2026-11-10T00:00:00Z"), prog("x", 3, "2026-12-10T00:00:00Z")], inicioDoMes: "2026-12-01T03:00:00Z", atividade: [{ correct: 2, wrong: 1 }, { correct: 5, wrong: 5 }], respondidas: 100, certas: 86, dias: 12 });
    expect(p).toEqual({ geral: 66.7, mes: 33.3, questoesHoje: 10, precisao: 86, dias: 12, serie: [3, 10] });
    expect(painelDoEstudo({ ativos: new Set(), aulas: [], progresso: [], inicioDoMes: "2026-12-01", atividade: [], respondidas: 0, certas: 0, dias: 0 })).toMatchObject({ geral: null, mes: 0, precisao: null, questoesHoje: 0 });
  });
  it("missão do cronograma: um texto por tipo, a conclusão vem do banco e o reprogramado sai", () => {
    const a = (id: string, kind: "teoria" | "questoes" | "revisao" | "simulado" | "erros", status = "pendente") => ({ id, kind, subject: "Processo Penal", topic: "Inquérito policial", questions: kind === "teoria" ? 0 : 30, startMin: 480, endMin: 510, status });
    expect(missaoDoPlano([a("1", "revisao", "concluido"), a("2", "questoes"), a("3", "teoria"), a("4", "erros"), a("5", "simulado"), a("6", "teoria", "reprogramado")]).map((x) => [x.titulo, x.medida, x.feito])).toEqual([["Revisar Inquérito policial", "30 min", true], ["Resolver 30 questões: Processo Penal", "30 min", false], ["Estudar Inquérito policial", "30 min", false], ["Revisar erros anteriores: Processo Penal", "30 min", false], ["Fazer mini simulado", "30 questões", false]]);
  });
  it("missão da rotina: a meta de questões se conclui sozinha e só entra o que existe", () => {
    const r = missaoDaRotina({ revisoes: 0, aula: { id: "l", titulo: "Fato típico", minutos: 15, feita: false }, questoesHoje: 20, metaQuestoes: 20, erros: 0, marcados: [] }); expect(r.map((x) => [x.id, x.feito])).toEqual([["aula", false], ["questoes", true]]);
    expect(missaoDaRotina({ revisoes: 2, aula: null, questoesHoje: 3, metaQuestoes: 10, erros: 4, marcados: ["erros"] }).map((x) => [x.id, x.medida, x.feito])).toEqual([["revisoes", "20 min", false], ["questoes", "3 de 10", false], ["erros", "4 erros", true]]);
  });
});
