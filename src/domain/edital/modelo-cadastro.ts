/**
 * Modelo "CADASTRAR RAIO-X DE CONCURSO": CONCURSO/CARGO/EDITAL/BANCA no topo, "RAIO-X ESTRATÉGICO POR DISCIPLINA:" com
 * "1. NOME" + "QUESTÕES: 10" + "PRIORIDADE: …" + "CONTEÚDO PROGRAMÁTICO:" + "FOCO ESTRATÉGICO:" + "ESTRATÉGIA:", e os blocos finais
 * (distribuição de prioridades, grupos de dificuldade, plano de estudos, nota mínima…).
 * Aqui ele é convertido para o modelo "ANÁLISE COMPLETA DO EDITAL" que o resto do sistema lê. Puro.
 */
const fold = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();

const BLOCOS: Array<[string, string]> = [
  ["ESTRUTURA DA PROVA", "estrutura"],
  ["DISTRIBUICAO OFICIAL", "distribuicao"],
  ["RAIO-X ESTRATEGICO POR DISCIPLINA", "disciplinas"],
  ["DISTRIBUICAO DE PRIORIDADES", "prioridades"],
  ["GRUPOS DE MAIOR DIFICULDADE", "grupos"],
  ["PLANO DE ESTUDOS", "plano"],
  ["METODO DE ESTUDO", "metodo"],
  ["REVISOES", "revisoes"],
  ["SIMULADOS", "simulados"],
  ["NOTA MINIMA", "notaMinima"],
  ["REFERENCIA COMPETITIVA", "referencia"],
  ["META ESTRATEGICA", "meta"],
  ["PERFIL DE META", "perfil"],
  ["META TOTAL", "metaTotal"],
  ["CONCLUSAO ESTRATEGICA", "conclusao"],
  ["REGRAS DE CATALOGACAO", "regras"],
];

export function ehModeloCadastro(txt: string): boolean {
  return /^\s*CADASTRAR RAIO-?X/im.test(txt) || (/RAIO-?X ESTRAT[ÉE]GICO POR DISCIPLINA/i.test(txt) && /^\s*QUEST[ÕO]ES\s*:\s*\d+/im.test(txt));
}

const horasDe = (s: string): number | null => {
  const h = /(\d+(?:[.,]\d+)?)\s*h(?:oras?)?\b/i.exec(s);
  const m = /(\d+)\s*min/i.exec(s);
  if (!h && !m) return null;
  return (h ? Number(h[1]!.replace(",", ".")) : 0) + (m ? Number(m[1]) / 60 : 0);
};
const fmt = (n: number): string => `${String(Math.round(n * 100) / 100).replace(".", ",")}h`;
const pct = (n: number, tot: number): string => (tot ? `${(Math.round((n / tot) * 10000) / 100).toFixed(2).replace(".", ",")}%` : "0,00%");

