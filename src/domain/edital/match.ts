import { stem, tokensOf, type Tokens } from "./text";
import { fold } from "./text";

/**
 * Correspondência entre o conteúdo do edital e as aulas JÁ existentes no catálogo (sem IA externa).
 * Nunca liga uma aula só porque uma palavra do título é parecida: a cobertura é medida por palavras
 * significativas (as raras no catálogo pesam mais) e comparada com título, sinônimos e tópico da aula.
 */

export interface CatalogEntry {
  id: string;
  title: string;
  aliases: string[];
  mode: string;
  group: string | null;
  lawCode: string | null;
  articles: string[];
}

export type MatchStatus = "completa" | "parcial" | "conferencia" | "nao_encontrado";

export interface MatchLink {
  catalogId: string;
  coverage: "completa" | "parcial" | "conferencia";
  score: number;
}
export interface MatchResult {
  status: MatchStatus;
  score: number;
  links: MatchLink[];
}

interface Indexed {
  entry: CatalogEntry;
  names: Tokens[];
  union: Set<string>;
  exact: Set<string>;
}

export interface CatalogIndex {
  items: Indexed[];
  idf: Map<string, number>;
  /** Palavras presentes em muitas aulas ("crimes", "contra", "direito"): sozinhas não identificam assunto nenhum. */
  weak: Set<string>;
  n: number;
}

const GENERIC_MODES = new Set(["conhecimentos_especificos", "legislacao_especial", "outra"]);

/** Matérias do catálogo que um mesmo assunto de edital pode cobrir: "Raciocínio Lógico-Matemático" usa aulas de lógica e de matemática; "Direitos Humanos" cai em legislação especial. */
const IRMAS = [["raciocinio_logico", "matematica"], ["legislacao_especial", "direitos_humanos", "ctb_codigo_de_transito_brasileiro"]];
const mesmaArea = (a: string, b: string) => a === b || IRMAS.some((g) => g.includes(a) && g.includes(b));

export function buildIndex(catalog: readonly CatalogEntry[]): CatalogIndex {
  const items: Indexed[] = catalog.map((entry) => {
    const names = [entry.title, ...entry.aliases].map(tokensOf).filter((t) => t.all.length);
    const union = new Set<string>();
    for (const t of tokensOf(`${entry.title} ${entry.aliases.join(" ")} ${entry.group ?? ""}`).all) union.add(t);
    return { entry, names, union, exact: new Set([entry.title, ...entry.aliases].map(fold)) };
  });
  const df = new Map<string, number>();
  for (const it of items) for (const t of it.union) df.set(t, (df.get(t) ?? 0) + 1);
  const n = Math.max(1, items.length);
  const idf = new Map<string, number>();
  for (const [t, c] of df) idf.set(t, Math.log(1 + n / (1 + c)));
  const weak = new Set<string>();
  if (n >= 50) for (const [t, c] of df) if (c / n > 0.04) weak.add(t);
  return { items, idf, weak, n };
}

const weight = (idx: CatalogIndex, t: string) => idx.idf.get(t) ?? Math.log(1 + idx.n); // palavra que o catálogo não tem pesa o máximo

function recall(idx: CatalogIndex, clause: Tokens, against: Set<string>): number {
  let hit = 0;
  let all = 0;
  for (const t of clause.all) {
    const w = weight(idx, t);
    all += w;
    if (against.has(t)) hit += w;
  }
  return all ? hit / all : 0;
}

/** Separa um item longo do edital em assuntos menores ("a; b; c" / "a, b e c" após dois-pontos). */
export function clausesOf(text: string): string[] {
  const t = text.replace(/\s+/g, " ").trim();
  const lead = t.includes(":") ? t.slice(t.indexOf(":") + 1) : t;
  const parts = lead.split(/\s*;\s*/).map((x) => x.trim()).filter((x) => x.length >= 3);
  if (parts.length >= 2) return parts.slice(0, 12);
  const commas = lead.split(/\s*,\s*|\s+e\s+/).map((x) => x.trim()).filter((x) => x.length >= 3);
  if (t.includes(":") && commas.length >= 3 && commas.every((c) => c.split(" ").length <= 5)) return commas.slice(0, 12);
  return [t];
}


/** Leis citadas pelo número ("Lei nº 9.503/1997" → "9503/1997" e "9503"): o número da lei identifica o assunto sem depender das palavras. */
export function lawKeys(text: string): Set<string> {
  const out = new Set<string>();
  for (const m of text.matchAll(/(\d{1,3}(?:\.\d{3})+|\d{3,5})\s*\/\s*(\d{4})/g)) out.add(`${m[1]!.replace(/\./g, "")}/${m[2]}`);
  for (const m of text.matchAll(/\blei\s*(?:complementar\s*)?(?:n[ºo°.]*\s*)?(\d{1,3}(?:\.\d{3})+|\d{3,5})\b/gi)) out.add(m[1]!.replace(/\./g, ""));
  return out;
}
const sharesLaw = (a: Set<string>, b: Set<string>) => [...a].some((k) => b.has(k));

