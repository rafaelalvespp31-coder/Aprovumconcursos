import { grupoDaMateria, type AssuntoCatalogo, type MateriaCatalogo } from "@/domain/missao/materias";

/** Regras puras da biblioteca: encadernação, filtros, busca por assunto e paginação do sumário. */
export type Couro = "preto" | "vermelho" | "claro";
export interface Volume { m: MateriaCatalogo; /** objeto 3D da capa */ objeto: string; couro: Couro; /** alternativa marcada na lombada (0 a 4) */ certa: number; /** 0 a 1: livro mais grosso tem mais aulas */ grossura: number; /** 0,94 a 1: cada livro tem a sua altura */ altura: number }
/** Cada matéria tem o seu objeto, sempre o mesmo. A primeira regra que casar vale. */
const OBJETOS: Array<[RegExp, string]> = [[/processual/, "Malhete"], [/penal/, "Algemas"], [/constituc/, "Congresso"], [/administr/, "Carimbo"], [/crimin|medicina|pericia/, "Lupa"], [/legisla|seguranca|estatuto/, "Distintivo"], [/inform/, "Chip"], [/raciocinio|logic/, "Cubo"], [/matemat|estatist|contab/, "Calculo"], [/portugu/, "Pena"], [/redac/, "Caderno"], [/transito|ctb/, "Semaforo"], [/atualid|geopol|geograf/, "Globo"], [/histor/, "Ampulheta"], [/human|etica|cidadan/, "Corrente"], [/direito/, "Balanca"]];
const COURO: Record<string, Couro> = { Algemas: "preto", Congresso: "preto", Chip: "preto", Balanca: "preto", Globo: "preto", Semaforo: "preto", Malhete: "vermelho", Pena: "vermelho", Lupa: "vermelho", Distintivo: "vermelho", Caderno: "vermelho", Carimbo: "claro", Cubo: "claro", Calculo: "claro", Ampulheta: "claro", Corrente: "claro" };
const SOBRA = ["Caderno", "Balanca", "Ampulheta"];
export function objetoDe(nome: string): string { const t = dobrar(nome); return OBJETOS.find(([r]) => r.test(t))?.[1] ?? SOBRA[t.length % SOBRA.length]!; }
/** A encadernação vem do nome e do catálogo inteiro: não muda quando o aluno filtra. */
export function encadernar(ms: readonly MateriaCatalogo[]): Volume[] {
  const max = Math.max(1, ...ms.map((m) => m.aulas)); return ms.map((m, i) => { const objeto = objetoDe(m.nome); return { m, objeto, couro: COURO[objeto]!, certa: (i * 3 + 1) % 5, grossura: Math.sqrt(m.aulas / max), altura: 1 - ((i * 7) % 4) * 0.018 }; });
}
export const FILTROS = [["todas", "Todas"], ["andamento", "Em andamento"], ["comecar", "A começar"], ["concluidas", "Concluídas"], ["basicas", "Básicas"], ["especificas", "Específicas"]] as const;
export type Filtro = (typeof FILTROS)[number][0];
export function passa(m: MateriaCatalogo, f: Filtro): boolean {
  const p = m.progresso ?? 0; if (f === "todas") return true; if (f === "concluidas") return p >= 99.5; if (f === "andamento") return p >= 0.5 && p < 99.5; if (f === "comecar") return p < 0.5; return grupoDaMateria(m.slug) === f;
}
/** Só aparecem os filtros que separam alguma coisa: nem vazios, nem iguais a "Todas". */
export const filtrosUteis = (ms: readonly MateriaCatalogo[]) => FILTROS.filter(([f]) => { if (f === "todas") return true; const n = ms.filter((m) => passa(m, f)).length; return n > 0 && n < ms.length; });
export const dobrar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
export interface Achado { materia: MateriaCatalogo; assunto: AssuntoCatalogo }
/** Assuntos cujo próprio título tem todas as palavras buscadas (o nome da matéria sozinho não conta: para isso a estante já filtra). */
export function acharAssuntos(ms: readonly MateriaCatalogo[], termo: string, max = 6): Achado[] {
  const w = dobrar(termo).split(" ").filter((x) => x.length > 1); if (!w.length) return []; const r: Achado[] = [];
  for (const materia of ms) for (const assunto of materia.assuntos) { const t = dobrar(assunto.titulo); if (w.every((x) => t.includes(x))) r.push({ materia, assunto }); }
  return r.sort((a, b) => a.assunto.titulo.length - b.assunto.titulo.length).slice(0, max);
}
/** Divide o sumário em páginas: a primeira perde espaço para o título do livro. Nunca devolve página vazia, a não ser que não haja assunto. */
export function paginar<T>(xs: readonly T[], primeira: number, demais: number): T[][] {
  const a = Math.max(1, primeira), b = Math.max(1, demais), r: T[][] = [xs.slice(0, a)]; for (let i = a; i < xs.length; i += b) r.push(xs.slice(i, i + b)); return r;
}
export const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
