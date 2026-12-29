import { describe, expect, it } from "vitest";
import { ALVOS, criarMaquina, type Estado } from "./estado";

describe("máquina de estados da esfera", () => {
  it("abre em sequência e volta sozinha ao estado de fundo", () => {
    const visto: Estado[] = [], m = criarMaquina((e) => visto.push(e));
    m.entrar("pressao"); m.entrar("despertar"); m.passar(0.6); m.passar(0.9);
    expect(visto).toEqual(["pressao", "despertar", "expansao", "repouso"]);
  });
  it("gesto fraco não corta um forte, e fechar interrompe a abertura", () => {
    const m = criarMaquina(); m.entrar("despertar");
    expect(m.entrar("atencao")).toBe(false); expect(m.estado).toBe("despertar");
    expect(m.entrar("recolhe")).toBe(true); expect(m.estado).toBe("recolhe");
  });
  it("o que o Mentor faz continua por baixo do gesto", () => {
    const m = criarMaquina(); m.entrar("confirma"); m.base("fala"); expect(m.estado).toBe("confirma");
    m.passar(1); expect(m.estado).toBe("fala"); expect(m.entrar("atencao")).toBe(false);
    m.entrar("pressao"); m.sair("pressao"); expect(m.estado).toBe("fala");
  });
  it("sair só encerra o gesto pedido", () => { const m = criarMaquina(); m.entrar("pressao"); m.sair("atencao"); expect(m.estado).toBe("pressao"); });
  it("todo estado tem alvo completo e finito", () => { for (const a of Object.values(ALVOS)) for (const v of Object.values(a)) expect(Number.isFinite(v)).toBe(true); });
});
