/**
 * Página Concursos: busca, filtros combinados, ordenação e rótulos de certeza. Puro (sem banco e sem React).
 * Só reorganiza o que o catálogo (contest_catalog) já traz; nada aqui inventa vaga, salário, data ou etapa.
 */
import { UF_NAME, bucketOf, type Bucket } from "@/domain/concursos";
import { orgImageFor } from "@/domain/edital/org-images";
import { fold } from "@/domain/edital/text";
import type { Contest } from "@/server/services/gamification";

// ---------------------------------------------------------------------------
// Área de atuação (carreira): deduzida do nome/órgão/cargo; o catálogo ainda não tem coluna própria.
// ---------------------------------------------------------------------------
export const CARREIRAS = [
  { id: "pm", label: "Polícia Militar" },
  { id: "pc", label: "Polícia Civil" },
  { id: "pf", label: "Polícia Federal" },
  { id: "prf", label: "Polícia Rodoviária Federal" },
  { id: "penal", label: "Polícia Penal" },
  { id: "gcm", label: "Guarda Municipal" },
  { id: "bombeiros", label: "Bombeiros" },
  // "outras" só existe para classificar o que sobra; o app trabalha somente com carreiras policiais (ver soPoliciais)
  { id: "outras", label: "Outras carreiras" },
] as const;
export type Carreira = (typeof CARREIRAS)[number]["id"];
export const CARREIRA_LABEL: Record<Carreira, string> = Object.fromEntries(CARREIRAS.map((c) => [c.id, c.label])) as Record<Carreira, string>;

type Textual = Pick<Contest, "name" | "institution" | "orgao" | "roleName">;
const texto = (c: Textual) => fold([c.name, c.institution, c.orgao, c.roleName].filter(Boolean).join(" "));

export function carreiraOf(c: Textual): Carreira {
  const t = texto(c);
  if (/\bprf\b|policia rodoviaria federal/.test(t)) return "prf";
  if (/\bpf\b|policia federal/.test(t)) return "pf";
  if (/polic(?:ia|ial) penal|penitenciari|sistema prisional/.test(t)) return "penal";
  if (/bombeiro|\bcbm/.test(t)) return "bombeiros";
  if (/guarda (civil )?municipal|guarda metropolitana|\bgcm\b/.test(t)) return "gcm";
  if (/policia militar|\bpm\b|\bpm[a-z]{2,4}\b/.test(t)) return "pm";
  if (/policia civil|\bpc\b|\bpc[a-z]{2,4}\b/.test(t)) return "pc";
  return "outras";
}

// ---------------------------------------------------------------------------
// Remuneração: o catálogo guarda texto livre ("R$ 5.800,00", "R$ 4.000 a R$ 9.000"). Extrai os valores para filtrar/ordenar.
// ---------------------------------------------------------------------------
export function salaryRange(text: string | null | undefined): { min: number; max: number } | null {
  if (!text) return null;
  const nums: number[] = [];
  for (const m of text.matchAll(/(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2}))?/g)) {
    const v = Number(`${m[1]!.replace(/\./g, "")}.${m[2] ?? "0"}`);
    if (v >= 400 && v <= 300_000) nums.push(v); // ignora "40h", anos e números soltos
  }
  return nums.length ? { min: Math.min(...nums), max: Math.max(...nums) } : null;
}

export const FAIXAS = [
  { id: "f1", label: "Até R$ 5.000", min: 0, max: 5000 },
  { id: "f2", label: "R$ 5.000 a R$ 8.000", min: 5000, max: 8000 },
  { id: "f3", label: "R$ 8.000 a R$ 12.000", min: 8000, max: 12000 },
  { id: "f4", label: "Acima de R$ 12.000", min: 12000, max: Infinity },
] as const;

// ---------------------------------------------------------------------------
// Datas
// ---------------------------------------------------------------------------
export const dateBR = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

