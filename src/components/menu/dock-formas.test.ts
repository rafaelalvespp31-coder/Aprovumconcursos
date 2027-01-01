import { describe, expect, it } from "vitest";
import { BARRA, CARD_BASE, ESFERA, abreAoSoltar, barraEm, cardEm, coberta, discoEm, opcaoEm, opcaoPerto, sugada } from "./dock-formas";
describe("formas do menu inferior", () => {
  it("a barra vira painel sem mudar de base nem de largura", () => { expect(barraEm(370, 0, 300)).toMatchObject({ y: 0, w: 370, h: BARRA, r: BARRA / 2 }); expect(barraEm(370, 1, 300)).toMatchObject({ w: 370, h: BARRA + 300, r: 36 }); expect(barraEm(370, -0.05, 300).h).toBe(BARRA); });
  it("a gota nasce na esfera e termina como card inteiro acima dela", () => { const a = cardEm(370, 0, 260), b = cardEm(370, 1, 260); expect([a.w, a.h, a.r]).toEqual([24, 24, 12]); expect(Math.hypot(a.x + 12 - 185, a.y + 12 - ESFERA.y)).toBeLessThan(ESFERA.r + 10); expect(b).toMatchObject({ x: 0, y: CARD_BASE, w: 370, h: 260 }); expect(b.y).toBeGreaterThan(ESFERA.y + ESFERA.r); });
  it("nunca passa da largura do menu no caminho", () => { for (let c = 0; c <= 1; c += 0.05) { const k = cardEm(340, c, 300); expect(k.x).toBeGreaterThanOrEqual(-0.01); expect(k.x + k.w).toBeLessThanOrEqual(340.01); expect(k.r * 2).toBeLessThanOrEqual(Math.min(k.w, k.h) + 0.01); } });
  it("a aba sob a lente acende e a vizinha não", () => { expect(coberta(50, 70, 50)).toBe(1); expect(coberta(50, 70, 122)).toBe(0); });
  it("puxar: vale a posição ou a velocidade do dedo", () => { expect(abreAoSoltar(0.5, 0, false)).toBe(true); expect(abreAoSoltar(0.2, 0, false)).toBe(false); expect(abreAoSoltar(0.1, -0.8, false)).toBe(true); expect(abreAoSoltar(0.9, 0.8, true)).toBe(false); });
  it("a barra sugada cabe atrás da esfera e o leque cabe no disco, sem uma opção tocar a outra", () => {
    for (const w of [300, 340, 370, 410, 460]) {
      const b = sugada({ x: 0, y: 0, w, h: BARRA, r: 33 }, 1), d = discoEm(w); expect(Math.hypot(b.w / 2, b.h / 2)).toBeLessThan(ESFERA.r + 5); expect(b.x + b.w / 2).toBeCloseTo(w / 2);
      const o = [0, 1, 2, 3, 4].map((i) => opcaoEm(w, i, 5, 1)); o.forEach((q, i) => { expect(Math.hypot(q.x, q.y) + q.r).toBeLessThanOrEqual(d.disco - 7); expect(opcaoPerto(w, 5, q.x, q.y)).toBe(i); if (i) expect(Math.hypot(q.x - o[i - 1]!.x, q.y - o[i - 1]!.y)).toBeGreaterThan(q.r * 2); });
      expect(opcaoEm(w, 2, 5, 0).y).toBeCloseTo(0); expect(opcaoPerto(w, 5, 0, 0)).toBe(-1);
    }
  });
});
