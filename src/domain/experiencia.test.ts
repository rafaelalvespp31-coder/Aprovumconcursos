import { expect, it } from "vitest";
import { lerEscolha, nivelDoAparelho } from "./experiencia";
const base = { escolha: "auto" as const, leve: false, menosMovimento: false, nucleos: 8 };
it("escolhe pelo aparelho, respeita o aluno e, acima de tudo, o pedido de menos movimento", () => {
  expect(nivelDoAparelho(base)).toBe("cinematico"); expect(nivelDoAparelho({ ...base, memoria: 4 })).toBe("equilibrado"); expect(nivelDoAparelho({ ...base, nucleos: 4 })).toBe("equilibrado"); expect(nivelDoAparelho({ ...base, leve: true })).toBe("performance");
  expect(nivelDoAparelho({ ...base, leve: true, escolha: "cinematico" })).toBe("cinematico"); expect(nivelDoAparelho({ ...base, escolha: "cinematico", menosMovimento: true })).toBe("performance");
  expect(lerEscolha("cinematico")).toBe("cinematico"); expect(lerEscolha("x")).toBe("auto"); expect(lerEscolha(null)).toBe("auto");
});
