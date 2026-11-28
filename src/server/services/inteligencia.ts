import "server-only";
import { createAdminClient } from "../supabase";
import { auditLog } from "../observability";
import { UserFacingError } from "./trails";
import { computeMentor } from "./mentor";
import { topicosDe } from "./edital-topicos";
import { brDay } from "@/domain/plans/limits";
import { normalizarJanelas, PADRAO, deMin, type Disponibilidade, type Janela } from "@/domain/inteligencia/disponibilidade";
import { gerarCronograma, somaDias, type Ocupado, type PrioridadeTopico, type TopicoEntrada } from "@/domain/inteligencia/agendador";

/** Cada ação confere o dono pela sessão (user_id nas consultas): o aluno só enxerga e altera o que é dele. */
export interface Atividade {
  id: string; day: string; startMin: number; endMin: number; kind: "teoria" | "questoes" | "revisao" | "simulado" | "erros";
  subject: string; topic: string; goal: string; questions: number; reviewStep: number | null;
  status: "pendente" | "em_andamento" | "concluido" | "reprogramado"; startedAt: string | null; actualMin: number | null; correct: number | null; manual: boolean;
}
type Row = Record<string, unknown>;
const mapAtividade = (r: Row): Atividade => ({
  id: r.id as string, day: r.day as string, startMin: r.start_min as number, endMin: r.end_min as number, kind: r.kind as Atividade["kind"],
  subject: r.subject as string, topic: r.topic as string, goal: r.goal as string, questions: (r.questions as number) ?? 0, reviewStep: (r.review_step as number | null) ?? null,
  status: r.status as Atividade["status"], startedAt: (r.started_at as string | null) ?? null, actualMin: (r.actual_min as number | null) ?? null, correct: (r.correct as number | null) ?? null, manual: !!r.manual,
});
const COLS = "id, day, start_min, end_min, kind, subject, topic, goal, questions, review_step, status, started_at, actual_min, correct, manual";

export async function carregarDisponibilidade(userId: string): Promise<Disponibilidade> {
  const { data } = await createAdminClient().from("study_availability").select("windows, block_min, break_min").eq("user_id", userId).maybeSingle();
  if (!data) return PADRAO;
  const r = data as { windows: Janela[]; block_min: number; break_min: number };
  return { windows: Array.isArray(r.windows) ? r.windows : [], blockMin: r.block_min, breakMin: r.break_min };
}

