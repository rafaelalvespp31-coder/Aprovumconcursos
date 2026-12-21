import { describe, expect, it } from "vitest";
import { curvaFilamento } from "./filamentos";
import { controlesPadrao, forca } from "./controles";
import { qualidadeEsfera } from "./qualidade";

describe("esfera do Mentor", () => {
  it("os filamentos ficam sempre por dentro do vidro e são sempre os mesmos", () => {
    for (let i = 0; i < 13; i++) {
      const a = curvaFilamento(i, 100), b = curvaFilamento(i, 100);
      for (const t of [0, 0.25, 0.5, 0.75, 1]) {
        const p = a.getPointAt(t);
        expect(p.length()).toBeLessThanOrEqual(100 * 1.0);
        expect(p.length()).toBeGreaterThan(100 * 0.7);
        expect(p.distanceTo(b.getPointAt(t))).toBe(0);
      }
    }
  });
  it("cada efeito liga e desliga sem afetar os outros", () => {
    const c = controlesPadrao();
    c.halo.ligado = false;
    expect(forca(c.halo)).toBe(0);
    expect(forca(c.filamentos)).toBeGreaterThan(0);
    c.filamentos.intensidade = 2;
    expect(forca(c.filamentos)).toBe(2);
  });
  it("o modo leve usa menos filamentos e nenhum tubo de brilho extra", () => {
    const l = qualidadeEsfera(true), n = qualidadeEsfera(false);
    expect(l.filamentos).toBeLessThan(n.filamentos);
    expect(l.brilhoNeon).toBe(false);
  });
});
