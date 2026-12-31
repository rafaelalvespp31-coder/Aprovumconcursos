import { describe, expect, it } from "vitest";
import { alturaDe, barrasEm, nivelDe, quadroDe } from "./painel";
import { summarizePerformance, type AttemptRecord } from "./performance";

const t = (q: string, correct: boolean, o: Partial<AttemptRecord> = {}): AttemptRecord => ({ questionId: q, correct, at: "2026-10-01T10:00:00Z", context: "", confidence: null, difficulty: 2, board: "FGV", subjectId: "m1", subjectTitle: "Ato", topic: "Atributos", lessonId: "l", lessonTitle: "L", statement: "S", ...o });
const s = summarizePerformance([t("a", false), t("a", true, { at: "2026-10-02T10:00:00Z" }), t("b", false), t("c", true, { subjectId: "m2", subjectTitle: "Poderes" })]);
const dias = Array.from({ length: 30 }, (_, i) => ({ day: `2026-10-${String(i + 1).padStart(2, "0")}`, correct: i === 29 ? 8 : 0, wrong: i === 29 ? 3 : i === 0 ? 1 : 0 }));

describe("painel do desempenho", () => {
  it("hoje usa a última tentativa e tudo usa todas", () => {
    expect(quadroDe(s, dias, "hoje").geral).toMatchObject({ numero: "67%", titulo: "2 de 3 questões certas", certas: 2, total: 3 });
    expect(quadroDe(s, dias, "tudo").geral).toMatchObject({ numero: "50%", certas: 2, total: 4 });
  });
  it("ritmo soma só o período escolhido e descreve cada dia", () => {
    expect(quadroDe(s, dias, "30").geral).toMatchObject({ numero: "12", certas: 8 }); const q = quadroDe(s, dias, "7"); expect(q.geral!.numero).toBe("11"); expect(q.itens).toHaveLength(7);
    expect(q.itens.at(-1)).toMatchObject({ titulo: "30 de outubro", apoio: "8 certas e 3 erradas" }); expect(q.itens[0]!.apoio).toBe("Nenhuma resposta neste dia");
  });
  it("matéria leva à prática dela; banca não tem filtro", () => { expect(quadroDe(s, dias, "materia").itens.map((i) => i.href)).toContain("/questoes?materia=m1"); expect(quadroDe(s, dias, "banca").itens[0]!.href).toBeUndefined(); });
  it("o vidro enche na proporção real e um dia com resposta nunca some", () => { expect(nivelDe(20, 40)).toBe(0.5); expect(nivelDe(0, 14)).toBe(0); expect(nivelDe(0, 0)).toBe(0); expect(alturaDe(1, 200, true)).toBeGreaterThan(0.1); expect(alturaDe(0, 200, true)).toBe(0); expect(alturaDe(3, 200, false)).toBe(1); });
  it("as barras cabem com qualquer quantidade e o escolhido está sempre à vista", () => {
    for (const w of [320, 390, 1200]) for (const n of [1, 2, 5, 13, 30, 90]) for (const f of [0, n >> 1, n - 1]) { const b = barrasEm(w, n, f); expect(b.x).toBeGreaterThanOrEqual(10); expect(b.x + (b.n - 1) * b.passo + b.largura).toBeLessThanOrEqual(w - 10); expect(f).toBeGreaterThanOrEqual(b.de); expect(f).toBeLessThan(b.de + b.n); }
  });
});
