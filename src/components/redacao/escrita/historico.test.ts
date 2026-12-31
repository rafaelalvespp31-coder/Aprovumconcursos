import { describe, expect, it } from "vitest";
import { andar, anotar, novoHistorico, podeDesfazer, podeRefazer } from "./historico";
describe("desfazer e refazer da folha", () => {
  it("digitação seguida vira um passo; uma pausa abre outro", () => { let h = novoHistorico(""); h = anotar(h, "a", 1000); h = anotar(h, "ab", 1100); h = anotar(h, "abc", 1200); expect(h.passos).toEqual(["", "abc"]); h = anotar(h, "abcd", 5000); expect(h.passos).toEqual(["", "abc", "abcd"]); h = andar(h, -1); expect(h.passos[h.i]).toBe("abc"); expect(podeRefazer(h)).toBe(true); });
  it("importar é sempre um passo próprio, e desfazer devolve o texto inteiro de antes", () => { let h = novoHistorico("meu texto"); h = anotar(h, "texto do PDF", 1000, true); h = anotar(h, "texto do PDF!", 1050); expect(h.passos).toHaveLength(3); h = andar(andar(h, -1), -1); expect(h.passos[h.i]).toBe("meu texto"); expect(podeDesfazer(h)).toBe(false); });
  it("escrever depois de desfazer descarta o que vinha à frente", () => { let h = anotar(anotar(novoHistorico(""), "um", 0, true), "um dois", 0, true); h = anotar(andar(h, -1), "um três", 9000); expect(h.passos).toEqual(["", "um", "um três"]); expect(podeRefazer(h)).toBe(false); });
});