function scoreClause(idx: CatalogIndex, clauseText: string, mode: string | null, parent: string | null = null): MatchResult {
  const clause = tokensOf(clauseText);
  if (!clause.all.length) return { status: "nao_encontrado", score: 0, links: [] };
  const key = fold(clauseText);
  const parentTok = parent ? tokensOf(parent) : null;
  const scored: Array<MatchLink & { r: number; g: boolean }> = [];
  for (const it of idx.items) {
    const m = it.entry.mode;
    const factor = mode ? (mesmaArea(m, mode) ? 1 : GENERIC_MODES.has(m) ? 0.85 : 0.6) : 0.92;
    let rName = 0;
    for (const n of it.names) rName = Math.max(rName, recall(idx, clause, n.set));
    // Semelhança por inclusão: o edital escreve o assunto com complementos ("Leitura e interpretação de diversos tipos de textos (literários e não literários)")
    // e a aula do catálogo tem o nome/sinônimo enxuto ("leitura e interpretação"). Se TODAS as palavras de um nome da aula (2+) estão no assunto, é o mesmo assunto.
    const contido = it.names.some((n) => n.all.length >= 2 && n.all.every((t) => clause.set.has(t)));
    if (contido) rName = Math.max(rName, rName >= 0.45 ? 0.9 : 0.65);
    const rUnion = recall(idx, clause, it.union);
    // O assunto do edital é, palavra por palavra, o grupo (tópico) das aulas: elas são os subtópicos dele (ex.: "O Brasil político: nação e território").
    const gset = it.entry.group ? tokensOf(it.entry.group).set : null;
    const groupExato = !!gset && clause.all.length >= 2 && gset.size === clause.all.length && clause.all.every((t) => gset.has(t));
    const exact = it.exact.has(key) || groupExato;
    // Dispositivo legal citado ("art. 121 do CP") conta a favor.
    const arts = [...clauseText.matchAll(/\b(\d{1,4})\b/g)].map((x) => x[1]!);
    const lawHitArt = !!it.entry.lawCode && it.entry.articles.some((a) => arts.includes(a)) && new RegExp(`\\b${it.entry.lawCode}\\b`, "i").test(clauseText);
    // Mesma lei pelo número (título/sinônimos da aula) ou pelo grupo dela (ex.: grupo "CÓDIGO DE TRÂNSITO BRASILEIRO — LEI Nº 9.503/1997").
    const clauseLaws = lawKeys(clauseText);
    const lawNum = clauseLaws.size > 0 && sharesLaw(clauseLaws, lawKeys(`${it.entry.title} ${it.entry.aliases.join(" ")}`));
    const lawNumGrupo = clauseLaws.size > 0 && !!it.entry.group && !/cap[ií]tulo|\bart\b|artigos?|se[cç][aã]o/i.test(clauseText) && sharesLaw(clauseLaws, lawKeys(it.entry.group));
    const lawRef = lawNum || lawNumGrupo;
    const lawHit = lawHitArt || lawRef;
    const matched = clause.all.filter((t) => it.union.has(t)).length;
    if (!exact && !lawHit && matched < Math.min(2, clause.all.length)) continue;
    // Casar só por palavras genéricas ("crimes contra…") liga aulas de outro assunto: exige ao menos uma palavra específica em comum.
    const strongMatched = clause.all.filter((t) => it.union.has(t) && !idx.weak.has(t)).length;
    const hasStrong = clause.all.some((t) => !idx.weak.has(t));
    if (!exact && !lawHit && hasStrong && strongMatched < 1) continue;
    // Assunto feito só de palavras genéricas ("crimes contra a fé pública"): só liga se o nome da aula for praticamente o mesmo.
    if (!exact && !lawHit && !hasStrong && rName < 0.85) continue;
    // Aula de OUTRA área (ex.: Direito Constitucional para um tópico de Geopolítica) não cobre o assunto só por dividir palavras.
    if (!exact && !lawHit && mode && factor < 0.85) continue;
    // O nome da aula (título e sinônimos) precisa cobrir o assunto: palavras vindas só do grupo/tópico-pai ("Defesa do Estado…") não bastam.
    // (Exceção: assunto amplo que é o próprio grupo da aula, ex.: "Crimes contra o patrimônio" ↔ aulas de furto, roubo…)
    const rGroup = gset && clause.all.length >= 2 && clause.all.every((t) => gset.has(t)) ? 1 : 0; // todas as palavras do assunto estão no grupo da aula
    if (!exact && !lawHit && rName < 0.6 && rGroup < 0.8) continue;
    // Assunto de uma palavra só ("Procedimento", "Trabalho") só liga quando é exatamente o título ou um sinônimo da aula.
    if (!exact && !lawHit && clause.all.length < 2) continue;
    // A palavra mais característica do assunto (a mais rara no catálogo) tem de estar no nome/sinônimos da aula.
    if (!exact && !lawHit && rGroup < 0.8 && !contido) {
      const chave = [...clause.all].sort((a, b) => weight(idx, b) - weight(idx, a))[0];
      if (chave && !it.names.some((n) => n.set.has(chave))) continue;
    }
    // Área do assunto desconhecida (ex.: Física, Geopolítica): qualquer aula do catálogo concorre, então só liga com evidência forte.
    const soAlias = exact && fold(it.entry.title) !== key;
    if (!mode && !lawHit && !(exact && !soAlias) && !(clause.all.length >= 2 && rName >= 0.8)) {
      if (!(soAlias && clause.all.length >= 2)) continue;
    }
    const base = exact || lawHit ? 1 : Math.max(rName, 0.85 * rUnion);
    // Hierarquia: o tópico do edital onde o assunto está deve ter a ver com o tópico da aula no catálogo.
    // Sem nenhuma palavra em comum, é outro contexto: pesa menos e nunca vira "completa" só por parecer.
    let otherContext = false;
    if (parentTok?.all.length && it.entry.group) {
      const g = tokensOf(it.entry.group);
      const gs = g.all.filter((t) => !idx.weak.has(t));
      const ps = parentTok.all.filter((t) => !idx.weak.has(t));
      if (gs.length && ps.length) otherContext = !ps.some((t) => g.set.has(t)) && !gs.some((t) => parentTok.set.has(t));
    }
    const score = base * (lawRef ? Math.max(factor, 0.92) : factor) * (otherContext ? 0.85 : 1);
    if (score < 0.3) continue;
    const sameArea = factor >= 0.85 || lawRef; // lei citada pelo número vale em qualquer área
    const aliasSolto = exact && !lawHit && fold(it.entry.title) !== key && clause.all.length < 2; // sinônimo de uma palavra só ("trabalho", "procedimento") é fraco
    const coverage: MatchLink["coverage"] = aliasSolto ? "conferencia" : (exact || lawHit || (rName >= 0.8 && !otherContext)) && sameArea ? "completa" : exact || lawHit ? "conferencia" : rName >= 0.6 ? "parcial" : "conferencia";
    scored.push({ catalogId: it.entry.id, coverage, score: Math.round(score * 1000) / 1000, r: rName, g: groupExato || lawNumGrupo });
  }
  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  if (!top) return { status: "nao_encontrado", score: 0, links: [] };
  const near = scored.filter((s) => s.score >= top.score - 0.12);
  const links = near.slice(0, near.some((s) => s.g) ? 16 : 3).map(({ r: _r, g: _g, ...l }) => l);
  return { status: top.coverage, score: top.score, links };
}

