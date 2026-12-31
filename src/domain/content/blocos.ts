/**
 * Sistema editorial da aula: reconhece, no texto que já está no catálogo, as formas em que ele é escrito (afirmações de certo ou errado,
 * casos numerados, "pergunta | resposta", fichas por dispositivo, precedentes, lista de domínio) para a tela apresentar cada uma como
 * o que ela é. Puro e conservador: nada é reescrito nem descartado, e o que não se encaixa segue como texto comum.
 */
export type Veredito = "certo" | "errado";
export interface Afirmacao { rotulo: string; texto: string; veredito: Veredito; selo: string; motivo: string }
export interface CasoNumerado { rotulo: string; titulo: string; situacao: string; resposta: string }
export interface PerguntaResposta { pergunta: string; resposta: string }
export interface LinhaFicha { emoji: string; md: string }
export interface Precedente { titulo: string; corte: string | null; partes: Array<{ rotulo: string | null; md: string }> }
export interface ItemDominio { md: string; feito: boolean }

export type Bloco =
  | { t: "texto"; md: string }
  | { t: "julgar"; itens: Afirmacao[] }
  | { t: "casos"; itens: CasoNumerado[] }
  | { t: "perguntas"; itens: PerguntaResposta[]; colunas: [string, string] }
  | { t: "ficha"; linhas: LinhaFicha[] }
  | { t: "precedentes"; itens: Precedente[] }
  | { t: "dominio"; itens: ItemDominio[] };

const limpo = (s: string) => s.replace(/[ \t]+$/gm, "").trim();
const semNegrito = (s: string) => s.replace(/\*\*/g, "").trim();

// ---------- certo ou errado ----------
const VER = "(Errad[oa]|Falso|Falsa|Incorret[oa]|Cert[oa]|Verdadeir[oa]|Corret[oa]|❌|✅)";
/** a afirmação termina em aspas, negrito ou ponto; depois dela vem o veredito, na mesma linha ou na seguinte */
const JULGAMENTO = new RegExp(`^([\\s\\S]*?(?:["”»]\\**|[.!?]["”»]?\\**|\\*\\*))\\s*(?:→\\s*)?(?:Resposta:\\s*|Gabarito:\\s*)?(\\*\\*)?${VER}(?![\\p{L}])\\s*([.:,;—–-]?)(\\*\\*)?\\s*([\\s\\S]*)$`, "iu");
const NUMERO = /^(?:\*\*)?(?:Pegadinha\s+)?(\d{1,3})\s*[.)—–-]\s*/i;
const PEGADINHA = /^\*\*(Pegadinha\s+\d+[^*]*?)\.?\*\*\s*/i;

export function lerAfirmacao(bruto: string): Afirmacao | null {
  const s = limpo(bruto); let rotulo = "", resto = s; const p = PEGADINHA.exec(s);
  if (p) { rotulo = p[1]!.trim(); resto = s.slice(p[0].length); }
  else { const n = NUMERO.exec(s); if (!n) return null; rotulo = n[1]!; resto = s.slice(n[0].length); if (/^\*\*\d/.test(s)) resto = `**${resto}`; }
  const m = JULGAMENTO.exec(resto); if (!m) return null; const texto = semNegrito(m[1]!); if (texto.length < 8 || /\n\s*\n/.test(m[1]!)) return null;
  const selo = m[3]!, veredito: Veredito = /^(certo|certa|verdadeir|corret|✅)/i.test(selo) ? "certo" : "errado"; const motivo = limpo(`${m[4] === "," ? ", " : ""}${m[6]!}`).replace(/^,\s*/, "");
  return { rotulo, texto, veredito, selo, motivo };
}

