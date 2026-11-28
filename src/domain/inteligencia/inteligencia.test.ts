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
    expect(new Set(rev.map((a) => a.reviewStep))).toContain(0);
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
