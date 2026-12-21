import "server-only";
import sharp from "sharp";
import { z } from "zod";
import { createAdminClient, createUserClient } from "@/server/supabase";
import { UFS, inferUf } from "@/domain/concursos";
import { orgImageFor } from "@/domain/edital/org-images";
import { computeMentor } from "@/server/services/mentor";
import { lessonPct } from "@/domain/mentor/engine";
import { UserFacingError } from "@/server/services/trails";
import type { GamificationState, PerformanceState } from "@/domain/gamification/home";
import { carreiraOf } from "@/domain/concursos-busca";

/**
 * Home gamificada. O id do aluno vem SEMPRE da sessão verificada no servidor (requireUser).
 * A concessão de XP/conquistas acontece só em gamification_sync (banco, idempotente).
 */

export interface ContinueLesson {
  lessonId: string;
  lesson: string;
  subject: string;
  module: string | null;
  pct: number;
  at: string;
}

export interface Contest {
  id: string;
  name: string;
  institution: string;
  roleName: string | null;
  status: string;
  vacancies: number | null;
  salary: string | null;
  examDate: string | null;
  examDateConfirmed: boolean;
  infoConfirmed: boolean;
  sourceName: string;
  sourceUrl: string | null;
  infoUpdatedAt: string;
  /** Arte do concurso (bucket público "concursos"); null = arte padrão do layout. */
  imageUrl: string | null;
  uf?: string | null;
  orgao?: string | null;
  banca?: string | null;
  education?: string | null;
  city?: string | null;
  location?: string | null;
  description?: string | null;
  registrationStart?: string | null;
  registrationEnd?: string | null;
  detailUrl?: string | null;
  featured?: boolean;
  forecast?: boolean;
}

export interface Insight {
  title: string;
  reason: string;
  href: string;
  actionLabel: string;
}

export interface RankingRow {
  pos: number;
  name: string;
  level: number;
  xp: number;
  motto?: string | null;
}

export interface HomeData {
  game: GamificationState;
  performance: PerformanceState | null;
  continueLesson: ContinueLesson | null;
  contests: Contest[];
  insights: Insight[] | null;
  top: RankingRow[];
}

const OPEN = ["disponivel", "em_andamento", "aula_concluida", "em_revisao", "aguardando_dominio"];

export async function syncGamification(userId: string): Promise<GamificationState> {
  const { data, error } = await createAdminClient().rpc("gamification_sync", { p_user: userId });
  if (error) throw new Error(error.message);
  const s = data as GamificationState;
  return { ...s, xp: Number(s.xp), levelFloor: Number(s.levelFloor), levelNext: Number(s.levelNext), xpToday: Number(s.xpToday) };
}

async function loadPerformance(userId: string): Promise<PerformanceState> {
  const { data, error } = await createAdminClient().rpc("gamification_performance", { p_user: userId });
  if (error) throw new Error(error.message);
  const p = data as PerformanceState;
  return { ...p, answered: Number(p.answered), correct: Number(p.correct), wrong: Number(p.wrong), seconds: Number(p.seconds) };
}

export async function loadTop(limit = 5): Promise<RankingRow[]> {
  const { data, error } = await createAdminClient().rpc("gamification_top", { p_limit: limit });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{ pos: number; name: string; level: number; xp: number | string; motto: string | null }>).map((r) => ({ ...r, xp: Number(r.xp) }));
}

/** Última aula realmente em andamento do aluno (nada inventado: sem progresso → null). */
async function loadContinue(userId: string): Promise<ContinueLesson | null> {
  const { data, error } = await createAdminClient()
    .from("learning_progress")
    .select("lesson_id, state, levels_passed, reading_completed_at, updated_at, lessons(title, learning_modules(title)), study_trails(title, archived_at)")
    .eq("user_id", userId)
    .in("state", OPEN)
    .order("updated_at", { ascending: false })
    .limit(20);
  if (error) throw new Error(error.message);
  type Row = {
    lesson_id: string; levels_passed: number | null; reading_completed_at: string | null; updated_at: string;
    lessons: { title: string; learning_modules: { title: string } | null } | null;
    study_trails: { title: string; archived_at: string | null } | null;
  };
  for (const r of (data ?? []) as unknown as Row[]) {
    if (!r.lessons || !r.study_trails || r.study_trails.archived_at) continue;
    const pct = lessonPct(!!r.reading_completed_at, r.levels_passed ?? 0);
    if (pct >= 100) continue;
    return { lessonId: r.lesson_id, lesson: r.lessons.title, subject: r.study_trails.title, module: r.lessons.learning_modules?.title ?? null, pct, at: r.updated_at };
  }
  return null;
}

