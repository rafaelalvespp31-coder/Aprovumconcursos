import { describe, expect, it } from "vitest";
import type { MateriaCatalogo } from "@/domain/missao/materias";
import { acharAssuntos, encadernar, filtrosUteis, objetoDe, paginar, passa } from "./dados";

const m = (slug: string, nome: string, aulas: number, progresso: number | null, assuntos: string[]): MateriaCatalogo => ({ slug, nome, aulas, minutos: 60, progresso, assuntos: assuntos.map((titulo) => ({ titulo, aulas: 2 })) });
const ms = [m("direito_penal", "Direito Penal", 40, 30, ["Teoria do crime", "Crimes contra a vida", "Prisão e penas"]), m("lingua_portuguesa", "Língua Portuguesa", 10, 0, ["Crase", "Concordância verbal"]), m("informatica", "Informática", 20, 100, ["Redes e internet"])];

describe("biblioteca de matérias", () => {
  it("pagina o sumário sem perder nem repetir assunto", () => { const xs = Array.from({ length: 23 }, (_, i) => i), p = paginar(xs, 4, 7); expect(p.map((x) => x.length)).toEqual([4, 7, 7, 5]); expect(p.flat()).toEqual(xs); expect(paginar([], 4, 7)).toEqual([[]]); expect(paginar([1, 2], 0, 0)).toEqual([[1], [2]]); });
  it("acha assunto sem acento e por várias palavras, e ignora o nome da matéria", () => { expect(acharAssuntos(ms, "prisao").map((a) => a.assunto.titulo)).toEqual(["Prisão e penas"]); expect(acharAssuntos(ms, "crimes vida")[0]!.materia.slug).toBe("direito_penal"); expect(acharAssuntos(ms, "Informática")).toEqual([]); expect(acharAssuntos(ms, "  ")).toEqual([]); });
  it("filtra pelo progresso e só oferece filtro que separa alguma coisa", () => { expect(ms.filter((x) => passa(x, "andamento")).map((x) => x.slug)).toEqual(["direito_penal"]); expect(ms.filter((x) => passa(x, "comecar")).map((x) => x.slug)).toEqual(["lingua_portuguesa"]); expect(filtrosUteis(ms).map(([k]) => k)).toContain("concluidas"); expect(filtrosUteis([ms[0]!]).map(([k]) => k)).toEqual(["todas"]); });
  it("a encadernação não depende do filtro e o livro com mais aulas é o mais grosso", () => { const v = encadernar(ms); expect(v[0]!.grossura).toBe(1); expect(v[1]!.grossura).toBeLessThan(v[2]!.grossura); expect(v.map((x) => x.objeto)).toEqual(["Algemas", "Pena", "Chip"]); expect(objetoDe("Direito Processual Penal")).toBe("Malhete"); expect(objetoDe("Noções de Criminologia")).toBe("Lupa"); });
});
