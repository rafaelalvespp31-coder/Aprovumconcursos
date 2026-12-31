import { describe, expect, it } from "vitest";
import { familiaDaSecao, seloDaSecao } from "./section-kind";

describe("selo da seção", () => {
  it("dá rótulo legível aos tipos conhecidos", () => {
    expect(seloDaSecao("pegadinhas")?.rotulo).toBe("Pegadinhas");
    expect(seloDaSecao("texto_legal")?.rotulo).toBe("Lei seca");
    expect(seloDaSecao("interpretacao_banca")?.rotulo).toBe("Como a banca cobra");
  });
  it("tipo desconhecido ou vazio fica sem selo", () => {
    expect(seloDaSecao("inventado")).toBeNull();
    expect(seloDaSecao(null)).toBeNull();
    expect(seloDaSecao("")).toBeNull();
  });
});
it("família visual da seção", () => { expect(familiaDaSecao("texto_legal")).toBe("lei"); expect(familiaDaSecao("jurisprudencia")).toBe("juris"); expect(familiaDaSecao("explicacao")).toBe("texto"); expect(familiaDaSecao(null)).toBe("texto"); });