/** Todos os concursos ativos (todas as situações), para a página Concursos. */
export async function loadAllContests(): Promise<Contest[]> {
  const { data, error } = await createAdminClient().from("contest_catalog").select("*").eq("active", true).order("featured", { ascending: false }).order("exam_date", { ascending: true, nullsFirst: false }).limit(1000);
  if (error) throw new Error(error.message);
  return ((data ?? []) as ContestRow[]).map(toContest).filter((c) => carreiraOf(c) !== "outras"); // só carreiras policiais
}

/** Favoritos e alertas do aluno (RLS: só o dono). */
export async function loadContestPrefs(userId: string): Promise<{ favorites: string[]; alerts: string[] }> {
  const db = await createUserClient();
  const [f, a] = await Promise.all([db.from("contest_favorites").select("contest_id").eq("user_id", userId), db.from("contest_alerts").select("scope").eq("user_id", userId)]);
  return { favorites: ((f.data ?? []) as Array<{ contest_id: string }>).map((r) => r.contest_id), alerts: ((a.data ?? []) as Array<{ scope: string }>).map((r) => r.scope) };
}

export async function toggleContestFavorite(userId: string, contestId: string, on: boolean) {
  const id = z.uuid().parse(contestId);
  const db = await createUserClient();
  const r = on ? await db.from("contest_favorites").upsert({ user_id: userId, contest_id: id }) : await db.from("contest_favorites").delete().eq("user_id", userId).eq("contest_id", id);
  if (r.error) throw new Error(r.error.message);
}

export async function toggleContestAlert(userId: string, scope: string, on: boolean) {
  const sc = z.string().regex(/^(\*|[A-Z]{2})$/).parse(scope);
  const db = await createUserClient();
  const r = on ? await db.from("contest_alerts").upsert({ user_id: userId, scope: sc }) : await db.from("contest_alerts").delete().eq("user_id", userId).eq("scope", sc);
  if (r.error) throw new Error(r.error.message);
}

/** Concursos cadastrados pela equipe, ainda não encerrados, por data de prova. */
export async function loadContests(today: string, limit = 3): Promise<Contest[]> {
  const { data, error } = await createAdminClient()
    .from("contest_catalog")
    .select("*")
    .eq("active", true)
    .not("status", "in", "(prova_realizada,encerrado)")
    .order("exam_date", { ascending: true, nullsFirst: false })
    .order("updated_at", { ascending: false })
    .limit(80);
  if (error) throw new Error(error.message);
  return ((data ?? []) as ContestRow[])
    .filter((c) => !c.exam_date || c.exam_date >= today)
    .map(toContest)
    .filter((c) => carreiraOf(c) !== "outras") // só carreiras policiais
    .slice(0, limit);
}

async function loadInsights(userId: string): Promise<Insight[]> {
  const m = await computeMentor(userId);
  return m.visible.slice(0, 2).map((r) => ({ title: r.explanation, reason: r.reason, href: r.href, actionLabel: r.actionLabel }));
}

const soft = async <T>(p: Promise<T>, fallback: T): Promise<T> => {
  try {
    return await p;
  } catch (e) {
    console.error("[home]", (e as Error).message);
    return fallback;
  }
};

export async function loadHome(userId: string): Promise<HomeData> {
  const game = await syncGamification(userId);
  const [performance, continueLesson, contests, insights, top] = await Promise.all([
    soft(loadPerformance(userId), null),
    soft(loadContinue(userId), null),
    soft(loadContests(game.today), []),
    soft(loadInsights(userId), null),
    soft(loadTop(5), []),
  ]);
  return { game, performance, continueLesson, contests, insights, top };
}

