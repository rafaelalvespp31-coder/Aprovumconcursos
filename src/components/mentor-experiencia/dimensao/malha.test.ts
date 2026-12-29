import { describe, expect, it } from "vitest";
import { calibre, DENTES, engrenar, RAIO } from "./malha";

const TAU = Math.PI * 2, fase = (x: number) => ((x % 1) + 1) % 1;
describe("calibre da base", () => {
  it("as peças têm geometria válida e cabem no orçamento do celular", () => {
    let tri = 0; for (const m of Object.values(calibre(false))) { expect(m.v.length % 9).toBe(0); expect(m.v.every(Number.isFinite)).toBe(true); expect((m.ix as Uint32Array).reduce((a: number, b: number) => Math.max(a, b), 0)).toBeLessThan(m.v.length / 9); tri += m.ix.length / 3; }
    expect(tri).toBeLessThan(70_000);
  });
  it("os dentes se encaixam em qualquer posição: dente com vão, no sol e no anel", () => {
    for (const p of [0, 0.37, 2.9, 11.2]) { const { sol, planetas } = engrenar(p); planetas.forEach((q, i) => { const f = p + (i / DENTES.planetas) * TAU, s = ((f - sol) * DENTES.sol) / TAU, v = ((f + Math.PI - q) * DENTES.planeta) / TAU, w = ((f - q) * DENTES.planeta) / TAU, r = (f * DENTES.anel) / TAU; expect(Math.abs(fase(s + v) - 0.5)).toBeLessThan(1e-6); expect(Math.abs(fase(r - w) - 0.5)).toBeLessThan(1e-6); }); }
    expect(RAIO.sol + 2 * RAIO.planeta).toBeCloseTo(RAIO.anel);
  });
});
