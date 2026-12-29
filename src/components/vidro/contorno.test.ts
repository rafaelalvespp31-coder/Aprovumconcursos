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
  it("o encaixe abre a borda onde a bola encosta e não muda nada longe dela", () => {
    const barra: Peca = { x: 10, y: 40, w: 200, h: 50, r: 25 }, bola: Peca = { x: 80, y: 17, w: 46, h: 46, r: 23, furo: true };
    expect(distancia([barra], 0, 103, 50)).toBeLessThan(0); expect(distancia([barra, bola], 0, 103, 50)).toBeGreaterThan(0);
    expect(distancia([barra, bola], 0, 180, 65)).toBe(distancia([barra], 0, 180, 65)); expect(voltas(contorno([barra, bola], 0, 220, 100))).toBe(1);
    expect(contorno([barra, { ...bola, y: -40 }], 0, 220, 100)).toBe(contorno([barra], 0, 220, 100));
  });
});
