import { describe, expect, it } from "vitest";
import { enunciadosDaAula, exercicioDoEnunciado, TODOS_ENUNCIADOS } from "./enunciados-matematica";
import { montarEsqueleto } from "./quadro-esqueleto";
import type { Medidor } from "./quadro-motor";

const med: Medidor = () => ({ asc: 0.7, desc: 0, w: 0.6 });

/** As 36 aulas de Matemática publicadas no catálogo (títulos reais). */
const AULAS = [
  "Números naturais, inteiros, racionais, irracionais e reais", "Representação dos números na forma fracionária e decimal", "Operações fundamentais: adição, subtração, multiplicação e divisão",
  "Propriedades das operações: comutativa, associativa, distributiva e elemento neutro", "Potenciação e radiciação", "Expressões numéricas e operações com números reais",
  "Comparação, ordenação e representação dos números na reta numérica", "Múltiplos e divisores de números naturais", "Critérios de divisibilidade", "Números primos e decomposição em fatores primos",
  "Máximo Divisor Comum (MDC)", "Mínimo Múltiplo Comum (MMC)", "Conceito, representação e classificação de frações", "Frações equivalentes, simplificação e comparação",
  "Operações com frações: adição, subtração, multiplicação e divisão", "Conversão entre frações e números decimais", "Operações com números decimais", "Problemas envolvendo frações e números decimais",
  "Conceito de razão e proporção", "Propriedades das proporções", "Grandezas diretamente e inversamente proporcionais", "Divisão proporcional", "Taxas de variação de grandezas", "Regra de três simples",
  "Regra de três composta", "Aplicações práticas de razão, proporção e proporcionalidade", "Conceito e cálculo de porcentagem", "Aumentos e descontos percentuais", "Variações percentuais sucessivas",
  "Porcentagem aplicada à resolução de problemas", "Juros simples", "Juros compostos", "Capital, taxa, tempo e montante", "Aplicações de juros em situações-problema",
];

describe("enunciados de Matemática", () => {
  it("toda aula de Matemática do catálogo tem enunciado", () => {
    for (const a of AULAS) expect(enunciadosDaAula(a).length, a).toBeGreaterThan(0);
  });
  it("MMC abre com o enunciado da UPE 2017 e a resposta é 9 minutos", () => {
    const e = enunciadosDaAula("Mínimo Múltiplo Comum (MMC)")[0]!;
    expect(e.fonte).toBe("UPE 2017");
    expect(e.texto).toContain("pisca-pisca");
    expect(e.resposta).toContain("9 minutos");
  });
  it("cada enunciado: números válidos, a conta monta e a resposta bate com o enunciado", () => {
    const falhas: string[] = [];
    for (const e of TODOS_ENUNCIADOS) {
      const ex = exercicioDoEnunciado(e);
      expect(ex, e.texto).not.toBeNull();
      if (!ex) continue;
      const q = montarEsqueleto(e.tipo, ex, 360, med, 340);
      if (!q.resposta.includes(e.confere)) falhas.push(`${e.tipo} ${e.entrada}: "${q.resposta}" não contém "${e.confere}"`);
      expect(q.passos.length, e.texto).toBeGreaterThan(0);
    }
    expect(falhas).toEqual([]);
  });
});
