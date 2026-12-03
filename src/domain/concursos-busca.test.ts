import { describe, expect, it } from "vitest";
import type { Contest } from "@/server/services/gamification";
import { CONTEST_STATUS } from "@/domain/gamification/home";
import { FILTROS_VAZIOS, carreiraOf, certezaOf, diasAte, escolherDestaque, etapasOf, filtrosAtivos, matches, opcoesDe, ordenar, prazoOf, salaryRange, separar } from "./concursos-busca";

const base: Contest = { id: "x", name: "Concurso", institution: "Instituição", roleName: null, status: "inscricoes_abertas", vacancies: null, salary: null, examDate: null, examDateConfirmed: false, infoConfirmed: false, sourceName: "Fonte", sourceUrl: null, infoUpdatedAt: "2026-11-01", imageUrl: null };
const mk = (o: Partial<Contest>): Contest => ({ ...base, ...o });
const none = new Set<string>();

describe("salaryRange", () => {
  it("lê valores em reais e faixas", () => {
    expect(salaryRange("R$ 5.800,00")).toEqual({ min: 5800, max: 5800 });
    expect(salaryRange("R$ 4.000,00 a R$ 9.500,00")).toEqual({ min: 4000, max: 9500 });
    expect(salaryRange("9000")).toEqual({ min: 9000, max: 9000 });
  });
  it("ignora o que não é remuneração", () => {
    expect(salaryRange(null)).toBeNull();
    expect(salaryRange("a definir")).toBeNull();
    expect(salaryRange("40h semanais")).toBeNull();
  });
});

describe("carreiraOf", () => {
  it("deduz a carreira do texto", () => {
    expect(carreiraOf(mk({ name: "Concurso PRF 2026" }))).toBe("prf");
    expect(carreiraOf(mk({ name: "PM MG", institution: "Polícia Militar de Minas Gerais" }))).toBe("pm");
    expect(carreiraOf(mk({ name: "PC MG", institution: "Polícia Civil de Minas Gerais" }))).toBe("pc");
    expect(carreiraOf(mk({ name: "Agente", institution: "Secretaria", roleName: "Policial Penal" }))).toBe("penal");
    expect(carreiraOf(mk({ name: "GCM Belo Horizonte" }))).toBe("gcm");
    expect(carreiraOf(mk({ name: "Corpo de Bombeiros" }))).toBe("bombeiros");
    expect(carreiraOf(mk({ name: "Prefeitura" }))).toBe("outras");
  });
});

describe("prazo e certeza", () => {
  it("calcula dias e urgência", () => {
    expect(diasAte("2026-12-10", "2026-12-03")).toBe(7);
    expect(prazoOf({ registrationEnd: "2026-12-05" }, "2026-12-03")).toMatchObject({ dias: 2, nivel: "urgente" });
    expect(prazoOf({ registrationEnd: "2026-12-12" }, "2026-12-03")).toMatchObject({ nivel: "proximo" });
    expect(prazoOf({ registrationEnd: "2027-01-30" }, "2026-12-03")).toMatchObject({ nivel: "normal" });
    expect(prazoOf({ registrationEnd: "2026-12-01" }, "2026-12-03")).toMatchObject({ nivel: "encerrado" });
    expect(prazoOf({ registrationEnd: null }, "2026-12-03")).toBeNull();
  });
  it("não apresenta previsão como fato", () => {
    expect(certezaOf({ infoConfirmed: true, status: "previsto", forecast: false }).tipo).toBe("confirmada");
    expect(certezaOf({ infoConfirmed: false, status: "previsto", forecast: false }).tipo).toBe("expectativa");
    expect(certezaOf({ infoConfirmed: false, status: "inscricoes_abertas", forecast: true }).tipo).toBe("expectativa");
    expect(certezaOf({ infoConfirmed: false, status: "edital_publicado", forecast: false }).tipo).toBe("nao-confirmada");
  });
  it("etapas só com base no cadastro", () => {
    expect(etapasOf({ status: "previsto", banca: null })).toEqual(["Previsto"]);
    expect(etapasOf({ status: "autorizado", banca: "Cebraspe" })).toEqual(["Autorizado", "Banca definida"]);
    expect(etapasOf({ status: "inscricoes_abertas", banca: "Cebraspe" })).toEqual([]);
  });
});