export async function ackLevelUps(userId: string): Promise<void> {
  const { error } = await createAdminClient().rpc("gamification_ack_levels", { p_user: userId });
  if (error) throw new Error(error.message);
}

// ---------------------------------------------------------------------------
// Catálogo de concursos (equipe)
// ---------------------------------------------------------------------------
export type ContestRow = {
  id: string; name: string; institution: string; role_name: string | null; status: string; vacancies: number | null;
  salary: string | null; exam_date: string | null; exam_date_confirmed: boolean; info_confirmed: boolean;
  source_name: string; source_url: string | null; info_updated_at: string; active: boolean; image_path: string | null;
  uf: string | null; orgao: string | null; banca: string | null; education: string | null; city: string | null; location: string | null;
  description: string | null; registration_start: string | null; registration_end: string | null; detail_url: string | null;
  featured: boolean; forecast: boolean;
};
export const toContest = (c: ContestRow): Contest => ({
  id: c.id, name: c.name, institution: c.institution, roleName: c.role_name, status: c.status, vacancies: c.vacancies,
  salary: c.salary, examDate: c.exam_date, examDateConfirmed: c.exam_date_confirmed, infoConfirmed: c.info_confirmed,
  sourceName: c.source_name, sourceUrl: c.source_url, infoUpdatedAt: c.info_updated_at,
  imageUrl: orgImageFor(c.name, c.institution, c.orgao)?.card ?? (c.image_path ? createAdminClient().storage.from("concursos").getPublicUrl(c.image_path).data.publicUrl : null),
  uf: c.uf, orgao: c.orgao, banca: c.banca, education: c.education, city: c.city, location: c.location, description: c.description,
  registrationStart: c.registration_start, registrationEnd: c.registration_end, detailUrl: c.detail_url, featured: c.featured, forecast: c.forecast,
});

