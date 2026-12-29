import { describe, expect, it } from "vitest";
import { redeNervosa } from "./neuronios";

describe("rede nervosa da esfera", () => {
  const r = redeNervosa();
  it("é sempre a mesma e cabe no globo, com o meio livre para a marca", () => {
    expect(redeNervosa().vertices).toEqual(r.vertices); expect(r.corpos.length).toBeGreaterThanOrEqual(20); for (const c of r.corpos) expect(Math.hypot(...c)).toBeGreaterThan(0.38);
    for (let i = 0; i < r.vertices.length; i += 10) { const [x, y, z] = [r.vertices[i]!, r.vertices[i + 1]!, r.vertices[i + 2]!]; expect(Number.isFinite(x + y + z)).toBe(true); expect(Math.hypot(x, y, z)).toBeLessThan(0.79); }
  });
  it("é leve o bastante para celular", () => { expect(r.indices.length / 3).toBeLessThan(130_000); expect(Math.max(...r.indices.slice(0, 5000))).toBeLessThan(r.vertices.length / 10); });
});