/**
 * Classifica um assunto do edital. Itens com vários trechos são avaliados trecho a trecho:
 * todos cobertos = completa; alguns = parcial; nenhum = não encontrado (ou conferência).
 */
export function matchTopic(idx: CatalogIndex, text: string, mode: string | null, parent: string | null = null): MatchResult {
  const clauses = clausesOf(text);
  if (clauses.length === 1) return scoreClause(idx, clauses[0]!, mode, parent);
  // O título inteiro (com dois-pontos e vírgulas) pode ser, ele mesmo, o nome de uma aula do catálogo.
  const whole = scoreClause(idx, text, mode, parent);
  if (whole.status === "completa") return whole;
  const parts = clauses.map((c) => scoreClause(idx, c, mode, parent));
  const done = parts.filter((p) => p.status === "completa").length;
  const some = parts.filter((p) => p.status !== "nao_encontrado").length;
  const links = new Map<string, MatchLink>();
  for (const p of parts) for (const l of p.links) if (!links.has(l.catalogId) || links.get(l.catalogId)!.score < l.score) links.set(l.catalogId, l);
  const all = [...links.values()].sort((a, b) => b.score - a.score).slice(0, 6);
  const score = parts.reduce((s, p) => s + p.score, 0) / parts.length;
  let status: MatchStatus;
  if (done === parts.length) status = "completa";
  else if (!some) status = "nao_encontrado";
  else if (done + parts.filter((p) => p.status === "parcial").length >= Math.ceil(parts.length / 2)) status = "parcial";
  else status = "conferencia";
  return { status, score: Math.round(score * 1000) / 1000, links: all };
}

export { stem };
