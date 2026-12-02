import "server-only";
import { orgImageFor } from "@/domain/edital/org-images";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "../supabase";
import { auditLog, logEvent } from "../observability";
import { UserFacingError, enforceRateLimit } from "./trails";
import { looksLikeEdital, parseEdital, parseProgrammaticText, type ParsedEdital } from "@/domain/edital/parser";
import { detectContestInfo, detectRoles, detectRole, displayTitle } from "@/domain/edital/info";
import { extractOrgLogo } from "./edital-logo";
import { buildIndex, matchTopic, type CatalogEntry } from "@/domain/edital/match";
import { crossSources } from "@/domain/edital/cross";
import { filterPagesByRole } from "@/domain/edital/role-filter";
import { topicosDe } from "./edital-topicos";
import { caminhoCopia, chaveCopia, ehCopiaPublicada, ehImportada, statsDaCopia, type InfoPublicado } from "@/domain/edital/publicado";
import type { InfoImportada } from "@/domain/edital/importacao";
import { analiseDoBanco } from "@/domain/edital/analise";
import { titleKey as chaveTitulo } from "@/domain/edital/text";
import { COBERTURA_PARA_COMPARTILHAR, LEITURA_V, chaveCargo, podeCompartilhar, validarCompartilhada, type LeituraCompartilhada } from "@/domain/edital/leitura-compartilhada";
import { avancarEspecialista, type EstadoLeitura, type LeituraResumo } from "./edital-especialista";
import type { Identificacao } from "@/domain/edital/especialista";
import { computePriorities, extractScoring, type Priorities } from "@/domain/edital/scoring";

/**
 * APROVUM AI — preparação por edital. Tudo roda aqui, sem IA externa: leitura do PDF, localização do
 * conteúdo programático, correspondência com o catálogo e persistência. O processamento é dividido
 * em etapas curtas e recuperáveis (cada chamada executa UMA etapa e grava eventos reais), então
 * cabe nos limites da Vercel e pode ser retomado sem reenviar o PDF.
 */

export const EDITAL_BUCKET = "editais";
export const MAX_EDITAL_BYTES = 25 * 1024 * 1024;
const MAX_PAGES = 600;
/** Texto do conteúdo programático: sem corte silencioso. O teto só protege a infraestrutura (corpo da requisição na Vercel ≈ 4,5 MB) e avisa o aluno quando passa. */
export const MAX_PROGRAMMATIC_CHARS = 1_500_000;

export type PrepStatus = "recebendo" | "lendo" | "identificando" | "mapeando" | "organizando" | "concluido" | "conferencia" | "erro";
export const PARSER_V = 6;
const STEP_OF: Record<PrepStatus, number> = { recebendo: 1, lendo: 2, identificando: 3, mapeando: 4, organizando: 5, concluido: 6, conferencia: 3, erro: 0 };

export const createInput = z.object({
  fileName: z.string().trim().min(1).max(200),
  size: z.number().int().positive().max(MAX_EDITAL_BYTES),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  contestName: z.string().trim().max(160).optional(),
  roleName: z.string().trim().max(160).optional(),
  board: z.string().trim().max(80).optional(),
  year: z.number().int().min(1990).max(2100).optional(),
  /** Conteúdo programático colado pelo aluno (opcional). */
  content: z.string().max(MAX_PROGRAMMATIC_CHARS).optional(),
});

export interface PrepEvent {
  id: number;
  step: number;
  level: "info" | "ok" | "warn" | "error";
  message: string;
  at: string;
}
export interface PrepStats {
  disciplines?: number;
  topics?: number;
  lessons?: number;
  completa?: number;
  parcial?: number;
  conferencia?: number;
  pendentes?: number;
  coveragePct?: number;
  /** Versão do leitor que montou a estrutura; versões antigas são reanalisadas sem novo envio. */
  parserV?: number;
  failedAt?: PrepStatus;
  errorCode?: string;
  notEdital?: boolean;
  confidence?: number;
  warnings?: string[];
  /** Pasta em "Meus estudos" criada pelo botão Começar estudo. */
  studyFolderId?: string;
  /** Quando os vínculos com o catálogo foram calculados pela última vez (ISO). */
  matchedAt?: string;
  /** Versão da regra de vínculo usada: ao mudar a regra, os editais refazem os vínculos sozinhos. */
  matchV?: number;
  /** O edital tem vários cargos e o aluno ainda não escolheu: a análise espera. */
  needRole?: boolean;
  /** Fontes usadas na análise (rastreabilidade) e divergências entre PDF e texto colado. */
  sources?: { pdf: boolean; text: boolean; role: string | null; roleSource: "aluno" | "edital" | null };
  divergences?: string[];
  /** Questões, pesos e prioridades de estudo lidos do PDF (só o que o edital informa). */
  scoring?: Priorities;
  /** Quem separou as matérias e os tópicos: o Gemini (conferido contra o texto do PDF) ou a leitura estrutural (regras). */
  reader?: "gemini" | "estrutural";
  readerModel?: string;
  /** Auditoria da leitura do especialista: fração do texto do conteúdo programático classificada em tópicos, trechos lidos e o que ficou sem classificação. */
  leitura?: { cobertura: number; trechos: number; descartados: number; naoClassificados: string[] };
  /** Cópia de um edital publicado pelo admin num concurso: a leitura é mantida pela equipe (o aluno não relê nem reanexa). */
  publicado?: InfoPublicado;
  /** Estrutura importada pelo admin a partir da análise do concurso feita no ChatGPT (sem PDF para reler). */
  importado?: { em: string; contestId: string; avisos: string[]; raioX?: import("@/domain/edital/importacao").RaioXExtras };
  /** Como o conteúdo foi separado por cargo (PDF e texto colado). */
  roleFilter?: { role: string | null; pdf?: { applied: boolean; removed: number }; text?: { applied: boolean; removed: number } };
}
export interface PrepSummary {
  id: string;
  title: string;
  contestName: string | null;
  roleName: string | null;
  /** Cargos encontrados no PDF (o aluno escolhe um quando são vários). */
  roleOptions?: string[];
  /** Quantos caracteres de conteúdo programático o aluno colou (0 = nenhum). */
  contentChars?: number;
  /** Texto colado, devolvido só na conferência para o aluno poder corrigir sem perder o que digitou. */
  programmaticText?: string;
  /** Símbolo do órgão tirado do cabeçalho do edital (data URL PNG) — null quando o PDF não traz. */
  orgLogo: string | null;
  board: string | null;
  year: number | null;
  fileName: string;
  fileSize: number;
  pageCount: number | null;
  status: PrepStatus;
  step: number;
  error: string | null;
  stats: PrepStats;
  createdAt: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Row = Record<string, unknown>;
const toSummary = (r: Row): PrepSummary => ({
  id: r.id as string,
  title: displayTitle((r.contest_name as string | null) ?? null, r.file_name as string),
  contestName: (r.contest_name as string | null) ?? null,
  roleName: (r.role_name as string | null) ?? null,
  roleOptions: Array.isArray(r.role_options) ? (r.role_options as unknown[]).filter((x): x is string => typeof x === "string") : [],
  contentChars: typeof r.programmatic_text === "string" ? r.programmatic_text.length : 0,
  ...(r.status === "conferencia" && typeof r.programmatic_text === "string" ? { programmaticText: r.programmatic_text } : {}),
  orgLogo: orgImageFor(r.contest_name as string | null, r.role_name as string | null, r.file_name as string)?.logo ?? (r.org_logo as string | null) ?? null,
  board: (r.board as string | null) ?? null,
  year: (r.contest_year as number | null) ?? null,
  fileName: r.file_name as string,
  fileSize: r.file_size as number,
  pageCount: (r.page_count as number | null) ?? null,
  status: r.status as PrepStatus,
  step: r.step as number,
  error: (r.error as string | null) ?? null,
  stats: (r.stats as PrepStats) ?? {},
  createdAt: r.created_at as string,
});

async function own(userId: string, id: string): Promise<Row> {
  if (!UUID.test(id)) throw new UserFacingError("Preparação não encontrada.", "not_found");
  const { data, error } = await createAdminClient().from("edital_preparations").select("*").eq("id", id).eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) throw new UserFacingError("Preparação não encontrada.", "not_found");
  return data as Row;
}

async function event(prepId: string, userId: string, step: number, message: string, level: PrepEvent["level"] = "info") {
  await createAdminClient().from("edital_events").insert({ preparation_id: prepId, user_id: userId, step, level, message });
}

