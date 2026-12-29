import { describe, expect, it } from "vitest";
import { PAREDE, redeNervosa } from "./neuronios";

describe("rede nervosa da esfera", () => {
  const r = redeNervosa();
  it("é sempre a mesma e cabe no globo, com o meio livre para a marca", () => {
    expect(Buffer.from(redeNervosa().vertices.buffer).equals(Buffer.from(r.vertices.buffer))).toBe(true); expect(r.corpos.length).toBeGreaterThanOrEqual(20); for (const c of r.corpos) expect(Math.hypot(...c)).toBeGreaterThan(0.38);
    for (let i = 0; i < r.vertices.length; i += 10) { const [x, y, z] = [r.vertices[i]!, r.vertices[i + 1]!, r.vertices[i + 2]!]; expect(Number.isFinite(x + y + z)).toBe(true); expect(Math.hypot(x, y, z)).toBeLessThan(0.84); }
  });
  it("os nervos chegam à parede do cristal e se espalham por todos os lados dela", () => {
    const lados = new Set<string>(); for (let i = 0; i < r.vertices.length; i += 10) { const [x, y, z, t] = [r.vertices[i]!, r.vertices[i + 1]!, r.vertices[i + 2]!, r.vertices[i + 8]!]; if (t === 2 && Math.abs(Math.hypot(x, y, z) - PAREDE) < 0.006) lados.add(`${x > 0}${y > 0}${z > 0}`); }
    expect(lados.size).toBe(8);
  });
  it("é leve o bastante para celular", () => { expect(redeNervosa(11, 26, 4, false).indices.length / 3).toBeLessThan(125_000); expect(r.indices.length / 3).toBeLessThan(260_000); expect(Math.max(...r.indices.slice(0, 5000))).toBeLessThan(r.vertices.length / 10); });
});