describe("filtros combinados", () => {
  const a = mk({ id: "a", name: "Concurso PM MG", institution: "Polícia Militar de Minas Gerais", uf: "MG", roleName: "Soldado", banca: "Cebraspe", education: "Médio", salary: "R$ 4.500,00", featured: true });
  const b = mk({ id: "b", name: "Concurso PRF", institution: "Polícia Rodoviária Federal", roleName: "Policial Rodoviário", banca: "Cebraspe", education: "Superior", salary: "R$ 12.500,00", vacancies: 500 });
  const c = mk({ id: "c", name: "GCM Santos", institution: "Prefeitura de Santos", uf: "SP", status: "previsto", banca: "Vunesp", education: "médio" });
  const all = [a, b, c];
  const run = (f: Partial<typeof FILTROS_VAZIOS>, favs: ReadonlySet<string> = none) => all.filter((x) => matches(x, { ...FILTROS_VAZIOS, ...f }, favs)).map((x) => x.id);

  it("busca por órgão, cargo, estado e banca, sem acento", () => {
    expect(run({ q: "policia militar" })).toEqual(["a"]);
    expect(run({ q: "soldado" })).toEqual(["a"]);
    expect(run({ q: "minas gerais" })).toEqual(["a"]);
    expect(run({ q: "SP" })).toEqual(["c"]);
    expect(run({ q: "vunesp" })).toEqual(["c"]);
    expect(run({ q: "" })).toEqual(["a", "b", "c"]);
  });
  it("combina filtros", () => {
    expect(run({ banca: "cebraspe" })).toEqual(["a", "b"]);
    expect(run({ banca: "cebraspe", escolaridade: "Superior" })).toEqual(["b"]);
    expect(run({ escolaridade: "Médio" })).toEqual(["a", "c"]);
    expect(run({ carreira: "pm", uf: "MG" })).toEqual(["a"]);
    expect(run({ situacao: "previsto" })).toEqual(["c"]);
    expect(run({ org: "prf" })).toEqual(["b"]);
  });
  it("faixa salarial exclui quem não tem salário", () => {
    expect(run({ faixa: "f1" })).toEqual(["a"]);
    expect(run({ faixa: "f4" })).toEqual(["b"]);
    expect(run({ faixa: "f2" })).toEqual([]);
  });
  it("favoritos e contagem de filtros ativos", () => {
    expect(run({ favoritos: true }, new Set(["c"]))).toEqual(["c"]);
    expect(filtrosAtivos({ ...FILTROS_VAZIOS, q: "x" })).toBe(0);
    expect(filtrosAtivos({ ...FILTROS_VAZIOS, uf: "MG", favoritos: true })).toBe(2);
  });
  it("gera opções só do que existe, com contagem", () => {
    const o = opcoesDe(all, CONTEST_STATUS);
    expect(o.uf.map((x) => x.value)).toEqual(["MG", "SP"]);
    expect(o.escolaridade).toHaveLength(2);
    expect(o.escolaridade.find((x) => x.label === "Médio")?.n).toBe(2);
    expect(o.carreira.map((x) => x.value)).toEqual(["pm", "prf", "gcm"]);
    expect(o.orgs.map((x) => x.slug).sort()).toEqual(["pmmg", "prf"]);
  });
});

describe("ordenação e seções", () => {
  const a = mk({ id: "a", salary: "R$ 5.000,00", registrationEnd: "2026-12-20", vacancies: 10 });
  const b = mk({ id: "b", salary: "R$ 9.000,00", registrationEnd: "2026-12-06", vacancies: 5 });
  const c = mk({ id: "c", salary: null, registrationEnd: null, vacancies: 50, featured: true });
  it("salário, prazo e relevância", () => {
    expect(ordenar([a, b, c], "salario", "2026-12-03").map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(ordenar([a, b, c], "prazo", "2026-12-03").map((x) => x.id)).toEqual(["b", "a", "c"]);
    expect(ordenar([a, b, c], "relevancia", "2026-12-03").map((x) => x.id)).toEqual(["c", "a", "b"]);
  });
  it("separa abertos, previstos e demais", () => {
    const s = separar([a, mk({ id: "p", status: "previsto" }), mk({ id: "q", status: "autorizado" }), mk({ id: "r", status: "edital_publicado" }), mk({ id: "s", status: "encerrado" })]);
    expect(s.abertos.map((x) => x.id)).toEqual(["a"]);
    expect(s.previstos.map((x) => x.id)).toEqual(["p", "q"]);
    expect(s.outros.map((x) => x.id)).toEqual(["r", "s"]);
  });
  it("destaque: o marcado pela equipe, senão o prazo mais próximo", () => {
    expect(escolherDestaque([a, b, c], "2026-12-03")).toMatchObject({ motivo: "destaque", contest: { id: "c" } });
    expect(escolherDestaque([a, b], "2026-12-03")).toMatchObject({ motivo: "prazo", contest: { id: "b" } });
    expect(escolherDestaque([mk({ id: "z" })], "2026-12-03")).toBeNull();
  });
});
