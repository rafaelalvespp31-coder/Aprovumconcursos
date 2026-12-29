import { describe, expect, it } from "vitest";
import { contorno, distancia, type Peca } from "./contorno";

const a: Peca = { x: 10, y: 10, w: 40, h: 40, r: 20 }, b: Peca = { x: 56, y: 10, w: 40, h: 40, r: 20 };
const voltas = (s: string) => s.split("Z").length - 1;
describe("contorno do vidro", () => {
  it("peças longe uma da outra são dois contornos; perto do espaçamento, viram um só", () => {
    expect(voltas(contorno([a, b], 0, 110, 60))).toBe(2);
    expect(voltas(contorno([a, b], 30, 110, 60))).toBe(1);
  });
  it("segue a borda da peça com erro menor que meio pixel", () => {
    const pts = [...contorno([a], 0, 60, 60).matchAll(/[ML]([\d.]+) ([\d.]+)/g)];
    expect(pts.length).toBeGreaterThan(30);
    for (const [, x, y] of pts) expect(Math.abs(distancia([a], 0, Number(x), Number(y)))).toBeLessThan(0.5);
  });
});