/** O estado da leitura em andamento só vale enquanto a etapa "identificando" continua: qualquer outra mudança de etapa o descarta. */
async function descartarLeitura(prepId: string) {
  await createAdminClient().from("edital_leitura").delete().eq("preparation_id", prepId);
}
async function carregarLeitura(prepId: string): Promise<EstadoLeitura | null> {
  const r = await createAdminClient().from("edital_leitura").select("estado").eq("preparation_id", prepId).maybeSingle();
  const e = r.data?.estado as EstadoLeitura | undefined;
  return e && e.v === 1 ? e : null;
}
async function gravarLeitura(prepId: string, userId: string, estado: EstadoLeitura) {
  const r = await createAdminClient().from("edital_leitura").upsert({ preparation_id: prepId, user_id: userId, estado, updated_at: new Date().toISOString() }, { onConflict: "preparation_id" });
  if (r.error) throw new Error(r.error.message);
}

/** Leitura já feita (por qualquer aluno) deste mesmo PDF para este cargo: todos recebem exatamente a mesma extração. */
async function lerCompartilhada(hash: string, cargo: string | null): Promise<LeituraCompartilhada | null> {
  const r = await createAdminClient().from("edital_leituras").select("modelo, info, parsed, leitura").eq("file_hash", hash).eq("cargo_key", chaveCargo(cargo)).eq("leitura_v", LEITURA_V).maybeSingle();
  return r.error ? null : validarCompartilhada(r.data);
}
async function gravarCompartilhada(hash: string, cargo: string | null, l: LeituraCompartilhada): Promise<void> {
  const r = await createAdminClient().from("edital_leituras").upsert({ file_hash: hash, cargo_key: chaveCargo(cargo), leitura_v: LEITURA_V, modelo: l.modelo, info: l.info, parsed: l.parsed, leitura: l.leitura }, { onConflict: "file_hash,cargo_key" });
  if (r.error) await logEvent("edital.leitura_compartilhada.erro", { erro: r.error.message.slice(0, 160) });
}