export async function salvarDisponibilidade(userId: string, d: Disponibilidade): Promise<{ erros: string[] }> {
  const { ok, erros } = normalizarJanelas(Array.isArray(d.windows) ? d.windows.slice(0, 42) : []);
  if (erros.length) return { erros };
  const block = Math.max(20, Math.min(120, Math.round(Number(d.blockMin) || 50)));
  const pausa = Math.max(0, Math.min(30, Math.round(Number(d.breakMin) ?? 10)));
  const windows = ok.map((j) => ({ weekday: j.weekday, start: deMin(j.start), end: deMin(j.end) }));
  const { error } = await createAdminClient().from("study_availability").upsert({ user_id: userId, windows, block_min: block, break_min: pausa, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) throw new Error(error.message);
  return { erros: [] };
}

const norm = (x: string) => x.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

/** Estrutura do edital do aluno: disciplinas e tópicos reais (sem inventar nada). */
async function estruturaDoEdital(userId: string, editalId: string): Promise<{ nome: string; topicos: Array<{ disciplina: string; topico: string }> } | null> {
  const db = createAdminClient();
  const p = await db.from("edital_preparations").select("id, contest_name, role_name").eq("id", editalId).eq("user_id", userId).maybeSingle();
  if (!p.data) return null;
  const [d, t] = await Promise.all([
    db.from("edital_disciplines").select("id, name, position").eq("preparation_id", editalId).order("position").limit(100),
    topicosDe(db, editalId, "discipline_id, position, depth, title"),
  ]);
  const discs = (d.data ?? []) as Array<{ id: string; name: string }>;
  const nome = (p.data as { contest_name: string | null }).contest_name ?? "Concurso";
  const porDisc = new Map<string, Array<{ depth: number; title: string }>>();
  for (const x of t.data as unknown as Array<{ discipline_id: string; depth: number; title: string }>) (porDisc.get(x.discipline_id) ?? porDisc.set(x.discipline_id, []).get(x.discipline_id)!).push(x);
  const topicos: Array<{ disciplina: string; topico: string }> = [];
  for (const disc of discs) {
    const todos = porDisc.get(disc.id) ?? [];
    const raiz = todos.filter((x) => x.depth <= 1);
    for (const x of (raiz.length ? raiz : todos).slice(0, 60)) topicos.push({ disciplina: disc.name, topico: x.title.slice(0, 160) });
  }
  return topicos.length ? { nome, topicos } : null;
}

export interface ResultadoGeracao { avisos: string[]; prioridades: PrioridadeTopico[]; total: number }

/** Gera (ou refaz) o cronograma: desativa o plano anterior (guardado como histórico) e mantém o que o aluno já fez ou definiu à mão. */
export async function gerarPlano(userId: string, dias = 28): Promise<ResultadoGeracao> {
  const disp = await carregarDisponibilidade(userId);
  if (!normalizarJanelas(disp.windows).ok.length) throw new UserFacingError("Configure primeiro a sua disponibilidade semanal.", "invalid_input");
  const m = await computeMentor(userId);
  if (!m.goal) throw new UserFacingError("Escolha o seu concurso no card Concursos da tela inicial para eu montar o cronograma.", "invalid_input");
  if (!m.goal.editalId) throw new UserFacingError("Escolha o seu concurso no card Concursos (Estudar este concurso) para eu usar o edital dele.", "invalid_input");
  const est = await estruturaDoEdital(userId, m.goal.editalId);
  if (!est) throw new UserFacingError("Não encontrei o edital do seu concurso. Escolha-o de novo no card Concursos.", "not_found");

  // Desempenho real: acertos por disciplina (o Mentor guarda por assunto da plataforma; somamos por disciplina do edital).
  const perf = new Map<string, { valid: number; correct: number }>();
  for (const t of m.result.topics) {
    if (!t.subject) continue;
    const k = norm(t.subject);
    const a = perf.get(k) ?? { valid: 0, correct: 0 };
    a.valid += t.valid; a.correct += t.correct;
    perf.set(k, a);
  }
  const desempenho = (disc: string) => {
    const k = norm(disc);
    let v = 0, c = 0;
    for (const [s, a] of perf) if (s && k && (s.includes(k) || k.includes(s))) { v += a.valid; c += a.correct; }
    return { valid: v, correct: c };
  };
  const contagem = new Map<string, number>();
  est.topicos.forEach((t) => contagem.set(t.disciplina, (contagem.get(t.disciplina) ?? 0) + 1));
  const maior = Math.max(...contagem.values());
  const topicos: TopicoEntrada[] = est.topicos.map((t) => ({ disciplina: t.disciplina, topico: t.topico, pesoDisciplina: Math.round(((contagem.get(t.disciplina) ?? 0) / maior) * 100), ...desempenho(t.disciplina) }));

  const db = createAdminClient();
  const hoje = brDay().day;
  const ativo = await db.from("study_schedules").select("id, version").eq("user_id", userId).eq("active", true).maybeSingle();
  const ultima = await db.from("study_schedules").select("version").eq("user_id", userId).order("version", { ascending: false }).limit(1).maybeSingle();
  // Mantém o que o aluno já fez ou definiu à mão (a partir de hoje) e as teorias concluídas (não voltam como teoria nova).
  const guardadas: Row[] = [];
  const ocupados: Record<string, Ocupado[]> = {};
  const teoriaFeita: string[] = [];
  if (ativo.data) {
    const { data } = await db.from("study_activities").select("*").eq("schedule_id", (ativo.data as { id: string }).id).eq("user_id", userId);
    for (const r of (data ?? []) as Row[]) {
      if (r.kind === "teoria" && r.status === "concluido") teoriaFeita.push(`${r.subject}|${r.topic}`);
      if (((r.day as string) >= hoje) && (r.status === "concluido" || r.status === "em_andamento" || r.manual)) {
        guardadas.push(r);
        (ocupados[r.day as string] ??= []).push({ start: r.start_min as number, end: r.end_min as number });
      }
    }
  }
  const r = gerarCronograma({ hoje, dias, disp, topicos, diasParaProva: m.plan?.daysToExam ?? null, ocupados, teoriaFeita });
  if (!r.atividades.length) return { avisos: r.avisos, prioridades: r.prioridades, total: 0 };

  if (ativo.data) await db.from("study_schedules").update({ active: false }).eq("id", (ativo.data as { id: string }).id).eq("user_id", userId);
  const novo = await db.from("study_schedules").insert({ user_id: userId, edital_id: m.goal.editalId, contest_name: est.nome, version: ((ultima.data as { version: number } | null)?.version ?? 0) + 1, active: true, params: { dias, hoje, topicos: topicos.length, bloco: disp.blockMin, pausa: disp.breakMin } }).select("id").single();
  if (novo.error || !novo.data) throw new Error(novo.error?.message ?? "plano");
  const id = (novo.data as { id: string }).id;
  const linhas = [
    ...guardadas.map((g) => ({ ...g, id: undefined, schedule_id: id })),
    ...r.atividades.map((a) => ({ schedule_id: id, user_id: userId, day: a.day, start_min: a.startMin, end_min: a.endMin, kind: a.kind, subject: a.subject.slice(0, 160), topic: a.topic.slice(0, 200), goal: a.goal.slice(0, 400), questions: a.questions, review_step: a.reviewStep })),
  ];
  for (let o = 0; o < linhas.length; o += 400) {
    const ins = await db.from("study_activities").insert(linhas.slice(o, o + 400));
    if (ins.error) throw new Error(ins.error.message);
  }
  await auditLog(db, { actorId: userId, userId, action: "estudos.plano_gerado", entity: "study_schedules", entityId: id, meta: { atividades: r.atividades.length } }).catch(() => {});
  return { avisos: r.avisos, prioridades: r.prioridades, total: r.atividades.length };
}

export async function atividadesDoPeriodo(userId: string, de: string, ate: string): Promise<Atividade[]> {
  const db = createAdminClient();
  const ativo = await db.from("study_schedules").select("id").eq("user_id", userId).eq("active", true).maybeSingle();
  if (!ativo.data) return [];
  const { data, error } = await db.from("study_activities").select(COLS).eq("user_id", userId).eq("schedule_id", (ativo.data as { id: string }).id).gte("day", de).lte("day", ate).order("day").order("start_min").limit(600);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map(mapAtividade);
}

export async function resumoDoPlano(userId: string): Promise<{ contest: string; version: number; criadoEm: string } | null> {
  const { data } = await createAdminClient().from("study_schedules").select("contest_name, version, created_at").eq("user_id", userId).eq("active", true).maybeSingle();
  const r = data as { contest_name: string; version: number; created_at: string } | null;
  return r ? { contest: r.contest_name, version: r.version, criadoEm: r.created_at } : null;
}

export async function iniciarAtividade(userId: string, id: string) {
  const { error } = await createAdminClient().from("study_activities").update({ status: "em_andamento", started_at: new Date().toISOString() }).eq("id", id).eq("user_id", userId).in("status", ["pendente", "reprogramado", "em_andamento"]);
  if (error) throw new Error(error.message);
}

export async function concluirAtividade(userId: string, id: string, r: { minutos: number; acertos?: number | null; dificuldade: "nenhuma" | "baixa" | "media" | "alta" }) {
  const db = createAdminClient();
  const a = await db.from("study_activities").select("questions").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!a.data) throw new UserFacingError("Atividade não encontrada.", "not_found");
  const q = (a.data as { questions: number }).questions;
  const acertos = r.acertos == null ? null : Math.max(0, Math.min(q || 500, Math.round(r.acertos)));
  const { error } = await db.from("study_activities").update({ status: "concluido", done_at: new Date().toISOString(), actual_min: Math.max(0, Math.min(720, Math.round(r.minutos))), correct: acertos, difficulty: r.dificuldade }).eq("id", id).eq("user_id", userId);
  if (error) throw new Error(error.message);
}

export async function reprogramarAtividade(userId: string, id: string) {
  const { error } = await createAdminClient().from("study_activities").update({ status: "reprogramado" }).eq("id", id).eq("user_id", userId).neq("status", "concluido");
  if (error) throw new Error(error.message);
}

export { somaDias };
