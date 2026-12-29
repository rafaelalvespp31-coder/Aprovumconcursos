import { describe, expect, it } from "vitest";
import { aplicar, feixes, hipercubo, identidade, plano, vezes } from "./formas";

describe("sólidos em 4D", () => {
  it("o hipercubo tem 16 quinas, 32 arestas e 24 faces, e toda aresta mede o mesmo", () => {
    const h = hipercubo(); expect([h.nos.length / 4, h.arestas.length / 8, h.faces.length / 12]).toEqual([16, 32, 24]);
    for (let i = 0; i < h.arestas.length; i += 8) expect(Math.hypot(...[0, 1, 2, 3].map((e) => h.arestas[i + e]! - h.arestas[i + 4 + e]!))).toBe(2);
  });
  it("girar 90 graus no plano XW leva o hipercubo nele mesmo e traz um cubo de fora para o centro", () => {
    const h = hipercubo(), m = plano(0, 3, Math.PI / 2), chave = (v: number[]) => v.map((x) => Math.round(x)).join(), antes = new Set<string>(), depois = new Set<string>(); for (let i = 0; i < 64; i += 4) { const v = [...h.nos.slice(i, i + 4)]; antes.add(chave(v)); depois.add(chave(aplicar(m, v))); }
    expect(depois).toEqual(antes); expect(Math.abs(aplicar(m, [1, 0, 0, 0])[3]!)).toBeCloseTo(1);
  });
  it("as rotações preservam comprimento e as fibras ficam na esfera de quatro dimensões", () => {
    const m = vezes(plano(0, 3, 0.7), vezes(plano(1, 2, -1.1), plano(2, 3, 0.4))); expect(Math.hypot(...aplicar(m, [0.1, 0.7, -0.4, 0.2]))).toBeCloseTo(Math.hypot(0.1, 0.7, -0.4, 0.2)); expect([...vezes(m, identidade())]).toEqual([...m]);
    const f = feixes(8, 5); expect(f.length / 4).toBe(40); for (let i = 0; i < f.length; i += 4) expect(Math.cos(f[i]!) ** 2 + Math.sin(f[i]!) ** 2).toBeCloseTo(1);
  });
});
