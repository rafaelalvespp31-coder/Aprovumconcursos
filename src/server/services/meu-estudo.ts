import "server-only";
import { createAdminClient, createUserClient } from "@/server/supabase";
import { getStudyStats } from "@/server/queries";
import { atividadesDoPeriodo, concluirAtividade, listarErros, reabrirAtividade, resumoDoPlano } from "./inteligencia";
import { brDay } from "@/domain/plans/limits";
import { computeGamification } from "@/domain/progress/gamification";
import { aulasPorAssunto, ITENS_ROTINA, missaoDaRotina, missaoDoPlano, painelDoEstudo, type AulaDoAssunto, type ItemMissao, type LinhaAula, type LinhaProgresso, type PainelEstudo } from "@/domain/studies/meu-estudo";
import { UserFacingError } from "./trails";

export interface DadosMeuEstudo { aulas: Record<string, AulaDoAssunto[]>; painel: PainelEstudo; missao: { origem: "plano" | "rotina"; itens: ItemMissao[] } }
type Prefs = Record<string, unknown> & { missao_hoje?: { dia: string; feitos: string[] } };

/** Aulas de cada assunto, painel de desempenho e missão do dia, só com registros do próprio aluno. */
export async function dadosDoMeuEstudo(userId: string, atual: { lessonId: string; lessonTitle: string; minutes: number } | null, ativos: readonly string[]): Promise<DadosMeuEstudo> {
  const db = await createUserClient(), hoje = brDay().day;
  const [aulas, prog, stats, atividade, perfil, revisoes, plano, doDia, erros] = await Promise.all([
    db.from("lessons").select("id, trail_id, title, sort_order, estimated_minutes").eq("user_id", userId).order("sort_order").limit(5000),
    db.from("learning_progress").select("lesson_id, state, levels_passed, reading_completed_at, passed_at").eq("user_id", userId).limit(5000),
    getStudyStats(), db.rpc("my_daily_activity", { p_days: 14 }),
    db.from("profiles").select("daily_questions_goal, preferences").eq("id", userId).maybeSingle(),
    db.from("review_schedules").select("lesson_id", { count: "exact", head: true }).eq("user_id", userId).lte("due_at", new Date().toISOString()),
    resumoDoPlano(userId).catch(() => null), atividadesDoPeriodo(userId, hoje, hoje).catch(() => []), listarErros(userId).catch(() => []),
  ]);
  if (aulas.error) throw new Error(aulas.error.message);
  const linhas = (aulas.data ?? []) as LinhaAula[], progresso = (prog.data ?? []) as LinhaProgresso[], dias = ((atividade.data ?? []) as Array<{ correct: number; wrong: number }>).map((d) => ({ correct: Number(d.correct), wrong: Number(d.wrong) }));
  const painel = painelDoEstudo({ ativos: new Set(ativos), aulas: linhas, progresso, inicioDoMes: `${hoje.slice(0, 7)}-01T03:00:00Z`, atividade: dias, respondidas: stats.answered, certas: stats.correct, dias: computeGamification(stats).streak.current });
  const p = perfil.data as { daily_questions_goal: number | null; preferences: Prefs | null } | null, m = p?.preferences?.missao_hoje, marcados = m?.dia === hoje && Array.isArray(m.feitos) ? m.feitos.map(String) : [], doPlano = plano ? missaoDoPlano(doDia) : [];
  return {
    aulas: aulasPorAssunto(linhas, progresso), painel,
    missao: doPlano.length ? { origem: "plano", itens: doPlano } : { origem: "rotina", itens: missaoDaRotina({ revisoes: revisoes.count ?? 0, aula: atual ? { id: atual.lessonId, titulo: atual.lessonTitle, minutos: atual.minutes, feita: false } : null, questoesHoje: painel.questoesHoje, metaQuestoes: p?.daily_questions_goal ?? 20, erros: erros.filter((e) => !e.resolvido).length, marcados }) },
  };
}

/** Marca (ou desmarca) um item da missão de hoje. Do cronograma: grava na própria atividade. Da rotina: guarda no perfil, só para hoje. */
export async function marcarMissao(userId: string, id: string, feito: boolean): Promise<void> {
  if (/^[0-9a-f-]{36}$/i.test(id)) {
    if (!feito) return reabrirAtividade(userId, id);
    const { data } = await createAdminClient().from("study_activities").select("start_min, end_min").eq("id", id).eq("user_id", userId).maybeSingle(), a = data as { start_min: number; end_min: number } | null;
    if (!a) throw new UserFacingError("Atividade não encontrada.", "not_found");
    return concluirAtividade(userId, id, { minutos: a.end_min - a.start_min, acertos: null, dificuldade: "nenhuma" });
  }
  if (!(ITENS_ROTINA as readonly string[]).includes(id)) throw new UserFacingError("Item inválido.", "not_found");
  const db = createAdminClient(), dia = brDay().day, { data, error } = await db.from("profiles").select("preferences").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  const prefs = ((data as { preferences?: Prefs } | null)?.preferences ?? {}) as Prefs, feitos = new Set(prefs.missao_hoje?.dia === dia ? prefs.missao_hoje.feitos : []); if (feito) feitos.add(id); else feitos.delete(id);
  const up = await db.from("profiles").update({ preferences: { ...prefs, missao_hoje: { dia, feitos: [...feitos] } } }).eq("id", userId); if (up.error) throw new Error(up.error.message);
}