const UF_CODES = UFS.map(([u]) => u) as unknown as [string, ...string[]];
const blank = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
export const contestSchema = z.object({
  name: z.string().trim().min(2).max(120),
  institution: z.string().trim().min(2).max(160),
  role_name: z.preprocess(blank, z.string().trim().max(160).nullable()),
  status: z.enum(["previsto", "autorizado", "edital_publicado", "inscricoes_abertas", "inscricoes_encerradas", "prova_realizada", "encerrado"]),
  vacancies: z.preprocess((v) => (blank(v) == null ? null : Number(v)), z.number().int().min(0).max(1_000_000).nullable()),
  salary: z.preprocess(blank, z.string().trim().max(80).nullable()),
  exam_date: z.preprocess(blank, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  exam_date_confirmed: z.boolean(),
  info_confirmed: z.boolean(),
  source_name: z.string().trim().min(2).max(160),
  source_url: z.preprocess(blank, z.string().trim().url().regex(/^https?:\/\//).nullable()),
  active: z.boolean(),
  uf: z.preprocess(blank, z.enum(UF_CODES).nullable()),
  orgao: z.preprocess(blank, z.string().trim().max(160).nullable()),
  banca: z.preprocess(blank, z.string().trim().max(120).nullable()),
  education: z.preprocess(blank, z.string().trim().max(80).nullable()),
  city: z.preprocess(blank, z.string().trim().max(120).nullable()),
  location: z.preprocess(blank, z.string().trim().max(200).nullable()),
  description: z.preprocess(blank, z.string().trim().max(2000).nullable()),
  registration_start: z.preprocess(blank, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  registration_end: z.preprocess(blank, z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable()),
  detail_url: z.preprocess(blank, z.string().trim().url().regex(/^https?:\/\//).nullable()),
  featured: z.boolean(),
  forecast: z.boolean(),
});

export async function listContestsAdmin(): Promise<Array<Contest & { active: boolean }>> {
  const { data, error } = await createAdminClient().from("contest_catalog").select("*").order("exam_date", { ascending: true, nullsFirst: false }).limit(200);
  if (error) throw new Error(error.message);
  return ((data ?? []) as ContestRow[]).map((c) => ({ ...toContest(c), active: c.active }));
}

const IMAGE_TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const MAX_IMAGE = 5 * 1024 * 1024;
/** Tamanho da arte do concurso no card da Home (proporção 14:9). */
export const CONTEST_IMAGE = { w: 720, h: 460 } as const;

export async function saveContest(adminId: string, id: string | null, input: unknown, image?: { file: File | null; remove: boolean }) {
  const parsed = contestSchema.safeParse(input);
  if (!parsed.success) throw new UserFacingError("Confira os campos: nome, órgão e fonte são obrigatórios; datas no formato AAAA-MM-DD; link começando com http.", "invalid_input");
  const v = parsed.data;
  // Sem estado escolhido, o concurso não aparece no mapa: se o texto cita um único estado, usa ele.
  if (!v.uf) v.uf = inferUf(v.name, v.institution, v.orgao, v.city, v.location) as typeof v.uf;
  if (v.exam_date_confirmed && !v.exam_date) throw new UserFacingError("Para marcar a data como confirmada, informe a data da prova.", "invalid_input");
  const db = createAdminClient();
  const contestId = id ? z.uuid().parse(id) : crypto.randomUUID();
  let imagePath: string | null | undefined;
  const file = image?.file && image.file.size > 0 ? image.file : null;
  if (file) {
    if (!IMAGE_TYPES[file.type]) throw new UserFacingError("Imagem em JPG, PNG ou WEBP.", "invalid_input");
    if (file.size > MAX_IMAGE) throw new UserFacingError("Imagem de até 5 MB.", "invalid_input");
    // Tamanho padrão do card "Próximos concursos": 720 × 460 (14:9), recortado no centro de interesse.
    let webp: Buffer;
    try {
      webp = await sharp(Buffer.from(await file.arrayBuffer()), { failOn: "error" })
        .rotate()
        .resize(CONTEST_IMAGE.w, CONTEST_IMAGE.h, { fit: "cover", position: "attention" })
        .webp({ quality: 88 })
        .toBuffer();
    } catch {
      throw new UserFacingError("Não foi possível ler essa imagem. Tente outro arquivo.", "invalid_input");
    }
    imagePath = `capas/${contestId}-${Date.now()}.webp`;
    const up = await db.storage.from("concursos").upload(imagePath, webp, { contentType: "image/webp", upsert: false });
    if (up.error) throw new Error(up.error.message);
  } else if (image?.remove) {
    imagePath = null;
  }
  let previous: string | null = null;
  if (id && imagePath !== undefined) {
    const cur = await db.from("contest_catalog").select("image_path").eq("id", contestId).maybeSingle();
    previous = (cur.data?.image_path as string | null | undefined) ?? null;
  }
  const row = {
    ...v,
    ...(imagePath !== undefined ? { image_path: imagePath } : {}),
    info_updated_at: new Date().toISOString().slice(0, 10),
    updated_at: new Date().toISOString(),
  };
  const before = id ? await db.from("contest_catalog").select("status").eq("id", contestId).maybeSingle() : null;
  const r = id
    ? await db.from("contest_catalog").update(row).eq("id", contestId)
    : await db.from("contest_catalog").insert({ ...row, id: contestId, created_by: adminId });
  if (r.error) {
    if (imagePath) await db.storage.from("concursos").remove([imagePath]);
    throw new Error(r.error.message);
  }
  if (previous && previous !== imagePath) await db.storage.from("concursos").remove([previous]);
  // Aviso no celular: concurso novo ou que mudou de situação para previsto/aberto (nunca derruba o salvamento).
  if (v.active && (v.status === "inscricoes_abertas" || v.status === "previsto" || v.status === "autorizado") && (!before || before.data?.status !== v.status)) {
    const { notifyContestPush } = await import("@/server/services/push");
    await notifyContestPush({ id: contestId, name: v.name, institution: v.institution ?? null, uf: v.uf || null, status: v.status }).catch(() => undefined);
  }
}