/** Dias do dia `today` até `iso` (ambos AAAA-MM-DD); negativo se já passou. */
export function diasAte(iso: string | null | undefined, today: string): number | null {
  if (!iso) return null;
  return Math.round((Date.parse(`${iso.slice(0, 10)}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
}

export type Prazo = { dias: number; fim: string; nivel: "urgente" | "proximo" | "normal" | "encerrado" };
/** Prazo de inscrição: urgente até 3 dias, próximo até 10. Sem data cadastrada → null (nada é inventado). */
export function prazoOf(c: Pick<Contest, "registrationEnd">, today: string): Prazo | null {
  const dias = diasAte(c.registrationEnd, today);
  if (dias == null || !c.registrationEnd) return null;
  return { dias, fim: c.registrationEnd, nivel: dias < 0 ? "encerrado" : dias <= 3 ? "urgente" : dias <= 10 ? "proximo" : "normal" };
}

// ---------------------------------------------------------------------------
// Certeza da informação e etapa (previstos)
// ---------------------------------------------------------------------------
export type Certeza = { tipo: "confirmada" | "expectativa" | "nao-confirmada"; label: string };
/** Confirmado só quando a equipe marcou; previsão (grupo "Em breve") nunca é apresentada como fato. */
export function certezaOf(c: Pick<Contest, "infoConfirmed" | "status" | "forecast">): Certeza {
  if (c.infoConfirmed) return { tipo: "confirmada", label: "Informação confirmada" };
  if (c.forecast || bucketOf(c.status) === "embreve") return { tipo: "expectativa", label: "Expectativa, não é edital" };
  return { tipo: "nao-confirmada", label: "Ainda não confirmada" };
}

/** Etapas com base real no cadastro: situação (Previsto/Autorizado) e, se a banca já consta, "Banca definida". */
export function etapasOf(c: Pick<Contest, "status" | "banca">): string[] {
  const out: string[] = [];
  if (c.status === "previsto") out.push("Previsto");
  else if (c.status === "autorizado") out.push("Autorizado");
  if (bucketOf(c.status) === "embreve" && c.banca) out.push("Banca definida");
  return out;
}

export const ORGAO_LABEL = (c: Pick<Contest, "name" | "institution" | "orgao">) => c.orgao?.trim() || c.institution;

// ---------------------------------------------------------------------------
// Filtros combinados
// ---------------------------------------------------------------------------
export type Ordem = "relevancia" | "salario" | "prazo";
export interface Filtros {
  q: string;
  uf: string;
  carreira: string;
  escolaridade: string;
  faixa: string;
  banca: string;
  situacao: string;
  org: string;
  favoritos: boolean;
}
export const FILTROS_VAZIOS: Filtros = { q: "", uf: "", carreira: "", escolaridade: "", faixa: "", banca: "", situacao: "", org: "", favoritos: false };

export function filtrosAtivos(f: Filtros): number {
  return (["uf", "carreira", "escolaridade", "faixa", "banca", "situacao", "org"] as const).filter((k) => f[k]).length + (f.favoritos ? 1 : 0);
}

const bancaKey = (v: string | null | undefined) => fold(v ?? "");
export const orgOf = (c: Pick<Contest, "name" | "institution" | "orgao">) => orgImageFor(c.name, c.institution, c.orgao);

/** Vitrine de concursos atual: só Polícia Civil de MG e PRF. */
export const VITRINE_ORGS: readonly string[] = ["pcmg", "prf"];
export const naVitrine = <T extends Pick<Contest, "name" | "institution" | "orgao" | "roleName">>(list: T[]): T[] => soPoliciais(list).filter((c) => VITRINE_ORGS.includes(orgOf(c)?.slug ?? ""));

/** O Aprovum trabalha somente com carreiras policiais: tira da lista tudo o que não for policial. */
export const soPoliciais = <T extends Pick<Contest, "name" | "institution" | "orgao" | "roleName">>(list: readonly T[]): T[] => list.filter((c) => carreiraOf(c) !== "outras");

/** Texto pesquisável: órgão, concurso, cargo, estado (nome e sigla), banca e cidade. */
function haystack(c: Contest): string {
  return fold([c.name, c.institution, c.orgao, c.roleName, c.banca, c.city, c.uf, c.uf ? UF_NAME[c.uf] : null].filter(Boolean).join(" "));
}

export function matches(c: Contest, f: Filtros, favs: ReadonlySet<string>): boolean {
  if (f.q.trim()) {
    const h = haystack(c);
    const words = h.split(" ");
    // Termos curtos (siglas como "SP") só casam no começo de uma palavra, para "sp" não achar "Cebraspe".
    if (!fold(f.q).split(" ").every((t) => (t.length <= 2 ? words.some((w) => w.startsWith(t)) : h.includes(t)))) return false;
  }
  if (f.uf && c.uf !== f.uf) return false;
  if (f.carreira && carreiraOf(c) !== f.carreira) return false;
  if (f.escolaridade && fold(c.education ?? "") !== fold(f.escolaridade)) return false;
  if (f.banca && bancaKey(c.banca) !== bancaKey(f.banca)) return false;
  if (f.situacao && c.status !== f.situacao) return false;
  if (f.org && orgOf(c)?.slug !== f.org) return false;
  if (f.favoritos && !favs.has(c.id)) return false;
  if (f.faixa) {
    const r = FAIXAS.find((x) => x.id === f.faixa);
    const s = salaryRange(c.salary);
    if (!r || !s || s.max < r.min || s.min > r.max) return false;
  }
  return true;
}

/** Relevância: destaque da equipe, informação confirmada, mais vagas e atualização mais recente. */
const relevancia = (a: Contest, b: Contest) =>
  Number(!!b.featured) - Number(!!a.featured) ||
  Number(b.infoConfirmed) - Number(a.infoConfirmed) ||
  (b.vacancies ?? -1) - (a.vacancies ?? -1) ||
  b.infoUpdatedAt.localeCompare(a.infoUpdatedAt);

const FIM = Number.POSITIVE_INFINITY;
export function ordenar(list: readonly Contest[], ordem: Ordem, today: string): Contest[] {
  const out = [...list];
  if (ordem === "salario") {
    out.sort((a, b) => (salaryRange(b.salary)?.max ?? -1) - (salaryRange(a.salary)?.max ?? -1) || relevancia(a, b));
  } else if (ordem === "prazo") {
    // Prazo mais próximo primeiro; quem já passou ou não tem data vai para o fim.
    const k = (c: Contest) => {
      const d = diasAte(c.registrationEnd ?? c.examDate, today);
      return d == null || d < 0 ? FIM : d;
    };
    out.sort((a, b) => k(a) - k(b) || relevancia(a, b));
  } else out.sort(relevancia);
  return out;
}

export interface Secoes {
  abertos: Contest[];
  previstos: Contest[];
  outros: Contest[];
}
export function separar(list: readonly Contest[]): Secoes {
  const s: Secoes = { abertos: [], previstos: [], outros: [] };
  for (const c of list) {
    const b: Bucket = bucketOf(c.status);
    (b === "abertos" ? s.abertos : b === "embreve" ? s.previstos : s.outros).push(c);
  }
  return s;
}

/** Card prioritário: o destaque da equipe; sem destaque, o aberto com o prazo mais próximo (que ainda não passou). */
export function escolherDestaque(abertos: readonly Contest[], today: string): { contest: Contest; motivo: "destaque" | "prazo" } | null {
  const f = abertos.find((c) => c.featured);
  if (f) return { contest: f, motivo: "destaque" };
  const comPrazo = abertos.filter((c) => (diasAte(c.registrationEnd, today) ?? -1) >= 0).sort((a, b) => (diasAte(a.registrationEnd, today) ?? FIM) - (diasAte(b.registrationEnd, today) ?? FIM));
  return comPrazo[0] ? { contest: comPrazo[0], motivo: "prazo" } : null;
}

// ---------------------------------------------------------------------------
// Opções dos filtros: sempre derivadas do que existe no catálogo (com contagem).
// ---------------------------------------------------------------------------
export interface Opcao {
  value: string;
  label: string;
  n: number;
}
function contar(list: readonly Contest[], pick: (c: Contest) => { value: string; label: string } | null): Opcao[] {
  const m = new Map<string, Opcao>();
  for (const c of list) {
    const p = pick(c);
    if (!p) continue;
    const cur = m.get(p.value);
    if (cur) cur.n++;
    else m.set(p.value, { ...p, n: 1 });
  }
  return [...m.values()].sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
}

export interface OpcoesFiltro {
  uf: Opcao[];
  carreira: Opcao[];
  escolaridade: Opcao[];
  faixa: Opcao[];
  banca: Opcao[];
  situacao: Opcao[];
  orgs: Array<{ slug: string; nome: string; logo: string; card: string; n: number }>;
}

export function opcoesDe(list: readonly Contest[], statusLabel: Record<string, string>): OpcoesFiltro {
  const carr = contar(soPoliciais(list), (c) => ({ value: carreiraOf(c), label: CARREIRA_LABEL[carreiraOf(c)] }));
  carr.sort((a, b) => CARREIRAS.findIndex((x) => x.id === a.value) - CARREIRAS.findIndex((x) => x.id === b.value));
  const faixa = FAIXAS.map((r) => ({ value: r.id, label: r.label, n: list.filter((c) => { const s = salaryRange(c.salary); return !!s && s.max >= r.min && s.min <= r.max; }).length })).filter((o) => o.n > 0);
  const orgs = new Map<string, OpcoesFiltro["orgs"][number]>();
  for (const c of list) {
    const o = orgOf(c);
    if (!o) continue;
    const cur = orgs.get(o.slug);
    if (cur) cur.n++;
    else orgs.set(o.slug, { slug: o.slug, nome: o.nome, logo: o.logo, card: o.card, n: 1 });
  }
  return {
    uf: contar(list, (c) => (c.uf ? { value: c.uf, label: `${UF_NAME[c.uf] ?? c.uf}` } : null)),
    carreira: carr,
    escolaridade: contar(list, (c) => (c.education?.trim() ? { value: fold(c.education), label: c.education.trim() } : null)),
    faixa,
    banca: contar(list, (c) => (c.banca?.trim() ? { value: fold(c.banca), label: c.banca.trim() } : null)),
    situacao: contar(list, (c) => ({ value: c.status, label: statusLabel[c.status] ?? c.status })),
    orgs: [...orgs.values()].sort((a, b) => b.n - a.n || a.nome.localeCompare(b.nome, "pt-BR")),
  };
}

/** Edital oficial: o link de detalhes do concurso ou, na falta dele, a fonte cadastrada. */
export function editalUrl(c: Pick<Contest, "detailUrl" | "sourceUrl">): string | null {
  return c.detailUrl || c.sourceUrl || null;
}
