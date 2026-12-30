import { describe, expect, it } from "vitest";
import { PASSOS, RI, tabela, tracar } from "./traco";

const volta = (x: number) => tracar(x).saidas.reduce((a, q) => a + q.peso, 0);
describe("luz no tubo oco de cristal", () => {
  it("nunca devolve mais luz do que entrou", () => { for (let i = 1; i < 80; i++) { const s = tracar(i / 80).passa + volta(i / 80); expect(s).toBeGreaterThan(0.2); expect(s).toBeLessThanOrEqual(1.0001); } });
  it("no eixo a página atravessa; na parede o vidro devolve o estúdio", () => { expect(tracar(0.95).passa).toBeGreaterThan(0.75); expect(Math.max(...Array.from({ length: 16 }, (_, i) => volta(0.01 + (i / 16) * (1 - RI))))).toBeGreaterThan(0.6); });
  it("a tabela tem quatro linhas", () => expect(tabela()).toHaveLength(PASSOS * 16));
});