/** separa um texto em itens que começam por número ("1. ", "**Pegadinha 1") no início da linha */
function itensNumerados(md: string, inicio: RegExp): { antes: string; itens: string[]; depois: string } | null {
  const linhas = md.split("\n"), cortes = linhas.flatMap((l, i) => (inicio.test(l) ? [i] : [])); if (cortes.length < 2) return null;
  const itens = cortes.map((c, k) => linhas.slice(c, cortes[k + 1] ?? linhas.length).join("\n")); let ultimo = itens.pop()!, depois = "";
  // o que vem depois da lista (outro título em negrito, uma tabela…) não pertence ao último item
  const fim = /\n\s*\n(?=\*\*[^*\n]+\*\*\s*\n|[|#>]|- )/.exec(ultimo); if (fim) { depois = ultimo.slice(fim.index).trim(); ultimo = ultimo.slice(0, fim.index); }
  return { antes: linhas.slice(0, cortes[0]).join("\n").trim(), itens: [...itens, ultimo], depois };
}

function julgar(md: string): Bloco[] | null {
  const r = itensNumerados(md, /^(\*\*)?(Pegadinha\s+)?\d{1,3}\s*[.)—–-]\s*\S/i); if (!r) return null; const lidos = r.itens.map(lerAfirmacao), bons = lidos.filter(Boolean).length; if (bons < 2 || bons / lidos.length < 0.6) return null;
  const out: Bloco[] = r.antes ? [{ t: "texto", md: r.antes }] : []; let grupo: Afirmacao[] = [];
  const fechar = () => { if (grupo.length) out.push({ t: "julgar", itens: grupo }); grupo = []; };
  r.itens.forEach((bruto, i) => { const a = lidos[i]; if (a) grupo.push(a); else { fechar(); out.push({ t: "texto", md: limpo(bruto) }); } }); fechar(); if (r.depois) out.push({ t: "texto", md: r.depois });
  return out;
}

// ---------- casos numerados ----------
const CASO = /^(?:#{1,4}\s*)?(\*\*)?\s*((?:Caso|Exemplo|Situação)\s+\d+)\s*(?:[—–:.-]\s*)?/i;
export function lerCaso(bruto: string): CasoNumerado | null {
  const s = limpo(bruto), m = CASO.exec(s); if (!m) return null; let resto = s.slice(m[0].length), titulo = "";
  if (m[1]) { const f = resto.indexOf("**"); if (f < 0) return null; titulo = resto.slice(0, f); resto = resto.slice(f + 2); } else { const q = resto.indexOf("\n"); if (q < 0) return null; titulo = resto.slice(0, q); resto = resto.slice(q); }
  const seta = /(?:^|\n)\s*(?:→|->)\s*(?:\*\*)?(?:Resposta:?)?(?:\*\*)?:?\s*/i.exec(resto) ?? /(?:^|\n)\s*(?:\*\*)?(?:Resposta|Correção|Correta|Resolução|Gabarito)(?:\*\*)?:(?:\*\*)?\s*/i.exec(resto); if (!seta) return null;
  const situacao = limpo(resto.slice(0, seta.index)), resposta = limpo(resto.slice(seta.index + seta[0].length)); if (!situacao || !resposta) return null;
  return { rotulo: m[2]!, titulo: titulo.replace(/[.:]\s*$/, "").trim(), situacao, resposta };
}
function casos(md: string): Bloco[] | null {
  const r = itensNumerados(md, CASO); if (!r) return null; const lidos = r.itens.map(lerCaso); if (lidos.some((c) => !c)) return null;
  return [...(r.antes ? [{ t: "texto", md: r.antes } as const] : []), { t: "casos", itens: lidos as CasoNumerado[] }, ...(r.depois ? [{ t: "texto", md: r.depois } as const] : [])];
}

// ---------- pergunta | resposta ----------
const celulas = (l: string) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
function perguntas(md: string): Bloco[] | null {
  const linhas = md.split("\n"), i = linhas.findIndex((l, k) => /^\s*\|/.test(l) && celulas(l).length === 2 && /pergunta/i.test(celulas(l)[0]!) && /^\s*\|[\s:|-]+\|?\s*$/.test(linhas[k + 1] ?? "")); if (i < 0) return null;
  let f = i + 2; const itens: PerguntaResposta[] = []; while (f < linhas.length && /^\s*\|/.test(linhas[f]!)) { const c = celulas(linhas[f]!); if (c.length !== 2) return null; itens.push({ pergunta: c[0]!, resposta: c[1]! }); f++; } if (itens.length < 2) return null;
  const antes = linhas.slice(0, i).join("\n").trim(), depois = linhas.slice(f).join("\n").trim(), [a, b] = celulas(linhas[i]!); return [...(antes ? [{ t: "texto", md: antes } as const] : []), { t: "perguntas", itens, colunas: [a!, b!] }, ...(depois ? blocosDe(depois, "") : [])];
}

// ---------- ficha por dispositivo: cada linha abre com o seu sinal ----------
const SINAL = /^(📜|📘|🔎|✅|💡|❌|⚠️|⚖️|🚨|🧠|🎯|📅)\s*/u;
function fichas(md: string): Bloco[] | null {
  const linhas = md.split("\n"), out: Bloco[] = []; let texto: string[] = [], ficha: LinhaFicha[] = [], achou = false;
  const largar = () => { if (ficha.length >= 3) { const t = limpo(texto.join("\n")); if (t) out.push({ t: "texto", md: t }); texto = []; out.push({ t: "ficha", linhas: ficha }); achou = true; } else texto.push(...ficha.map((l) => `${l.emoji} ${l.md}`)); ficha = []; };
  for (const l of linhas) { const m = SINAL.exec(l); if (m) ficha.push({ emoji: m[1]!, md: l.slice(m[0].length) }); else { largar(); texto.push(l); } } largar(); const t = limpo(texto.join("\n")); if (t) out.push({ t: "texto", md: t }); return achou ? out : null;
}
/** "📜 texto → 📘 em linguagem simples → …": a própria aula diz o que cada sinal quer dizer */
export function legendaDosSinais(md: string): Record<string, string> {
  const l = md.split("\n").find((x) => (x.match(/→/g)?.length ?? 0) >= 4 && /📜|📘/u.test(x)); if (!l) return {}; const out: Record<string, string> = {};
  for (const parte of l.replace(/^[^📜📘]*/u, "").replace(/\*\*/g, "").split("→")) { const m = /(📜|📘|🔎|✅|💡|❌|⚠️|⚖️|🚨|🧠|🎯)\s*([^.]+)/u.exec(parte); if (m) out[m[1]!] = m[2]!.trim().replace(/^./, (c) => c.toUpperCase()); } return out;
}

// ---------- precedentes ----------
const CORTE = /\b(STF|STJ|TSE|TST|STM|TRF|TJ[A-Z]{2}|Supremo Tribunal Federal|Superior Tribunal de Justiça|Tribunal Superior Eleitoral)\b/;
const EH_PRECEDENTE = /\b(STF|STJ|TSE|TST|STM|Tribunal|Súmula|Tema|HC|RHC|REsp|AREsp|RE|ADI|ADPF|ADC|ARE|Informativo)\b/;
const SIGLA: Record<string, string> = { "Supremo Tribunal Federal": "STF", "Superior Tribunal de Justiça": "STJ", "Tribunal Superior Eleitoral": "TSE" };
const PARTE = /(^|\n|(?<=[.”"»)])\s+)(\*\*)?((?:Tese|Enunciado|Contexto|Aplicação|Limites|Vetores|Entendimento|Fundamento|Referência|Link)(?:\s[^:.\n*]{0,40})?):(\*\*)?\s*/g;
function partes(md: string): Precedente["partes"] {
  const out: Precedente["partes"] = []; let de = 0, rotulo: string | null = null; const guardar = (ate: number) => { const t = limpo(md.slice(de, ate)); if (t) out.push({ rotulo, md: t }); };
  for (const m of md.matchAll(PARTE)) { guardar(m.index); rotulo = m[3]!.trim(); de = m.index + m[0].length; } guardar(md.length); return out;
}
function precedentes(md: string): Bloco[] | null {
  const linhas = md.split("\n"), marca = (l: string) => { const m = /^(?:- |\d+\.\s+)?\*\*([^*\n]+?)\*\*/.exec(l); return !!m && EH_PRECEDENTE.test(m[1]!); }, cortes = linhas.flatMap((l, i) => (marca(l) ? [i] : [])); if (cortes.length < 2) return null;
  const itens: Precedente[] = [], fora: string[] = [];
  cortes.forEach((c, k) => {
    let bruto = linhas.slice(c, cortes[k + 1] ?? linhas.length).join("\n"); const solto = /\n(?=(⚠️|🚨|\*\*(?![^*\n]*\b(Tese|Enunciado|Contexto|Aplicação|Limites|Referência))[^*\n]+\*\*\s*\n|\|))/u.exec(bruto); if (solto && k === cortes.length - 1) { fora.push(bruto.slice(solto.index).trim()); bruto = bruto.slice(0, solto.index); }
    const m = /^(?:- |\d+\.\s+)?\*\*([^*\n]+?)\*\*\s*:?\s*/.exec(bruto)!, titulo = m[1]!.replace(/^\d+\.\s*/, "").replace(/:$/, "").trim(), corpo = bruto.slice(m[0].length).replace(/^·\s*/, "").replace(/\n {2,}/g, "\n"), corte = CORTE.exec(titulo)?.[1] ?? CORTE.exec(corpo)?.[1] ?? null;
    itens.push({ titulo, corte: corte ? (SIGLA[corte] ?? corte) : null, partes: partes(corpo) });
  });
  const antes = linhas.slice(0, cortes[0]).join("\n").trim(); return [...(antes ? [{ t: "texto", md: antes } as const] : []), { t: "precedentes", itens }, ...fora.map((f) => ({ t: "texto", md: f }) as const)];
}

// ---------- lista de domínio ----------
function dominio(md: string): Bloco[] | null {
  const linhas = md.split("\n"), i = linhas.findIndex((l) => /^\s*[-*]\s+\[[ xX]\]\s+/.test(l)); if (i < 0) return null; let f = i; const itens: ItemDominio[] = [];
  while (f < linhas.length) { const m = /^\s*[-*]\s+\[([ xX])\]\s+(.*)$/.exec(linhas[f]!); if (!m) break; itens.push({ md: m[2]!.trim(), feito: m[1] !== " " }); f++; } if (itens.length < 2) return null;
  const antes = linhas.slice(0, i).join("\n").trim(), depois = linhas.slice(f).join("\n").trim(); return [...(antes ? [{ t: "texto", md: antes } as const] : []), { t: "dominio", itens }, ...(depois ? [{ t: "texto", md: depois } as const] : [])];
}

/** O texto de uma seção em blocos editoriais. `kind` é o tipo da seção no catálogo. */
export function blocosDe(md: string, kind: string): Bloco[] {
  const txt = limpo(md); if (!txt) return []; if (/```/.test(txt)) return [{ t: "texto", md: txt }]; // contas têm o próprio passo a passo
  const r = (kind === "pegadinhas" ? julgar(txt) : null) ?? (kind === "exemplos" || kind === "aplicacao" || kind === "pegadinhas" ? casos(txt) : null) ?? (kind === "jurisprudencia" ? precedentes(txt) : null) ?? (kind === "checklist" ? dominio(txt) : null) ?? perguntas(txt) ?? fichas(txt);
  return r ?? [{ t: "texto", md: txt }];
}

// ---------- palavras que mudam o sentido ----------
const ABSOLUTAS = /(?<![\p{L}])(sempre|nunca|jamais|somente|só|apenas|exclusivamente|exclusivo|exclusiva|unicamente|necessariamente|obrigatoriamente|automaticamente|automática|automático|independentemente|qualquer|quaisquer|todo|toda|todos|todas|nenhum|nenhuma|salvo|exceto|vedado|vedada|dispensa|prescinde|imprescindível|totalmente|absoluta|absoluto|não)(?![\p{L}])/giu;
/** Quebra a afirmação nas palavras que costumam decidir a questão (generalizações, exclusões, negações). */
export function palavrasDecisivas(texto: string): Array<{ t: string; chave: boolean }> {
  const out: Array<{ t: string; chave: boolean }> = []; let de = 0; for (const m of texto.matchAll(ABSOLUTAS)) { if (m.index > de) out.push({ t: texto.slice(de, m.index), chave: false }); out.push({ t: m[0], chave: true }); de = m.index + m[0].length; } if (de < texto.length) out.push({ t: texto.slice(de), chave: false }); return out;
}
/** Minutos de leitura de um texto (200 palavras por minuto), no mínimo 1. */
export const minutosDeLeitura = (md: string) => Math.max(1, Math.round((md.replace(/:::exemplo[\s\S]*?:::/g, " ").match(/[\p{L}\d]+/gu)?.length ?? 0) / 200));
