import { describe, expect, it } from "vitest";
import { curto, naPagina, vaga } from "./camera";

describe("acervo: vagas das pastas", () => {
  it("a da frente é sempre a mais próxima e as vizinhas ficam uma de cada lado", () => {
    for (const n of [1, 2, 3, 5, 6, 12]) for (const g of [false, true]) { const v = Array.from({ length: n }, (_, i) => vaga(i, n, g)), f = v[0]!; expect(f.d).toBeCloseTo(7.9); v.slice(1).forEach((x) => expect(x.d).toBeGreaterThan(f.d + 2)); }
    expect(vaga(1, 5, false).x).toBeGreaterThan(0); expect(vaga(-1, 5, false).x).toBeLessThan(0); expect(vaga(4, 5, false)).toEqual(vaga(-1, 5, false));
  });
  it("com muitas pastas as que sobram ficam escondidas atrás, e a roda não dá salto", () => {
    expect(vaga(5, 12, false).e).toBeLessThan(0.05);
    for (const n of [3, 4, 5, 7, 9]) for (let q = 0; q < n; q += 0.02) { const a = vaga(q, n, false), b = vaga(q + 0.02, n, false); expect(Math.abs(a.x - b.x)).toBeLessThan(0.35); expect(Math.abs(a.d - b.d)).toBeLessThan(1.1); }
  });
  it("a pasta central pousa na base do cenário e o caminho é sempre o curto", () => { const p = naPagina(0, 0.355, 7.9); expect(p.y).toBeGreaterThan(885); expect(p.y).toBeLessThan(910); expect(curto(4, 5)).toBe(-1); expect(curto(-3, 5)).toBe(2); });
});