export function converterModeloCadastro(txt: string): string | null {
  if (!ehModeloCadastro(txt)) return null;
  const linhas = txt.replace(/\u0000/g, "").split(/\r?\n/).map((l) => l.replace(/\s+/g, " ").trim());

  // cabeçalho (antes do primeiro bloco)
  const cab: Record<string, string> = {};
  const blocos: Record<string, string[]> = {};
  let atualBloco: string | null = null;
  for (const l of linhas) {
    if (!l) continue;
    const f = fold(l);
    const novo = /:$|^[A-ZÀ-Ú0-9 ,/&'’()—–-]+:?$/.test(l) ? BLOCOS.find(([p]) => f.startsWith(p)) : undefined;
    if (novo && /^[A-ZÀ-Ú0-9 ,/&'’()—–:-]+$/.test(l.replace(/:.*$/, ":"))) {
      atualBloco = novo[1];
      blocos[atualBloco] ??= [];
      const resto = l.replace(/^[^:]*:\s*/, "");
      if (resto && resto !== l) blocos[atualBloco]!.push(`${l.slice(0, l.indexOf(":") + 1)} ${resto}`);
      // "NOTA MÍNIMA DO EDITAL:\n35/70" e linhas de uma só linha ("TOTAL: 30 HORAS…") ficam no mesmo bloco
      continue;
    }
    if (!atualBloco) {
      const m = /^(CONCURSO|CARGO|EDITAL|BANCA|TIPO DE FONTE|ORIGEM DOS DADOS|STATUS)\s*:\s*(.*)$/i.exec(l);
      if (m) cab[m[1]!.toUpperCase()] = m[2]!;
      continue;
    }
    blocos[atualBloco]!.push(l);
  }
  const disc = blocos.disciplinas ?? [];
  if (!disc.length) return null;

  // disciplinas
  interface D { nome: string; q: number | null; prioridade: string; focos: string[]; estr: string[]; prog: string[] }
  const ds: D[] = [];
  let d: D | null = null;
  let modo: "desc" | "prog" | "focos" | "estr" = "desc";
  for (let i = 0; i < disc.length; i++) {
    const l = disc[i]!;
    const prox = disc[i + 1] ?? "";
    const h = /^(\d+)\s*[.)]\s+(\S.*)$/.exec(l);
    if (h && /^QUEST[ÕO]ES\s*:\s*\d+/i.test(prox)) {
      d = { nome: h[2]!.replace(/\s*[—–-]\s*\d+\s*quest.*$/i, "").trim(), q: Number(/\d+/.exec(prox)![0]), prioridade: "", focos: [], estr: [], prog: [] };
      ds.push(d);
      modo = "desc";
      i++;
      continue;
    }
    if (!d) continue;
    const n = fold(l);
    const pr = /^PRIORIDADE\s*:\s*(.+)$/i.exec(l);
    if (pr) { d.prioridade = pr[1]!.trim(); continue; }
    if (/^PERCENTUAL\s*:/.test(n)) continue;
    if (/^CONTEUDO PROGRAMATICO/.test(n) && /:/.test(l)) { modo = "prog"; continue; }
    if (/^FOCOS?( ESTRATEGICOS?)?\s*:?$/.test(n) || /^PRINCIPAIS FOCOS/.test(n)) { modo = "focos"; continue; }
    if (/^ESTRATEGIA\s*:/.test(n)) { modo = "estr"; const r = l.replace(/^[^:]*:\s*/, ""); if (r) d.estr.push(r); continue; }
    if (modo === "prog") d.prog.push(l);
    else if (modo === "focos") d.focos.push(l.replace(/^[*•·▪●-]\s*/, ""));
    else if (modo === "estr") d.estr.push(l);
  }
  if (!ds.length) return null;

  // módulos ("Módulo I — Conhecimentos Básicos: 30 questões") → blocos
  const mods: Array<{ nome: string; q: number }> = [];
  for (const l of blocos.estrutura ?? []) {
    const m = /^[*•·-]?\s*M[óo]dulo\s+[IVX\d]+\s*[—–-]\s*(.+?)\s*:\s*(\d+)\s*quest/i.exec(l);
    if (m) mods.push({ nome: m[1]!.trim(), q: Number(m[2]) });
  }
  const blocoDe: string[] = [];
  {
    let mi = 0, acc = 0;
    for (const x of ds) {
      const alvo = mods[mi];
      blocoDe.push(alvo ? alvo.nome.toUpperCase() : "");
      acc += x.q ?? 0;
      if (alvo && acc >= alvo.q) { mi++; acc = 0; }
    }
  }

  const totalQ = ds.reduce((s, x) => s + (x.q ?? 0), 0);
  const ano = /\b(19|20)\d{2}\b/.exec(cab.EDITAL ?? "")?.[0] ?? "";
  const out: string[] = [];
  out.push(`ANÁLISE COMPLETA DO EDITAL — ${cab.CONCURSO ?? ""} | ${cab.CARGO ?? ""}`);
  out.push(`CONCURSO: ${cab.CONCURSO ?? ""}`, `BANCA: ${cab.BANCA ?? ""}`);
  if (ano) out.push(`ANO: ${ano}`);
  if (cab.EDITAL) out.push(`EDITAL: ${cab.EDITAL}`);
  out.push("", "1. ESTRUTURA GERAL DA PROVA");
  for (const l of blocos.estrutura ?? []) out.push(l.replace(/^[*•·-]\s*/, ""));
  if (mods.length) {
    out.push("Bloco\tDisciplinas\tQuestões\tPercentual");
    for (const m of mods) {
      const doBloco = ds.filter((_, i) => blocoDe[i] === m.nome.toUpperCase());
      out.push(`${m.nome}\t${doBloco.length}\t${m.q}\t${pct(m.q, totalQ)}`);
    }
    out.push(`TOTAL\t${ds.length}\t${totalQ}\t100%`);
  }
  out.push("", "2. ANÁLISE POR DISCIPLINA");
  let blocoAtual = "";
  ds.forEach((x, i) => {
    if (blocoDe[i] && blocoDe[i] !== blocoAtual) { blocoAtual = blocoDe[i]!; out.push(blocoAtual); }
    out.push("", `${i + 1}. ${x.nome} — ${x.q ?? 0} QUESTÕES`);
    if (x.prioridade) out.push(`PRIORIDADE: ${x.prioridade}`);
    if (x.focos.length) { out.push("Principais focos de preparação:"); for (const f of x.focos) out.push(`* ${f}`); }
    if (x.estr.length) out.push(`ESTRATÉGIA: ${x.estr.join(" ")}`);
    out.push("CONTEÚDO PROGRAMÁTICO COMPLETO:");
    for (const p of x.prog) out.push(p);
  });

  out.push("", "3. DISTRIBUIÇÃO DE QUESTÕES E PRIORIDADES", "Disciplina\tQuestões\tPercentual");
  for (const x of ds) out.push(`${x.nome}\t${x.q ?? 0}\t${pct(x.q ?? 0, totalQ)}`);
  out.push(`TOTAL\t${totalQ}\t100%`, "CLASSIFICAÇÃO ESTRATÉGICA");
  for (const l of blocos.prioridades ?? []) out.push(l);

  if (blocos.grupos?.length) {
    out.push("", "4. ONDE ESTÁ A MAIOR DIFICULDADE DO EDITAL?");
    for (const l of blocos.grupos) out.push(l.replace(/^(GRUPO\s+\d+\s*[—–:-]+\s*.+?)\s*:\s*$/i, "$1"));
  }

  if (blocos.plano?.length) {
    out.push("", "5. COMO ORGANIZAR O ESTUDO", "Disciplina\tHoras por semana");
    let tot: number | null = null;
    for (const l of blocos.plano) {
      const m = /^(.+?)\s*:\s*(.+)$/.exec(l);
      if (!m) continue;
      const h = horasDe(m[2]!);
      if (/^TOTAL$/i.test(m[1]!.trim())) tot = h ?? Number(/\d+/.exec(m[2]!)?.[0]);
      else if (h != null) out.push(`${m[1]!.trim()}\t${fmt(h)}`);
    }
    if (tot != null && Number.isFinite(tot)) out.push(`TOTAL\t${fmt(tot)}`);
    for (const k of ["metodo", "revisoes", "simulados"] as const) for (const l of blocos[k] ?? []) out.push(l.replace(/^[*•·-]\s*/, ""));
  }

  if (blocos.conclusao?.length) {
    out.push("", "7. CONCLUSÃO ESTRATÉGICA");
    for (const l of blocos.conclusao) out.push(l);
  }

  const corte: string[] = [];
  const nm = (blocos.notaMinima ?? []).join(" ").trim();
  if (nm) corte.push(`NOTA DE CORTE DO CONCURSO ANALISADO: ${nm.replace(/^NOTA M[ÍI]NIMA DO EDITAL\s*:\s*/i, "")} (nota mínima do edital; não é nota de corte de aprovação).`);
  const rf = (blocos.referencia ?? []).join(" ").trim();
  if (rf) corte.push(`LEITURA DA NOTA DE CORTE: ${rf}`);
  const mt = [...(blocos.meta ?? []), ...(blocos.metaTotal ?? [])].join(" ").trim();
  if (mt) corte.push(`META ESTRATÉGICA: ${mt}`);
  if (corte.length) out.push("", "8. NOTA DE CORTE", ...corte);
  return out.join("\n");
}
