import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { lerAnalise } from "./analise";
import { validarImportacao } from "./importacao";

const txt = readFileSync(new URL("./__fixtures__/raiox-pcmg.txt", import.meta.url), "utf8");

describe("modelo CADASTRAR RAIO-X (PCMG real)", () => {
  it("importação lê 12 disciplinas", () => {
    const v = validarImportacao(txt);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.resumo.materias).toBe(12);
  });
  it("análise: 12 disciplinas, 70 questões, 30h, sem avisos", () => {
    const a = lerAnalise(txt);
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.resumo).toMatchObject({ disciplinas: 12, questoes: 70, horas: 30, grupos: 5 });
    expect(a.avisos).toEqual([]);
    expect(a.analise.disciplinas[3]!.bloco).toBe("CONHECIMENTOS BÁSICOS");
  });
});