async function setStatus(prepId: string, status: PrepStatus, patch: Record<string, unknown> = {}) {
  if (status !== "organizando" && status !== "concluido") await descartarLeitura(prepId).catch(() => undefined);
  const { error } = await createAdminClient().from("edital_preparations").update({ status, step: STEP_OF[status] || 1, updated_at: new Date().toISOString(), ...patch }).eq("id", prepId);
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Envio
// ---------------------------------------------------------------------------

/** Cria a preparação e devolve o endereço assinado para o navegador enviar o PDF direto ao armazenamento. */
export async function createPreparation(userId: string, raw: unknown): Promise<{ id: string; existing: boolean; upload: { path: string; token: string } | null }> {
  const input = createInput.safeParse(raw);
  if (!input.success) throw new UserFacingError("Arquivo inválido. Envie um PDF de até 25 MB.", "invalid_input");
  const v = input.data;
  if (!/\.pdf$/i.test(v.fileName)) throw new UserFacingError("Envie o edital em PDF.", "invalid_input");
  await enforceRateLimit(userId, "edital_novo", 6, 3600);
  const db = createAdminClient();
  // Mesmo edital já enviado por este aluno: reaproveita (sem duplicar nem reprocessar).
  const dup = await db.from("edital_preparations").select("id, status, programmatic_text, role_name, stats").eq("user_id", userId).eq("file_hash", v.hash).maybeSingle();
  if (dup.data) {
    // Mesmo edital reenviado: nada de vínculos nem disciplinas novos. Se o aluno trouxe texto/cargo diferentes, só atualiza e refaz a análise do mesmo registro.
    const content = v.content?.replace(/\u0000/g, "").trim() || null;
    const changed = (content && content !== dup.data.programmatic_text) || (v.roleName && v.roleName !== dup.data.role_name);
    // Edital lido antes só pela leitura estrutural: com o especialista (Gemini) configurado, refaz a leitura do mesmo registro.
    const semEspecialista = !!process.env.GEMINI_API_KEY && (dup.data.stats as PrepStats | null)?.reader !== "gemini";
    if (changed) {
      await db.from("edital_preparations").update({ ...(content ? { programmatic_text: content } : {}), ...(v.roleName ? { role_name: v.roleName } : {}), updated_at: new Date().toISOString() }).eq("id", dup.data.id as string);
      if (dup.data.status === "concluido" || dup.data.status === "conferencia") await setStatus(dup.data.id as string, "identificando", { error: null });
    } else if (semEspecialista && dup.data.status === "concluido") {
      await setStatus(dup.data.id as string, "identificando", { error: null });
    }
    return { id: dup.data.id as string, existing: true, upload: null };
  }
  const id = crypto.randomUUID();
  const path = `${userId}/${id}.pdf`;
  const ins = await db.from("edital_preparations").insert({
    id,
    user_id: userId,
    contest_name: v.contestName || null,
    role_name: v.roleName || null,
    programmatic_text: v.content?.replace(/\u0000/g, "").trim() || null,
    board: v.board || null,
    contest_year: v.year ?? null,
    file_name: v.fileName,
    file_size: v.size,
    file_hash: v.hash,
    file_path: path,
  });
  if (ins.error) throw new Error(ins.error.message);
  const signed = await db.storage.from(EDITAL_BUCKET).createSignedUploadUrl(path);
  if (signed.error || !signed.data) {
    await db.from("edital_preparations").delete().eq("id", id);
    throw new UserFacingError("Não foi possível preparar o envio agora. Tente novamente.", "storage");
  }
  await auditLog(db, { actorId: userId, userId, action: "edital.criado", entity: "edital_preparations", entityId: id }).catch(() => {});
  // Edital igual ao de outro aluno: já nasce ligado à análise estratégica dele (publicada = entregue na hora).
  await import("./strategic").then((m) => m.linkByFileHash(id)).catch(() => null);
  return { id, existing: false, upload: { path, token: signed.data.token } };
}

// ---------------------------------------------------------------------------
// Etapas
// ---------------------------------------------------------------------------

export async function loadCatalog(): Promise<CatalogEntry[]> {
  const { data, error } = await createAdminClient().from("catalog_topics").select("id, title, aliases, discipline_mode, topic_group, law_code, articles").eq("status", "publicado").limit(5000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((r) => ({
    id: r.id as string,
    title: r.title as string,
    aliases: (r.aliases as string[] | null) ?? [],
    mode: r.discipline_mode as string,
    group: (r.topic_group as string | null) ?? null,
    lawCode: (r.law_code as string | null) ?? null,
    articles: (r.articles as string[] | null) ?? [],
  }));
}

async function stageReceive(p: Row) {
  const userId = p.user_id as string;
  const id = p.id as string;
  const db = createAdminClient();
  const dl = await db.storage.from(EDITAL_BUCKET).download(p.file_path as string);
  if (dl.error || !dl.data) throw new UserFacingError("O arquivo ainda não chegou ao armazenamento. Envie o PDF novamente.", "upload_missing");
  const buf = Buffer.from(await dl.data.arrayBuffer());
  if (buf.length > MAX_EDITAL_BYTES) throw new UserFacingError("O PDF passa de 25 MB.", "too_big");
  if (buf.subarray(0, 5).toString("latin1") !== "%PDF-") {
    await db.storage.from(EDITAL_BUCKET).remove([p.file_path as string]).catch(() => {});
    throw new UserFacingError("O arquivo não é um PDF válido.", "not_pdf");
  }
  const hash = createHash("sha256").update(buf).digest("hex");
  if (hash !== p.file_hash) throw new UserFacingError("O arquivo recebido não confere com o enviado. Envie novamente.", "hash_mismatch");
  await event(id, userId, 1, "Edital recebido.", "ok");
  await event(id, userId, 1, `Documento validado (${(buf.length / 1048576).toFixed(1)} MB).`, "ok");
  await setStatus(id, "lendo");
}

async function stageRead(p: Row) {
  const userId = p.user_id as string;
  const id = p.id as string;
  const db = createAdminClient();
  const hash = p.file_hash as string;
  const cached = await db.from("edital_extractions").select("page_count, chars").eq("file_hash", hash).maybeSingle();
  if (cached.data) {
    await event(id, userId, 2, `Leitura reaproveitada: ${cached.data.page_count} páginas já processadas deste edital.`, "ok");
    await setStatus(id, "identificando", { page_count: cached.data.page_count });
    return;
  }
  const dl = await db.storage.from(EDITAL_BUCKET).download(p.file_path as string);
  if (dl.error || !dl.data) throw new UserFacingError("Não consegui abrir o PDF guardado. Envie novamente.", "upload_missing");
  const { extractText, getDocumentProxy } = await import("unpdf");
  let pages: string[];
  try {
    const pdf = await getDocumentProxy(new Uint8Array(await dl.data.arrayBuffer()));
    if (pdf.numPages > MAX_PAGES) throw new UserFacingError(`O PDF tem ${pdf.numPages} páginas (limite: ${MAX_PAGES}).`, "too_big");
    const r = await extractText(pdf, { mergePages: false });
    pages = r.text.map((t) => t.replace(/\u0000/g, ""));
  } catch (e) {
    if (e instanceof UserFacingError) throw e;
    throw new UserFacingError("Não consegui ler este PDF (protegido ou corrompido).", "unreadable");
  }
  const chars = pages.reduce((n, t) => n + t.length, 0);
  await event(id, userId, 2, `${pages.length} páginas lidas.`, "ok");
  if (chars < 200 || chars / Math.max(1, pages.length) < 40) {
    await event(id, userId, 2, "O PDF não tem texto selecionável (parece digitalizado).", "error");
    throw new UserFacingError("Este PDF parece digitalizado (imagem) e não tem texto para leitura. Use a conferência manual para colar o conteúdo programático.", "no_text");
  }
  // O texto de TODAS as páginas fica guardado (cache por hash): se a seção for mal localizada, dá para reler sem novo upload.
  // A análise, porém, só considera a seção do conteúdo programático (parseEdital isola essa parte).
  const found = parseEdital(pages);
  if (found.found && found.sectionPages) {
    await event(id, userId, 2, `Conteúdo programático localizado (págs. ${found.sectionPages[0]}–${found.sectionPages[1]}). O restante do edital não será analisado.`, "ok");
  } else {
    await event(id, userId, 2, "Não localizei o conteúdo programático com segurança; ele será conferido na próxima etapa.", "warn");
  }
  const ins = await db.from("edital_extractions").upsert({ file_hash: hash, page_count: pages.length, pages, chars }, { onConflict: "file_hash" });
  if (ins.error) throw new Error(ins.error.message);
  await setStatus(id, "identificando", { page_count: pages.length });
}

async function persistParsed(p: Row, parsed: ParsedEdital, manual: boolean) {
  const userId = p.user_id as string;
  const id = p.id as string;
  const db = createAdminClient();
  await db.from("edital_disciplines").delete().eq("preparation_id", id); // cascata limpa tópicos e vínculos
  let nTopics = 0;
  for (const [i, d] of parsed.disciplines.entries()) {
    const disc = await db.from("edital_disciplines").insert({ preparation_id: id, user_id: userId, position: i, name: d.name.slice(0, 160), discipline_mode: d.mode, source_page: manual ? null : d.page }).select("id").single();
    if (disc.error || !disc.data) throw new Error(disc.error?.message ?? "disciplina");
    const rows = d.topics.map((t, k) => ({ preparation_id: id, discipline_id: disc.data.id, user_id: userId, position: k, code: t.code, depth: Math.min(t.depth, 6), title: t.title, title_key: t.titleKey, source_page: manual ? null : t.page }));
    for (let o = 0; o < rows.length; o += 400) {
      const ins = await db.from("edital_topics").insert(rows.slice(o, o + 400));
      if (ins.error) throw new Error(ins.error.message);
    }
    nTopics += rows.length;
  }
  const stats = { ...((p.stats as PrepStats) ?? {}), parserV: PARSER_V, disciplines: parsed.disciplines.length, topics: nTopics, confidence: Math.round(parsed.confidence * 100) / 100, warnings: parsed.warnings.slice(0, 6) };
  const range = parsed.sectionPages ? `[${parsed.sectionPages[0]},${parsed.sectionPages[1] + 1})` : null;
  await setStatus(id, "mapeando", { stats, section_pages: range, error: null });
  await event(id, userId, 3, manual ? "Conteúdo programático recebido na conferência manual." : `Conteúdo programático localizado${parsed.sectionPages ? ` (págs. ${parsed.sectionPages[0]}–${parsed.sectionPages[1]})` : ""}.`, "ok");
  await event(id, userId, 3, `${parsed.disciplines.length} disciplinas identificadas.`, "ok");
  await event(id, userId, 3, `${nTopics} tópicos encontrados.`, "ok");
}

/** Preenche nome do concurso, banca e ano pelo texto do edital, sem sobrescrever o que o aluno informou. */
async function fillInfo(p: Row, pages: string[]) {
  try {
    const info = detectContestInfo(pages);
    const patch: Record<string, unknown> = {};
    if (!p.contest_name && info.contestName) patch.contest_name = info.contestName;
    if (!p.board && info.board) patch.board = info.board;
    if (!p.contest_year && info.year) patch.contest_year = info.year;
    if (!p.role_name) {
      const role = detectRole(pages);
      if (role) patch.role_name = role;
    }
    if (!Object.keys(patch).length) return;
    await createAdminClient().from("edital_preparations").update(patch).eq("id", p.id as string);
    Object.assign(p, patch);
    if (patch.contest_name) await event(p.id as string, p.user_id as string, 3, `Concurso identificado: ${patch.contest_name as string}.`, "ok");
    if (patch.role_name) await event(p.id as string, p.user_id as string, 3, `Cargo identificado: ${patch.role_name as string}.`, "ok");
  } catch {
    /* identificar o nome é um extra: nunca derruba o processamento */
  }
}

/** Preparações antigas sem nome: tenta identificar pelo texto já extraído (reaproveitado pelo hash). */
export async function backfillInfo(rows: Row[]): Promise<void> {
  for (const r of rows) {
    if (r.status === "erro" || r.status === "recebendo") continue;
    if (r.contest_name && r.role_name) continue;
    if (r.contest_name && r.extras_checked) continue; // cargo já procurado uma vez e não havia um só
    const ex = await createAdminClient().from("edital_extractions").select("pages").eq("file_hash", r.file_hash as string).maybeSingle();
    if (ex.data) await fillInfo(r, ex.data.pages as string[]);
  }
  // Símbolo do órgão: procurado uma única vez por preparação (inclusive nas antigas).
  await Promise.all(rows.filter((r) => !r.extras_checked && r.status !== "recebendo").slice(0, 6).map((r) => fillLogo(r)));
}

/** Tira o brasão/logo do cabeçalho do PDF e grava (uma vez). Nunca derruba o processamento. */
async function fillLogo(p: Row): Promise<void> {
  try {
    const db = createAdminClient();
    let logo: string | null = null;
    const dl = await db.storage.from(EDITAL_BUCKET).download(p.file_path as string);
    if (!dl.error && dl.data) logo = await extractOrgLogo(new Uint8Array(await dl.data.arrayBuffer()));
    const patch: Record<string, unknown> = { extras_checked: true };
    if (logo && !p.org_logo) patch.org_logo = logo;
    const up = await db.from("edital_preparations").update(patch).eq("id", p.id as string);
    if (!up.error) Object.assign(p, patch);
  } catch {
    /* símbolo é um extra */
  }
}

async function stageIdentify(p: Row) {
  const userId = p.user_id as string;
  const id = p.id as string;
  const db = createAdminClient();
  const ex = await db.from("edital_extractions").select("pages").eq("file_hash", p.file_hash as string).maybeSingle();
  if (ex.error || !ex.data) throw new UserFacingError("A leitura do edital não foi encontrada. Retome o processamento.", "extraction_missing");
  const pages = ex.data.pages as string[];
  // Leitura em andamento (o especialista trabalha em várias chamadas): não repete o que já foi feito nas anteriores.
  const emAndamento = await carregarLeitura(id);
  if (!emAndamento) {
    await fillInfo(p, pages);
    if (!p.extras_checked) await fillLogo(p);
  }

  // O Gemini, como especialista, lê o edital COMPLETO e separa matérias e tópicos, conferidos no texto do PDF e auditados quanto à cobertura.
  // Se ele falhar ou não estiver configurado, segue a leitura estrutural abaixo, sem inventar nada.
  type Esp = { ok: true; modelo: string; info: Identificacao; parsed: ParsedEdital | null; leitura: LeituraResumo } | { ok: false; motivo: string };
  let esp: Esp = { ok: false, motivo: "sem_chave" };
  const hash = p.file_hash as string;
  const cargoLeitura = (p.role_name as string | null) ?? null;
  const compartilhada = emAndamento ? null : await lerCompartilhada(hash, cargoLeitura).catch(() => null);
  if (compartilhada) {
    esp = { ok: true, modelo: compartilhada.modelo, info: compartilhada.info, parsed: compartilhada.parsed, leitura: compartilhada.leitura };
    await event(id, userId, 3, "Este edital já foi lido pelo especialista: usei a mesma extração gravada (sem nova leitura).", "ok");
  } else if (process.env.GEMINI_API_KEY?.trim()) {
    if (!emAndamento) await event(id, userId, 3, "Especialista Gemini lendo o edital completo e separando o conteúdo programático…", "info");
    const hint = !emAndamento || emAndamento.fase === "identificar" ? (parseEdital(pages).sectionPages ?? null) : null;
    const passo = await avancarEspecialista(pages, (p.role_name as string | null) ?? null, emAndamento, hint, {
      salvar: (e) => gravarLeitura(id, userId, e),
      avisar: (m, n) => event(id, userId, 3, m, n ?? "info"),
    }).catch((): { tipo: "falhou"; motivo: string } => ({ tipo: "falhou", motivo: "erro" }));
    if (passo.tipo === "continua") return; // a etapa segue na próxima chamada, de onde parou
    esp = passo.tipo === "pronto" ? (passo.precisaCargo ? { ok: true, modelo: passo.modelo, info: passo.info, parsed: null, leitura: passo.leitura } : { ok: true, modelo: passo.modelo, info: passo.info, parsed: passo.parsed, leitura: passo.leitura }) : { ok: false, motivo: passo.motivo };
    // Leitura boa: fica gravada para todo aluno que anexar o mesmo edital (mesmo PDF e cargo) receber exatamente a mesma extração.
    if (esp.ok && podeCompartilhar(esp.parsed, esp.leitura.cobertura)) {
      await gravarCompartilhada(hash, cargoLeitura, { modelo: esp.modelo, info: esp.info, parsed: esp.parsed, leitura: esp.leitura });
    } else if (esp.ok && esp.parsed) {
      await event(id, userId, 3, `A leitura cobriu ${Math.round(esp.leitura.cobertura * 100)}% do texto (abaixo de ${Math.round(COBERTURA_PARA_COMPARTILHAR * 100)}%): vale para esta preparação, mas não será reaproveitada por outros alunos.`, "warn");
    }
  }
  if (esp.ok && esp.info.concurso && !p.contest_name) { p.contest_name = esp.info.concurso; await db.from("edital_preparations").update({ contest_name: esp.info.concurso }).eq("id", id); }
  if (esp.ok && esp.info.banca && !p.board) { p.board = esp.info.banca; await db.from("edital_preparations").update({ board: esp.info.banca }).eq("id", id); }
  if (esp.ok && esp.info.ano && !p.contest_year) { p.contest_year = esp.info.ano; await db.from("edital_preparations").update({ contest_year: esp.info.ano }).eq("id", id); }
  if (!esp.ok && esp.motivo !== "sem_chave") await event(id, userId, 3, `Especialista indisponível (${esp.motivo === "cobertura_baixa" ? "a leitura não cobriu o texto do edital" : esp.motivo === "secao_muito_grande" || esp.motivo === "edital_muito_grande" ? "o conteúdo é grande demais para a leitura por IA" : "sem resposta da IA"}): usei a leitura estrutural do edital.`, "warn");

  // Cargos do edital: guardados para o aluno escolher. Com vários cargos e nenhum escolhido, a análise espera.
  const roles = (esp.ok && esp.info.cargos.length ? esp.info.cargos : detectRoles(pages)).slice(0, 40);
  if (roles.length && JSON.stringify(roles) !== JSON.stringify(p.role_options ?? [])) {
    await db.from("edital_preparations").update({ role_options: roles }).eq("id", id);
    p.role_options = roles;
  }
  // Conteúdo comum a todos os cargos (o especialista já separou as matérias): não precisa escolher cargo.
  const conteudoComum = esp.ok && !!esp.parsed && !p.role_name;
  if (!p.role_name && roles.length > 1 && !conteudoComum) {
    await event(id, userId, 3, `O edital tem ${roles.length} cargos. Escolha o seu para continuar.`, "warn");
    await setStatus(id, "conferencia", { stats: { ...((p.stats as PrepStats) ?? {}), needRole: true, notEdital: false } });
    return;
  }

  // Só o conteúdo do cargo escolhido: blocos de outros cargos ficam de fora (PDF e texto colado).
  let pdfPages = pages;
  let typedText = typeof p.programmatic_text === "string" && p.programmatic_text.trim() ? (p.programmatic_text as string) : null;
  const roleFilter: { role: string | null; pdf?: { applied: boolean; removed: number }; text?: { applied: boolean; removed: number } } = { role: (p.role_name as string | null) ?? null };
  if (p.role_name && roles.length > 1) {
    const fp = filterPagesByRole(pages, p.role_name as string, roles);
    pdfPages = fp.pages;
    roleFilter.pdf = { applied: fp.applied, removed: fp.removedLines };
    if (typedText) {
      const ft = filterPagesByRole([typedText], p.role_name as string, roles);
      typedText = ft.pages[0] ?? typedText;
      roleFilter.text = { applied: ft.applied, removed: ft.removedLines };
    }
    const sep = fp.applied || roleFilter.text?.applied;
    await event(id, userId, 3, sep ? `Conteúdo separado para o cargo ${fp.target}: ${(fp.removedLines + (roleFilter.text?.removed ?? 0)).toLocaleString("pt-BR")} linhas de outros cargos foram ignoradas.` : `Não encontrei títulos de cargo no conteúdo programático; usei o conteúdo inteiro. Confira se ele é do cargo ${fp.target}.`, sep ? "ok" : "warn");
  }
  const pdf = esp.ok && esp.parsed ? esp.parsed : parseEdital(pdfPages);
  if (esp.ok && esp.parsed) await event(id, userId, 3, `Especialista (${esp.modelo}) separou ${esp.parsed.disciplines.length} matérias e ${esp.parsed.disciplines.reduce((n, d) => n + d.topics.length, 0).toLocaleString("pt-BR")} tópicos; ${Math.round(esp.leitura.cobertura * 100)}% do texto do conteúdo programático foi classificado.`, "ok");
  const typed = typedText ? parseProgrammaticText(typedText) : null;
  const cross = crossSources(pdf, typed);
  const parsed = cross.parsed;
  const usable = cross.used.text || (pdf.found && pdf.confidence >= 0.4 && pdf.disciplines.length > 0);
  if (!usable) {
    const notEdital = !looksLikeEdital(pages);
    const msg = notEdital ? "Este arquivo não parece ser um edital de concurso (não há inscrições, cargos, vagas ou banca)." : (pdf.warnings[0] ?? "Não localizei o conteúdo programático com segurança.");
    await event(id, userId, 3, msg, "warn");
    await event(id, userId, 3, notEdital ? "Envie o PDF do edital oficial." : "Precisamos da sua conferência para continuar.", "warn");
    await setStatus(id, "conferencia", { stats: { ...((p.stats as PrepStats) ?? {}), needRole: false, warnings: [msg, ...pdf.warnings.slice(1)], notEdital } });
    return;
  }
  if (typed && !cross.used.text) await event(id, userId, 3, "Não consegui identificar disciplinas no texto colado; usei o PDF.", "warn");
  if (cross.used.text) await event(id, userId, 3, cross.used.pdf ? "Conteúdo programático do PDF cruzado com o texto informado." : "Conteúdo programático lido do texto informado.", "ok");
  for (const d of cross.divergences.slice(0, 8)) await event(id, userId, 3, `Divergência: ${d}`, "warn");
  await persistParsed(p, parsed, cross.used.text);
  const discNames = parsed.disciplines.map((d) => d.name);
  const scoring = computePriorities(discNames, extractScoring(pdfPages, discNames));
  await event(id, userId, 3, scoring.basis === "nao_disponivel" ? "O edital não informa questões por disciplina: prioridade quantitativa indisponível." : `Questões e pesos lidos do edital (${scoring.rows.filter((r) => r.priority).length} disciplinas classificadas).`, scoring.basis === "nao_disponivel" ? "warn" : "ok");
  const fresh = await own(userId, id);
  const sources = { pdf: cross.used.pdf, text: cross.used.text, role: (fresh.role_name as string | null) ?? null, roleSource: fresh.role_name ? (p.role_name ? "aluno" : "aluno") : null };
  const leitor = esp.ok && esp.parsed && cross.used.pdf ? { reader: "gemini" as const, readerModel: esp.modelo, leitura: { ...esp.leitura, cobertura: Math.round(esp.leitura.cobertura * 100) / 100 } } : { reader: "estrutural" as const };
  await db.from("edital_preparations").update({ sources, stats: { ...((fresh.stats as PrepStats) ?? {}), needRole: false, sources, roleFilter, scoring, divergences: cross.divergences.slice(0, 12), ...leitor } }).eq("id", id);
}

/**
 * O aluno escolheu (ou digitou) o cargo. Se a análise estava esperando por isso, ela continua de onde parou.
 * Em análise já concluída, só registra o cargo (a seleção por cargo entra na análise na etapa seguinte).
 */
export async function chooseRole(userId: string, id: string, role: unknown): Promise<PrepSummary> {
  const p = await own(userId, id);
  const r = typeof role === "string" ? role.replace(/\s+/g, " ").trim().slice(0, 160) : "";
  if (r.length < 3) throw new UserFacingError("Informe o cargo pretendido.", "invalid_input");
  const db = createAdminClient();
  const st = (p.stats as PrepStats) ?? {};
  const up = await db.from("edital_preparations").update({ role_name: r, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (up.error) throw new Error(up.error.message);
  await event(id, userId, 3, `Cargo selecionado: ${r}.`, "ok");
  if (p.status === "conferencia" && st.needRole) await setStatus(id, "identificando", { error: null, stats: { ...st, needRole: false } });
  else if (p.status === "concluido" && r !== p.role_name && ((p.role_options as unknown[] | null)?.length ?? 0) > 1) await setStatus(id, "identificando", { error: null }); // cargo trocado: refaz a análise do mesmo registro
  await import("./strategic").then((m) => m.linkPreparationToExam(id, { force: true })).catch(() => null);
  return toSummary(await own(userId, id));
}

/** Recalcula os vínculos do edital com as aulas PUBLICADAS hoje no catálogo (sem eventos nem mudança de etapa). */
async function applyMatches(p: Row) {
  const id = p.id as string;
  const db = createAdminClient();
  const catalog = await loadCatalog();
  const idx = buildIndex(catalog);
  const discs = await db.from("edital_disciplines").select("id, discipline_mode").eq("preparation_id", id);
  const modeOf = new Map(((discs.data ?? []) as Row[]).map((d) => [d.id as string, (d.discipline_mode as string | null) ?? null]));
  const tops = await topicosDe(db, id, "id, discipline_id, title, depth, position");
  if (tops.error) throw new Error(tops.error.message);
  const idsTopicos = ((tops.data ?? []) as Row[]).map((t) => t.id as string);
  for (let o = 0; o < idsTopicos.length; o += 300) await db.from("edital_topic_lessons").delete().in("topic_id", idsTopicos.slice(o, o + 300));
  const links: Array<{ topic_id: string; catalog_topic_id: string; coverage: string; score: number }> = [];
  const lessonIds = new Set<string>();
  const counts = { completa: 0, parcial: 0, conferencia: 0, nao_encontrado: 0 };
  const updates = new Map<string, Array<{ id: string; score: number }>>();
  // Tópico-pai de cada assunto (o mais próximo acima, com nível menor, na mesma disciplina): é o contexto da hierarquia.
  const stacks = new Map<string, Array<{ depth: number; title: string }>>();
  for (const t of (tops.data ?? []) as Row[]) {
    const did = t.discipline_id as string;
    const depth = (t.depth as number | null) ?? 1;
    const stack = (stacks.get(did) ?? []).filter((x) => x.depth < depth);
    const parent = stack[stack.length - 1]?.title ?? null;
    stack.push({ depth, title: t.title as string });
    stacks.set(did, stack);
    const r = matchTopic(idx, t.title as string, modeOf.get(did) ?? null, parent);
    counts[r.status]++;
    const list = updates.get(r.status) ?? [];
    list.push({ id: t.id as string, score: r.score });
    updates.set(r.status, list);
    for (const l of r.links) {
      links.push({ topic_id: t.id as string, catalog_topic_id: l.catalogId, coverage: l.coverage, score: l.score });
      lessonIds.add(l.catalogId);
    }
  }
  for (const [status, list] of updates) {
    for (let o = 0; o < list.length; o += 200) {
      await Promise.all(list.slice(o, o + 200).map(async (u) => {
        const up = await db.from("edital_topics").update({ match_status: status, score: u.score }).eq("id", u.id);
        if (up.error) throw new Error(up.error.message);
      }));
    }
  }
  for (let o = 0; o < links.length; o += 400) {
    const ins = await db.from("edital_topic_lessons").insert(links.slice(o, o + 400));
    if (ins.error) throw new Error(ins.error.message);
  }
  const total = (tops.data ?? []).length;
  const covered = counts.completa + counts.parcial;
  const stats: PrepStats = {
    ...((p.stats as PrepStats) ?? {}),
    lessons: lessonIds.size,
    completa: counts.completa,
    parcial: counts.parcial,
    conferencia: counts.conferencia,
    pendentes: counts.nao_encontrado,
    coveragePct: total ? Math.round(((counts.completa + (covered - counts.completa) * 0.5) / total) * 100) : 0,
    matchedAt: new Date().toISOString(),
    matchV: MATCH_VERSION,
  };
  return { stats, counts, lessons: lessonIds.size };
}

async function stageMap(p: Row) {
  const userId = p.user_id as string;
  const id = p.id as string;
  await event(id, userId, 4, "Consultando catálogo de aulas.", "info");
  const { stats, counts, lessons } = await applyMatches(p);
  await setStatus(id, "organizando", { stats });
  await event(id, userId, 4, `${lessons} aulas correspondentes localizadas.`, "ok");
  if (counts.conferencia) await event(id, userId, 4, `${counts.conferencia} conteúdos necessitam de conferência.`, "warn");
  if (counts.nao_encontrado) await event(id, userId, 4, `${counts.nao_encontrado} conteúdos sem aula no catálogo (pendentes).`, "warn");
}

const MATCH_VERSION = 9;
const refreshing = new Set<string>();
/**
 * Aulas catalogadas DEPOIS do envio do edital: se o catálogo publicado mudou desde o último vínculo,
 * refaz os vínculos (rápido, sem IA e sem reler o PDF). Devolve true quando atualizou.
 */
export async function refreshMatchesIfStale(userId: string, id: string): Promise<boolean> {
  const p = await own(userId, id);
  if (p.status !== "concluido" || refreshing.has(id)) return false;
  const st = (p.stats as PrepStats) ?? {};
  const db = createAdminClient();
  const last = await db.from("catalog_topics").select("updated_at").eq("status", "publicado").order("updated_at", { ascending: false }).limit(1).maybeSingle();
  const catalogAt = (last.data as Row | null)?.updated_at as string | undefined;
  const ruleChanged = (st.matchV ?? 1) < MATCH_VERSION;
  if (!ruleChanged && (!catalogAt || (st.matchedAt && new Date(st.matchedAt).getTime() >= new Date(catalogAt).getTime()))) return false;
  refreshing.add(id);
  try {
    const { stats } = await applyMatches(p);
    await db.from("edital_preparations").update({ stats }).eq("id", id);
    return true;
  } finally {
    refreshing.delete(id);
  }
}

async function stageOrganize(p: Row) {
  const userId = p.user_id as string;
  const id = p.id as string;
  const db = createAdminClient();
  const tops = await topicosDe(db, id, "id, match_status");
  if (tops.error) throw new Error(tops.error.message);
  const total = (tops.data ?? []).length;
  const covered = ((tops.data ?? []) as Row[]).filter((t) => t.match_status === "completa" || t.match_status === "parcial").length;
  const full = ((tops.data ?? []) as Row[]).filter((t) => t.match_status === "completa").length;
  const idsT = ((tops.data ?? []) as Row[]).map((t) => t.id as string);
  let nLinks = 0;
  for (let o = 0; o < idsT.length; o += 300) nLinks += (await db.from("edital_topic_lessons").select("topic_id", { count: "exact", head: true }).in("topic_id", idsT.slice(o, o + 300))).count ?? 0;
  const linked = { count: nLinks };
  await event(id, userId, 5, "Disciplinas ordenadas conforme o edital.", "ok");
  await event(id, userId, 5, `Vínculos com as aulas originais conferidos (${linked.count ?? 0}).`, "ok");
  const stats = { ...((p.stats as PrepStats) ?? {}), coveragePct: total ? Math.round(((full + (covered - full) * 0.5) / total) * 100) : 0 };
  await setStatus(id, "concluido", { stats });
  await event(id, userId, 6, "Preparação estruturada com sucesso.", "ok");
  // Raio-X: liga ao concurso do catálogo estratégico (ou cria "aguardando análise" para o admin).
  await import("./strategic").then((m) => m.linkPreparationToExam(id)).catch(() => null);
  await auditLog(db, { actorId: userId, userId, action: "edital.concluido", entity: "edital_preparations", entityId: id, meta: stats as Record<string, unknown> }).catch(() => {});
}

/** Executa a PRÓXIMA etapa pendente e devolve o estado. Chamada repetida pelo navegador até terminar. */
export async function advancePreparation(userId: string, id: string): Promise<PrepSummary> {
  let p = await own(userId, id);
  await enforceRateLimit(userId, "edital_etapa", 60, 60);
  const status = p.status as PrepStatus;
  const run: Partial<Record<PrepStatus, (p: Row) => Promise<void>>> = { recebendo: stageReceive, lendo: stageRead, identificando: stageIdentify, mapeando: stageMap, organizando: stageOrganize };
  const fn = run[status];
  if (!fn) return toSummary(p);
  try {
    await fn(p);
  } catch (e) {
    const known = e instanceof UserFacingError;
    const message = known ? e.message : "Falha inesperada no processamento. Você pode retomar sem reenviar o edital.";
    if (!known) await logEvent("edital.erro", { id, status, error: (e as Error).message.slice(0, 300) });
    await event(id, userId, STEP_OF[status], message, "error").catch(() => {});
    const noText = known && e.code === "no_text";
    await setStatus(id, noText ? "conferencia" : "erro", { error: message, stats: { ...((p.stats as PrepStats) ?? {}), failedAt: status, errorCode: known ? e.code : "interno" } }).catch(() => {});
  }
  p = await own(userId, id);
  return toSummary(p);
}

/** Refaz a leitura do mesmo edital (texto já guardado, sem novo envio): o que já está montado só é trocado quando a nova leitura termina. */
export async function refazerLeitura(userId: string, id: string): Promise<void> {
  const p = await own(userId, id);
  if (ehCopiaPublicada(p.stats) || ehImportada(p.stats)) throw new UserFacingError("Este edital é mantido pela equipe Aprovum.", "invalid_input");
  if (p.status !== "concluido" && p.status !== "conferencia" && p.status !== "erro") throw new UserFacingError("A leitura deste edital já está em andamento.", "invalid_input");
  await enforceRateLimit(userId, "edital_releitura", 6, 3600);
  // A extração gravada para este PDF e cargo é descartada: a nova leitura a substitui para todos os alunos (se tiver boa cobertura).
  await createAdminClient().from("edital_leituras").delete().eq("file_hash", p.file_hash as string).eq("cargo_key", chaveCargo((p.role_name as string | null) ?? null));
  await setStatus(id, "identificando", { error: null });
  await event(id, userId, 3, "Refazendo a leitura do edital com o especialista.", "info");
}

/** Retoma uma preparação que falhou, a partir da etapa onde parou (sem reenviar o PDF). */
export async function resumePreparation(userId: string, id: string): Promise<PrepSummary> {
  const p = await own(userId, id);
  if (p.status !== "erro") return toSummary(p);
  const from = ((p.stats as PrepStats)?.failedAt ?? "recebendo") as PrepStatus;
  const code = (p.stats as PrepStats)?.errorCode;
  if (code === "upload_missing" || code === "not_pdf" || code === "hash_mismatch") throw new UserFacingError("É preciso enviar o PDF novamente.", "reupload");
  await setStatus(id, from === "concluido" ? "organizando" : from, { error: null });
  await event(id, userId, STEP_OF[from] || 1, "Processamento retomado.", "info");
  return toSummary(await own(userId, id));
}

/** Conferência manual: o aluno cola o conteúdo programático; o mesmo leitor monta a estrutura. */
export async function submitManualContent(userId: string, id: string, text: unknown): Promise<PrepSummary> {
  const p = await own(userId, id);
  const t = typeof text === "string" ? text.replace(/\u0000/g, "").trim() : "";
  if (t.length < 20) throw new UserFacingError("Cole o conteúdo programático (mínimo de 20 caracteres).", "invalid_input");
  if (t.length > MAX_PROGRAMMATIC_CHARS) throw new UserFacingError(`O texto tem ${t.length.toLocaleString("pt-BR")} caracteres e o limite técnico é ${MAX_PROGRAMMATIC_CHARS.toLocaleString("pt-BR")}. Nada foi cortado: divida o conteúdo em duas partes.`, "invalid_input");
  const parsed = parseProgrammaticText(t);
  if (!parsed.found) throw new UserFacingError(parsed.warnings[0] ?? "Não consegui identificar disciplinas. Escreva o nome da disciplina em uma linha e os assuntos numerados abaixo.", "invalid_input");
  await createAdminClient().from("edital_preparations").update({ programmatic_text: t }).eq("id", id);
  await persistParsed(p, parsed, true);
  return toSummary(await own(userId, id));
}

export type DisponibilidadeAula = "completa" | "parcial" | "conferencia" | "nao_encontrado" | "pendente";
export interface TopicoConteudo {
  codigo: string | null;
  nivel: number;
  titulo: string;
  pagina: number | null;
  /** Há aula do Aprovum para o tópico? (completa/parcial/a conferir = sim; nao_encontrado = ainda não.) */
  status: DisponibilidadeAula;
  aulas: Array<{ titulo: string; cobertura: "completa" | "parcial" | "conferencia"; /** Assunto do catálogo: abre a aula do aluno. */ catalogId: string }>;
}
export interface ConteudoProgramatico {
  id: string;
  titulo: string;
  cargo: string | null;
  banca: string | null;
  ano: number | null;
  arquivo: string;
  paginas: number | null;
  status: PrepStatus;
  leitor: "gemini" | "estrutural";
  /** Cópia do edital publicado pela equipe num concurso (sem releitura pelo aluno). */
  publicado: boolean;
  /** Estrutura importada pela equipe (análise feita fora do app, sem leitura de PDF). */
  importado: boolean;
  modelo: string | null;
  /** Fração do texto do conteúdo programático classificada em tópicos (só a leitura do especialista mede isso). */
  cobertura: number | null;
  naoClassificados: string[];
  avisos: string[];
  secao: [number, number] | null;
  disciplinas: Array<{ id: string; nome: string; pagina: number | null; topicos: TopicoConteudo[] }>;
  /** Concurso do catálogo que tem análise estratégica publicada (para o link da tela). */
  analiseConcursoId?: string | null;
}

/** Dados do edital e da leitura (sem as matérias): o conteúdo completo, com as aulas disponíveis, é montado em edital-view. */
export async function metaConteudoProgramatico(userId: string, id: string): Promise<Omit<ConteudoProgramatico, "disciplinas">> {
  const p = await own(userId, id);
  const st = (p.stats as PrepStats) ?? {};
  const faixa = /\[(\d+),(\d+)\)/.exec(String(p.section_pages ?? ""));
  return {
    id,
    titulo: displayTitle((p.contest_name as string | null) ?? null, p.file_name as string),
    cargo: (p.role_name as string | null) ?? null,
    banca: (p.board as string | null) ?? null,
    ano: (p.contest_year as number | null) ?? null,
    arquivo: p.file_name as string,
    paginas: (p.page_count as number | null) ?? null,
    status: p.status as PrepStatus,
    leitor: st.reader === "gemini" ? "gemini" : "estrutural",
    publicado: !!st.publicado,
    importado: !!st.importado,
    modelo: st.readerModel ?? null,
    cobertura: st.reader === "gemini" && st.leitura ? st.leitura.cobertura : null,
    naoClassificados: st.reader === "gemini" ? (st.leitura?.naoClassificados ?? []) : [],
    avisos: (st.warnings ?? []).slice(0, 6),
    secao: faixa ? [Number(faixa[1]), Number(faixa[2]) - 1] : null,
    analiseConcursoId: st.publicado?.contestId ?? st.importado?.contestId ?? null,
  };
}

export async function listPreparations(userId: string): Promise<PrepSummary[]> {
  const { data, error } = await createAdminClient().from("edital_preparations").select("*").eq("user_id", userId).order("created_at", { ascending: false }).limit(50);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Row[];
  await backfillInfo(rows);
  return rows.map(toSummary);
}

export async function updatePreparationInfo(userId: string, id: string, patch: { contestName?: string; roleName?: string; board?: string; year?: number | null }): Promise<{ reanalyze: boolean }> {
  const before = await own(userId, id);
  const clean = (v?: string) => (v ?? "").replace(/\s+/g, " ").trim().slice(0, 160) || null;
  const { error } = await createAdminClient().from("edital_preparations").update({ contest_name: clean(patch.contestName), role_name: clean(patch.roleName), board: clean(patch.board), contest_year: patch.year ?? null, updated_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
  // Nome/ano do concurso mudou: refaz a ligação automática do Raio-X.
  await import("./strategic").then((m) => m.linkPreparationToExam(id, { force: true })).catch(() => null);
  // Cargo trocado numa análise pronta de edital com vários cargos: refaz a análise do mesmo registro (sem criar outro).
  const newRole = clean(patch.roleName);
  const many = ((before.role_options as unknown[] | null)?.length ?? 0) > 1;
  if (before.status === "concluido" && many && newRole && newRole !== before.role_name) {
    await setStatus(id, "identificando", { error: null });
    await event(id, userId, 3, `Cargo alterado para ${newRole}. Refazendo a análise.`, "info");
    return { reanalyze: true };
  }
  return { reanalyze: false };
}

export async function listEvents(userId: string, id: string, after = 0): Promise<PrepEvent[]> {
  await own(userId, id);
  const { data, error } = await createAdminClient().from("edital_events").select("id, step, level, message, created_at").eq("preparation_id", id).gt("id", after).order("id").limit(200);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((e) => ({ id: e.id as number, step: e.step as number, level: e.level as PrepEvent["level"], message: e.message as string, at: e.created_at as string }));
}

export async function deletePreparation(userId: string, id: string) {
  const p = await own(userId, id);
  const db = createAdminClient();
  const del = await db.from("edital_preparations").delete().eq("id", id).eq("user_id", userId);
  if (del.error) throw new Error(del.error.message);
  const others = await db.from("edital_preparations").select("id", { count: "exact", head: true }).eq("file_path", p.file_path as string);
  if (!others.count) await db.storage.from(EDITAL_BUCKET).remove([p.file_path as string]).catch(() => {});
  // O texto extraído (cache por hash) só some se ninguém mais usa este mesmo edital.
  const sameHash = await db.from("edital_preparations").select("id", { count: "exact", head: true }).eq("file_hash", p.file_hash as string);
  if (!sameHash.count) await db.from("edital_extractions").delete().eq("file_hash", p.file_hash as string);
  await auditLog(db, { actorId: userId, userId, action: "edital.excluido", entity: "edital_preparations", entityId: id }).catch(() => {});
}

/**
 * Admin: importa a análise completa de um concurso (JSON do ChatGPT, já validado) como estrutura de estudo e a vincula ao concurso.
 * Cria uma preparação do próprio admin (matérias › tópicos), calcula os vínculos com as aulas e publica no concurso.
 * A importação anterior do mesmo concurso (se for também importada) é apagada depois que a nova estiver pronta.
 */
export async function importarAnaliseDoConcurso(adminId: string, contestId: unknown, parsed: ParsedEdital, info: InfoImportada, avisos: string[]): Promise<{ id: string }> {
  if (typeof contestId !== "string" || !UUID.test(contestId)) throw new UserFacingError("Concurso inválido.", "invalid_input");
  if (!parsed.found || !parsed.disciplines.length) throw new UserFacingError("A análise não tem matérias.", "invalid_input");
  await enforceRateLimit(adminId, "concurso_importar", 30, 3600);
  const db = createAdminClient();
  const c = await db.from("contest_catalog").select("id, name, role_name, banca, edital_prep_id").eq("id", contestId).maybeSingle();
  const contest = c.data as { id: string; name: string; role_name: string | null; banca: string | null; edital_prep_id: string | null } | null;
  if (!contest) throw new UserFacingError("Concurso não encontrado.", "not_found");

  const id = crypto.randomUUID();
  const agora = new Date().toISOString();
  const ins = await db.from("edital_preparations").insert({
    id,
    user_id: adminId,
    contest_name: info.nome ?? contest.name,
    role_name: info.cargo ?? contest.role_name,
    board: info.banca ?? contest.banca,
    contest_year: info.ano,
    file_name: "Análise do concurso (importada)",
    file_size: 0,
    file_hash: `importacao:${contestId}:${id}`,
    file_path: `importacao/${id}`,
    status: "organizando",
    step: STEP_OF.organizando,
    extras_checked: true,
    stats: { importado: { em: agora, contestId, avisos: avisos.slice(0, 20), raioX: info.raioX } satisfies NonNullable<PrepStats["importado"]> },
  });
  if (ins.error) throw new Error(ins.error.message);
  try {
    const nova = await own(adminId, id);
    await persistParsed(nova, parsed, true);
    const pronta = await own(adminId, id);
    const { stats } = await applyMatches(pronta);
    await setStatus(id, "concluido", { stats });
    const lig = await db.from("contest_catalog").update({ edital_prep_id: id }).eq("id", contestId);
    if (lig.error) throw new Error(lig.error.message);
  } catch (e) {
    await db.from("edital_preparations").delete().eq("id", id).then(() => undefined, () => undefined);
    await logEvent("edital.importacao.erro", { contestId, error: (e as Error).message.slice(0, 200) });
    throw new UserFacingError("Não foi possível importar a análise agora. Tente de novo.", "internal");
  }
  // A importação anterior deste concurso deixa de ser usada: some (as cópias dos alunos são independentes).
  const antiga = contest.edital_prep_id;
  if (antiga && antiga !== id) {
    const a = await db.from("edital_preparations").select("id, user_id, stats").eq("id", antiga).maybeSingle();
    if (a.data && a.data.user_id === adminId && ehImportada(a.data.stats)) await db.from("edital_preparations").delete().eq("id", antiga).then(() => undefined, () => undefined);
  }
  await auditLog(db, { actorId: adminId, userId: adminId, action: "concurso.analise_importada", entity: "contest_catalog", entityId: contestId, meta: { preparacao: id, materias: parsed.disciplines.length } }).catch(() => {});
  return { id };
}

/**
 * O aluno escolheu, na Central, um concurso cujo edital a equipe já publicou: recebe uma cópia própria da estrutura
 * (matérias e tópicos já lidos e revisados) e os vínculos com as aulas são recalculados com o catálogo de agora.
 * Sem PDF, sem leitura e sem espera. Escolher o mesmo concurso de novo devolve a mesma cópia.
 */
export async function escolherConcursoPublicado(userId: string, contestId: unknown): Promise<{ id: string }> {
  if (typeof contestId !== "string" || !UUID.test(contestId)) throw new UserFacingError("Concurso não encontrado.", "not_found");
  await enforceRateLimit(userId, "concurso_escolher", 30, 3600);
  const db = createAdminClient();
  const c = await db.from("contest_catalog").select("id, name, role_name, banca, active, edital_prep_id").eq("id", contestId).maybeSingle();
  const contest = c.data as { id: string; name: string; role_name: string | null; banca: string | null; active: boolean; edital_prep_id: string | null } | null;
  if (!contest || !contest.active || !contest.edital_prep_id) throw new UserFacingError("Este concurso ainda não está disponível para estudo.", "not_found");
  const f = await db.from("edital_preparations").select("*").eq("id", contest.edital_prep_id).maybeSingle();
  const fonte = f.data as Row | null;
  if (!fonte || fonte.status !== "concluido") throw new UserFacingError("Este concurso ainda não está disponível para estudo.", "not_found");

  const chave = chaveCopia(contestId);
  const ja = await db.from("edital_preparations").select("id, status").eq("user_id", userId).eq("file_hash", chave).maybeSingle();
  if (ja.data?.status === "concluido") return { id: ja.data.id as string };
  if (ja.data) throw new UserFacingError("Estamos preparando o seu concurso. Tente de novo em instantes.", "busy");

  const discs = await db.from("edital_disciplines").select("id, position, name, discipline_mode, source_page").eq("preparation_id", fonte.id as string).order("position");
  if (discs.error) throw new Error(discs.error.message);
  const topicos = await topicosDe(db, fonte.id as string, "discipline_id, position, code, depth, title, title_key, source_page");
  if (topicos.error) throw new Error(topicos.error.message);
  const listaDiscs = (discs.data ?? []) as Row[];
  if (!listaDiscs.length || !topicos.data.length) throw new UserFacingError("Este concurso ainda não está disponível para estudo.", "not_found");

  const id = crypto.randomUUID();
  const info: InfoPublicado = { contestId, fonteEditalId: fonte.id as string, fonteEm: fonte.updated_at as string };
  const ins = await db.from("edital_preparations").insert({
    id,
    user_id: userId,
    contest_name: contest.name,
    role_name: contest.role_name ?? ((fonte.role_name as string | null) ?? null),
    board: contest.banca ?? ((fonte.board as string | null) ?? null),
    contest_year: fonte.contest_year ?? null,
    file_name: fonte.file_name,
    file_size: fonte.file_size,
    file_hash: chave,
    file_path: caminhoCopia(contestId),
    page_count: fonte.page_count ?? null,
    org_logo: fonte.org_logo ?? null,
    status: "organizando",
    step: STEP_OF.organizando,
    extras_checked: true,
    stats: statsDaCopia((fonte.stats as Record<string, unknown>) ?? {}, info, PARSER_V),
  });
  if (ins.error) {
    // Duas abas escolhendo ao mesmo tempo: a outra cópia vence.
    const outra = await db.from("edital_preparations").select("id, status").eq("user_id", userId).eq("file_hash", chave).maybeSingle();
    if (outra.data?.status === "concluido") return { id: outra.data.id as string };
    throw new Error(ins.error.message);
  }
  try {
    const novoId = new Map<string, string>(listaDiscs.map((d) => [d.id as string, crypto.randomUUID()]));
    const dIns = await db.from("edital_disciplines").insert(
      listaDiscs.map((d) => ({ id: novoId.get(d.id as string)!, preparation_id: id, user_id: userId, position: d.position, name: d.name, discipline_mode: d.discipline_mode ?? null, source_page: d.source_page ?? null })),
    );
    if (dIns.error) throw new Error(dIns.error.message);
    const linhas = (topicos.data as Row[]).filter((t) => novoId.has(t.discipline_id as string)).map((t) => ({
      preparation_id: id,
      discipline_id: novoId.get(t.discipline_id as string)!,
      user_id: userId,
      position: t.position,
      code: t.code ?? null,
      depth: t.depth ?? 1,
      title: t.title,
      title_key: t.title_key,
      source_page: t.source_page ?? null,
    }));
    for (let o = 0; o < linhas.length; o += 500) {
      const r = await db.from("edital_topics").insert(linhas.slice(o, o + 500));
      if (r.error) throw new Error(r.error.message);
    }
    const copia = await own(userId, id);
    const { stats } = await applyMatches(copia);
    await setStatus(id, "concluido", { stats: { ...stats, disciplines: listaDiscs.length, topics: linhas.length } });
    await auditLog(db, { actorId: userId, userId, action: "edital.concurso_escolhido", entity: "edital_preparations", entityId: id, meta: { contestId } }).catch(() => {});
    return { id };
  } catch (e) {
    await db.from("edital_preparations").delete().eq("id", id).then(() => undefined, () => undefined);
    await logEvent("edital.concurso_escolhido.erro", { contestId, error: (e as Error).message.slice(0, 200) });
    if (e instanceof UserFacingError) throw e;
    throw new UserFacingError("Não foi possível abrir este concurso agora. Tente de novo.", "internal");
  }
}

/**
 * Concurso SEM edital oficial publicado: o aluno monta o plano a partir do Raio-X (a análise que a equipe já fez): cada disciplina
 * da análise vira matéria e cada "principal foco" vira tópico, com vínculo às aulas catalogadas. Cópia própria do aluno, sem PDF.
 * Escolher o mesmo concurso de novo devolve a mesma cópia (mas refaz se o Raio-X mudou depois da cópia).
 */
export async function escolherConcursoPeloRaioX(userId: string, contestId: unknown): Promise<{ id: string }> {
  if (typeof contestId !== "string" || !UUID.test(contestId)) throw new UserFacingError("Concurso não encontrado.", "not_found");
  await enforceRateLimit(userId, "concurso_escolher", 30, 3600);
  const db = createAdminClient();
  const c = await db.from("contest_catalog").select("id, name, role_name, banca, active, analise, analise_em").eq("id", contestId).maybeSingle();
  const contest = c.data as { id: string; name: string; role_name: string | null; banca: string | null; active: boolean; analise: unknown; analise_em: string | null } | null;
  if (!contest || !contest.active) throw new UserFacingError("Concurso não encontrado.", "not_found");
  const analise = analiseDoBanco(contest.analise);
  const discs = (analise?.disciplinas ?? []).filter((d) => d.focos.length);
  if (!discs.length) throw new UserFacingError("O Raio-X deste concurso ainda não tem as matérias para montar o plano.", "not_found");

  const chave = `raiox:${contestId}`;
  const versao = contest.analise_em ?? "";
  const ja = await db.from("edital_preparations").select("id, status, stats").eq("user_id", userId).eq("file_hash", chave).maybeSingle();
  if (ja.data) {
    const st = (ja.data.stats ?? {}) as { importado?: { avisos?: string[] } };
    const mesma = ja.data.status === "concluido" && (st.importado?.avisos ?? []).includes(`raiox-v:${versao}`);
    if (mesma) return { id: ja.data.id as string };
    await db.from("edital_preparations").delete().eq("id", ja.data.id as string).then(() => undefined, () => undefined);
  }

  const parsed: ParsedEdital = {
    found: true,
    confidence: 1,
    sectionPages: null,
    warnings: [],
    disciplines: discs.map((d) => ({ name: d.nome, mode: null, page: 0, topics: d.focos.map((f, i) => ({ code: String(i + 1), depth: 1, title: f, titleKey: chaveTitulo(f), page: 0 })) })),
  };
  const id = crypto.randomUUID();
  const agora = new Date().toISOString();
  const ins = await db.from("edital_preparations").insert({
    id,
    user_id: userId,
    contest_name: contest.name,
    role_name: contest.role_name,
    board: contest.banca,
    file_name: "Raio-X do concurso (edital oficial ainda não publicado)",
    file_size: 0,
    file_hash: chave,
    file_path: `raiox/${contestId}/${userId}`,
    status: "organizando",
    step: STEP_OF.organizando,
    extras_checked: true,
    stats: { importado: { em: agora, contestId, avisos: ["Plano montado a partir do Raio-X; vale o edital oficial quando sair.", `raiox-v:${versao}`] } },
  });
  if (ins.error) {
    const outra = await db.from("edital_preparations").select("id, status").eq("user_id", userId).eq("file_hash", chave).maybeSingle();
    if (outra.data?.status === "concluido") return { id: outra.data.id as string };
    throw new Error(ins.error.message);
  }
  try {
    await persistParsed(await own(userId, id), parsed, true);
    const { stats } = await applyMatches(await own(userId, id));
    await setStatus(id, "concluido", { stats: { ...stats, importado: { em: agora, contestId, avisos: ["Plano montado a partir do Raio-X; vale o edital oficial quando sair.", `raiox-v:${versao}`] } } });
    await auditLog(db, { actorId: userId, userId, action: "edital.concurso_escolhido_raiox", entity: "edital_preparations", entityId: id, meta: { contestId } }).catch(() => {});
    return { id };
  } catch (e) {
    await db.from("edital_preparations").delete().eq("id", id).then(() => undefined, () => undefined);
    await logEvent("edital.concurso_escolhido_raiox.erro", { contestId, error: (e as Error).message.slice(0, 200) });
    throw new UserFacingError("Não foi possível montar o plano agora. Tente de novo.", "internal");
  }
}

/** Preparação feita por uma versão antiga do leitor: refaz a análise com o texto já guardado (sem reenviar o PDF). */
export async function reanalyzeIfStale(userId: string, id: string): Promise<boolean> {
  const p = await own(userId, id);
  const st = (p.stats as PrepStats) ?? {};
  if (st.publicado || st.importado || p.status !== "concluido" || (st.parserV ?? 1) >= PARSER_V) return false;
  const db = createAdminClient();
  if ((st.parserV ?? 1) < 4) {
    // Leituras antigas guardaram só parte do texto: descarta o cache e relê o PDF guardado (sem novo upload).
    await db.from("edital_extractions").delete().eq("file_hash", p.file_hash as string);
    await setStatus(id, "lendo", { error: null, stats: { ...st, parserV: PARSER_V } });
  } else {
    // O texto completo já está guardado: só refaz a identificação.
    await setStatus(id, "identificando", { error: null, stats: { ...st, parserV: PARSER_V } });
  }
  await event(id, userId, 3, "Atualizando a leitura do edital com o leitor mais recente.", "info");
  return true;
}
