import { describe, expect, it } from "vitest";
import { FOLHAS, PAGINAS, trechos } from "./conteudo";

describe("cards da prova", () => {
  it("há uma folha por carreira policial, com item curto, gabarito e artigo", () => {
    expect(FOLHAS.map((f) => f.id)).toEqual(["pm", "pc", "pf", "prf", "penal", "gcm", "bombeiros"]); for (const f of FOLHAS) { expect(f.item.length, f.id).toBeLessThanOrEqual(84); expect(f.porque).toMatch(/§/); expect(f.href).toContain(f.id); }
    expect(FOLHAS.filter((f) => !f.certo).length).toBeGreaterThanOrEqual(2);
  });
  it("cada página tem ao menos um grifo fechado e cabe na folha", () => { expect(PAGINAS).toHaveLength(8); for (const p of PAGINAS) { expect(p.texto.split("*").length % 2, p.nome).toBe(1); expect(trechos(p.texto).some((t) => t.grifo)).toBe(true); expect(p.texto.length).toBeLessThan(92); } });
});
