import "server-only";
import { createAdminClient } from "../supabase";
import { auditLog } from "../observability";
import { UserFacingError } from "./trails";
import { computeMentor } from "./mentor";
import { topicosDe } from "./edital-topicos";
import { abrirAulaDoCatalogo, resolverAulaPorVoz } from "./mentor-navegacao";
import { normalizar, palavrasDaConsulta } from "@/domain/mentor/navegacao";
import { brDay } from "@/domain/plans/limits";
import { normalizarJanelas, PADRAO, deMin, type Disponibilidade, type Janela } from "@/domain/inteligencia/disponibilidade";
import { analisarExecucao, chaveTopico, evidenciaPorTopico, type Ajustes, type LogAtividade, type Sugestao } from "@/domain/inteligencia/adaptacao";
import { ehTipo, resumirErros, type ErroReg, type TipoErro } from "@/domain/inteligencia/erros";
import { aiEnabled, getAIProvider } from "@/ai";
import { wrapUntrusted } from "@/ai/untrusted";
import { logEvent } from "../observability";
import { montarContexto, RespostaAssistenteSchema, SISTEMA_ASSISTENTE, type RespostaAssistente } from "@/domain/inteligencia/assistente";
import { enforceRateLimit } from "./trails";
import { compor } from "@/domain/inteligencia/simulado";
import { createNotebook } from "./notebooks";
import { classificar, type Nivel } from "@/domain/inteligencia/dominio";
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

/** O aluno já disse quando pode estudar? (pelo menos uma janela válida) */
export async function temDisponibilidade(userId: string): Promise<boolean> {
  const d = await carregarDisponibilidade(userId);
  return normalizarJanelas(d.windows).ok.length > 0;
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
export async function gerarPlano(userId: string, dias = 28, ajustes?: Ajustes & { motivo?: string; mudancas?: string[] }): Promise<ResultadoGeracao> {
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
  // Evidência por ASSUNTO a partir do que o aluno registrou nas atividades (histórico de todos os planos); com 10+ questões do assunto vale só ela.
  const logs = await carregarLogs(userId, somaDias(brDay().day, -60));
  const evid = evidenciaPorTopico(logs);
  const topicos: TopicoEntrada[] = est.topicos.map((t) => {
    const disc = desempenho(t.disciplina);
    const own = evid.get(chaveTopico(t.disciplina, t.topico));
    const dados = own && own.valid >= 10 ? { valid: own.valid, correct: own.correct } : { valid: disc.valid + (own?.valid ?? 0), correct: disc.correct + (own?.correct ?? 0) };
    return { disciplina: t.disciplina, topico: t.topico, pesoDisciplina: Math.round(((contagem.get(t.disciplina) ?? 0) / maior) * 100), ...dados };
  });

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
  const r = gerarCronograma({ hoje, dias, disp, topicos, diasParaProva: m.plan?.daysToExam ?? null, ocupados, teoriaFeita, reforcar: ajustes?.reforcar, aliviar: ajustes?.aliviar });
  if (!r.atividades.length) return { avisos: r.avisos, prioridades: r.prioridades, total: 0 };

  if (ativo.data) await db.from("study_schedules").update({ active: false }).eq("id", (ativo.data as { id: string }).id).eq("user_id", userId);
  const novo = await db.from("study_schedules").insert({ user_id: userId, edital_id: m.goal.editalId, contest_name: est.nome, version: ((ultima.data as { version: number } | null)?.version ?? 0) + 1, active: true, params: { dias, hoje, topicos: topicos.length, bloco: disp.blockMin, pausa: disp.breakMin, ...(ajustes?.motivo ? { motivo: ajustes.motivo, mudancas: ajustes.mudancas ?? [] } : {}) } }).select("id").single();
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

/**
 * Para onde a atividade leva o aluno: teoria, revisão e caderno de erros abrem direto a aula catalogada do assunto
 * (primeiro pela ligação do edital com o catálogo; senão pelo título); questões e simulado abrem o banco de questões.
 */
export async function destinoDaAtividade(userId: string, id: string): Promise<string> {
  const db = createAdminClient();
  const a = await db.from("study_activities").select("kind, subject, topic, schedule_id").eq("id", id).eq("user_id", userId).maybeSingle();
  if (!a.data) throw new UserFacingError("Atividade não encontrada.", "not_found");
  const { kind, topic, schedule_id } = a.data as { kind: Atividade["kind"]; subject: string; topic: string; schedule_id: string };
  if (kind === "questoes" || kind === "simulado") return "/questoes";
  let consulta = topic;
  try {
    const sc = await db.from("study_schedules").select("edital_id").eq("id", schedule_id).eq("user_id", userId).maybeSingle();
    const editalId = (sc.data as { edital_id: string | null } | null)?.edital_id;
    if (editalId) {
      const t = await db.from("edital_topics").select("id").eq("preparation_id", editalId).eq("user_id", userId).eq("title", topic).limit(1).maybeSingle();
      const tid = (t.data as { id: string } | null)?.id;
      if (tid) {
        const l = await db.from("edital_topic_lessons").select("catalog_topic_id, score").eq("topic_id", tid).limit(40);
        const ids = ((l.data ?? []) as Array<{ catalog_topic_id: string; score: number }>).map((x) => x.catalog_topic_id);
        const score = new Map(((l.data ?? []) as Array<{ catalog_topic_id: string; score: number }>).map((x) => [x.catalog_topic_id, Number(x.score)]));
        if (ids.length) {
          const c = await db.from("catalog_topics").select("id, title").in("id", ids).eq("status", "publicado");
          const palavras = palavrasDaConsulta(topic);
          // vários vínculos empatam em pontuação: fica o de título mais parecido com o assunto do plano
          const melhor = ((c.data ?? []) as Array<{ id: string; title: string }>)
            .map((x) => { const alvo = new Set(palavrasDaConsulta(x.title)); const comum = palavras.filter((p) => alvo.has(p)).length; return { ...x, pts: (normalizar(x.title) === normalizar(topic) ? 100 : 0) + comum * 10 - Math.abs(alvo.size - palavras.length) + (score.get(x.id) ?? 0) }; })
            .sort((x, y) => y.pts - x.pts)[0];
          if (melhor) {
            const destino = await abrirAulaDoCatalogo(userId, melhor.id, melhor.title);
            if (destino) return destino;
            consulta = melhor.title;
          }
        }
      }
    }
  } catch { /* sem a ligação, procura pelo título do assunto */ }
  const r = await resolverAulaPorVoz(userId, consulta).catch(() => null);
  return r && r.ok ? r.destino : "/trilhas";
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

/** Desfaz a conclusão (o aluno marcou sem querer): volta a pendente e apaga o registro da execução. */
export async function reabrirAtividade(userId: string, id: string) {
  const { error } = await createAdminClient().from("study_activities").update({ status: "pendente", done_at: null, actual_min: null, correct: null, difficulty: null }).eq("id", id).eq("user_id", userId).eq("status", "concluido");
  if (error) throw new Error(error.message);
}

export async function reprogramarAtividade(userId: string, id: string) {
  const { error } = await createAdminClient().from("study_activities").update({ status: "reprogramado" }).eq("id", id).eq("user_id", userId).neq("status", "concluido");
  if (error) throw new Error(error.message);
}

export { somaDias };

/** Atividades do aluno (de TODAS as versões do plano) desde uma data: base do diagnóstico, do replanejamento e do painel. */
export async function carregarLogs(userId: string, desde: string): Promise<LogAtividade[]> {
  const { data, error } = await createAdminClient().from("study_activities").select("day, kind, subject, topic, status, start_min, end_min, actual_min, questions, correct, difficulty").eq("user_id", userId).gte("day", desde).order("day").limit(3000);
  if (error) throw new Error(error.message);
  const vistos = new Set<string>();
  const out: LogAtividade[] = [];
  for (const r of (data ?? []) as Row[]) {
    // o mesmo horário pode existir em planos antigos e no novo (cópia do que foi feito): conta uma vez
    const k = `${r.day}|${r.start_min}|${r.topic}|${r.status}`;
    if (vistos.has(k)) continue;
    vistos.add(k);
    out.push({ day: r.day as string, kind: r.kind as string, subject: r.subject as string, topic: r.topic as string, status: r.status as LogAtividade["status"], plannedMin: (r.end_min as number) - (r.start_min as number), actualMin: (r.actual_min as number | null) ?? null, questions: (r.questions as number) ?? 0, correct: (r.correct as number | null) ?? null, difficulty: (r.difficulty as LogAtividade["difficulty"]) ?? null });
  }
  return out;
}

/** Sugestões de ajuste ainda não decididas pelo aluno. */
export async function sugestoesPendentes(userId: string): Promise<Sugestao[]> {
  const hoje = brDay().day;
  const logs = await carregarLogs(userId, somaDias(hoje, -21));
  const todas = analisarExecucao(logs, hoje, resumirErros(await listarErros(userId)).recorrentes);
  if (!todas.length) return [];
  const { data } = await createAdminClient().from("study_recommendations").select("chave").eq("user_id", userId).in("chave", todas.map((x) => x.chave));
  const decididas = new Set(((data ?? []) as Array<{ chave: string }>).map((r) => r.chave));
  return todas.filter((x) => !decididas.has(x.chave));
}

/** O aluno aceita ou rejeita. A sugestão é recalculada no servidor (o cliente só informa a chave). Aceitar refaz o cronograma com o ajuste. */
export async function decidirSugestao(userId: string, chave: string, aceitar: boolean): Promise<ResultadoGeracao | null> {
  const s = (await sugestoesPendentes(userId)).find((x) => x.chave === chave);
  if (!s) throw new UserFacingError("Esta sugestão não está mais disponível.", "not_found");
  let r: ResultadoGeracao | null = null;
  if (aceitar) r = await gerarPlano(userId, 28, { ...s.ajustes, motivo: s.titulo, mudancas: s.oQueMudou });
  const { error } = await createAdminClient().from("study_recommendations").upsert({ user_id: userId, chave, cenario: s.cenario, status: aceitar ? "aceita" : "rejeitada", payload: { titulo: s.titulo, oQueMudou: s.oQueMudou, porQue: s.porQue, beneficio: s.beneficio }, decided_at: new Date().toISOString() }, { onConflict: "user_id,chave" });
  if (error) throw new Error(error.message);
  return r;
}

export interface VersaoPlano { version: number; active: boolean; criadoEm: string; motivo: string | null; mudancas: string[] }
export async function historicoVersoes(userId: string): Promise<VersaoPlano[]> {
  const { data } = await createAdminClient().from("study_schedules").select("version, active, created_at, params").eq("user_id", userId).order("version", { ascending: false }).limit(20);
  return ((data ?? []) as Array<{ version: number; active: boolean; created_at: string; params: { motivo?: string; mudancas?: string[] } | null }>).map((v) => ({ version: v.version, active: v.active, criadoEm: v.created_at, motivo: v.params?.motivo ?? null, mudancas: v.params?.mudancas ?? [] }));
}

/** Total de assuntos do plano ativo (para a cobertura do edital). */
export async function topicosDoPlano(userId: string): Promise<number> {
  const { data } = await createAdminClient().from("study_schedules").select("params").eq("user_id", userId).eq("active", true).maybeSingle();
  return Number((data as { params?: { topicos?: number } } | null)?.params?.topicos ?? 0);
}

export async function listarErros(userId: string, limite = 300): Promise<ErroReg[]> {
  const { data, error } = await createAdminClient().from("study_errors").select("id, day, subject, topic, tipo, anotacao, resolvido").eq("user_id", userId).order("created_at", { ascending: false }).limit(limite);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Row[]).map((r) => ({ id: r.id as string, day: r.day as string, subject: r.subject as string, topic: r.topic as string, tipo: r.tipo as TipoErro, anotacao: (r.anotacao as string) ?? "", resolvido: !!r.resolvido }));
}

export async function registrarErro(userId: string, e: { subject: string; topic: string; tipo: string; anotacao: string }): Promise<void> {
  const subject = e.subject.trim().slice(0, 120), topic = e.topic.trim().slice(0, 160);
  if (!subject || !topic) throw new UserFacingError("Informe a disciplina e o assunto.", "invalid_input");
  if (!ehTipo(e.tipo)) throw new UserFacingError("Escolha o tipo do erro.", "invalid_input");
  const { error } = await createAdminClient().from("study_errors").insert({ user_id: userId, day: brDay().day, subject, topic, tipo: e.tipo, anotacao: e.anotacao.trim().slice(0, 600) });
  if (error) throw new Error(error.message);
}

export async function marcarErro(userId: string, id: string, resolvido: boolean): Promise<void> {
  const { data, error } = await createAdminClient().from("study_errors").update({ resolvido, resolved_at: resolvido ? new Date().toISOString() : null }).eq("id", id).eq("user_id", userId).select("id");
  if (error) throw new Error(error.message);
  if (!data?.length) throw new UserFacingError("Erro não encontrado.", "not_found");
}

/** Assuntos conhecidos do plano (para o formulário sugerir disciplina/assunto sem digitação livre errada). */
export async function assuntosDoPlano(userId: string): Promise<Array<{ subject: string; topic: string }>> {
  const { data } = await createAdminClient().from("study_activities").select("subject, topic").eq("user_id", userId).limit(1500);
  const v = new Set<string>(); const out: Array<{ subject: string; topic: string }> = [];
  for (const r of (data ?? []) as Array<{ subject: string; topic: string }>) { const k = `${r.subject}|${r.topic}`; if (!v.has(k)) { v.add(k); out.push(r); } }
  return out.sort((a, b) => a.subject.localeCompare(b.subject) || a.topic.localeCompare(b.topic));
}

export interface DiagDisciplina { nome: string; peso: number; subjectId: string | null; disponiveis: number; valid: number; correct: number; nivel: Nivel; pct: number | null }
const nomesIguais = (a: string, b: string) => !!a && !!b && (a.includes(b) || b.includes(a));

/** Diagnóstico por disciplina do edital escolhido: questões publicadas na plataforma + o que o aluno já respondeu (nível só com evidência mínima). */
export async function diagnosticoDoPlano(userId: string): Promise<{ concurso: string; disciplinas: DiagDisciplina[] } | null> {
  const m = await computeMentor(userId);
  if (!m.goal?.editalId) return null;
  const est = await estruturaDoEdital(userId, m.goal.editalId);
  if (!est) return null;
  const db = createAdminClient();
  const [{ data: subs }, { data: qs }] = await Promise.all([
    db.from("subjects").select("id, name").eq("status", "ativa").limit(500),
    db.from("bank_questions").select("subject_id").eq("status", "publicada").limit(50000),
  ]);
  const cont = new Map<string, number>();
  for (const q of (qs ?? []) as Array<{ subject_id: string | null }>) if (q.subject_id) cont.set(q.subject_id, (cont.get(q.subject_id) ?? 0) + 1);
  const bancos = ((subs ?? []) as Array<{ id: string; name: string }>).map((x) => ({ ...x, k: norm(x.name) }));
  const discs = [...new Set(est.topicos.map((t) => t.disciplina))];
  const nTop = new Map<string, number>(); est.topicos.forEach((t) => nTop.set(t.disciplina, (nTop.get(t.disciplina) ?? 0) + 1));
  const maiorTop = Math.max(...nTop.values());
  const disciplinas = discs.map((nome): DiagDisciplina => {
    const k = norm(nome);
    const sub = bancos.find((b) => b.k === k) ?? bancos.find((b) => nomesIguais(b.k, k));
    let valid = 0, correct = 0;
    for (const t of m.result.topics) if (t.subject && nomesIguais(norm(t.subject), k)) { valid += t.valid; correct += t.correct; }
    const c = classificar(valid, correct);
    return { nome, peso: Math.round(((nTop.get(nome) ?? 0) / maiorTop) * 100), subjectId: sub?.id ?? null, disponiveis: sub ? cont.get(sub.id) ?? 0 : 0, valid, correct, nivel: c.nivel, pct: c.pct };
  });
  return { concurso: est.nome, disciplinas };
}

/** Cria um caderno de questões (o mesmo que o aluno já usa) com as disciplinas do edital que têm questões publicadas. */
export async function criarCadernoDiagnostico(userId: string, tipo: "diagnostico" | "simulado" = "diagnostico"): Promise<string> {
  const d = await diagnosticoDoPlano(userId);
  if (!d) throw new UserFacingError("Escolha o seu concurso no card Concursos primeiro.", "invalid_input");
  const incluidas = tipo === "simulado" ? new Set(compor(d.disciplinas, 20).map((c) => c.nome)) : null;
  const ids = d.disciplinas.filter((x) => x.subjectId && x.disponiveis > 0 && (!incluidas || incluidas.has(x.nome))).map((x) => x.subjectId!);
  if (!ids.length) throw new UserFacingError("Ainda não há questões publicadas para as disciplinas deste edital.", "not_found");
  return createNotebook(userId, { title: `${tipo === "simulado" ? "Simulado estratégico" : "Diagnóstico"} — ${d.concurso}`.slice(0, 80), filters: { subjects: [...new Set(ids)] } });
}

/** Dias até a prova do concurso escolhido (null se a data não é conhecida). */
export async function diasParaProvaDoAluno(userId: string): Promise<number | null> {
  const m = await computeMentor(userId);
  return m.plan?.daysToExam ?? null;
}

/** Pergunta ao assistente do plano. Só lê: não altera nada. IA desligada = aviso honesto, sem resposta falsa. */
export async function perguntarAoAssistente(userId: string, pergunta: string): Promise<RespostaAssistente> {
  const q = pergunta.replace(/\s+/g, " ").trim().slice(0, 400);
  if (q.length < 3) throw new UserFacingError("Escreva a sua pergunta.", "invalid_input");
  if (!aiEnabled("estudos")) throw new UserFacingError("O assistente por IA está desligado no momento. As abas Meu dia, Semana e Evolução continuam funcionando.", "not_configured");
  await enforceRateLimit(userId, "plano_assistente", 15, 60);
  const hoje = brDay().day;
  const [plano, ativs, sug, diag, erros, dias] = await Promise.all([
    resumoDoPlano(userId), atividadesDoPeriodo(userId, hoje, somaDias(hoje, 6)), sugestoesPendentes(userId).catch(() => []),
    diagnosticoDoPlano(userId).catch(() => null), listarErros(userId).catch(() => []), diasParaProvaDoAluno(userId).catch(() => null),
  ]);
  const r = resumirErros(erros);
  const hh = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  const contexto = montarContexto({
    concurso: plano?.contest ?? null, versao: plano?.version ?? null, diasParaProva: dias,
    hoje: ativs.filter((a) => a.day === hoje).map((a) => ({ hora: hh(a.startMin), tipo: a.kind, disciplina: a.subject, assunto: a.topic, status: a.status })),
    proximosDias: ativs.filter((a) => a.day > hoje).length,
    niveis: (diag?.disciplinas ?? []).map((d) => ({ disciplina: d.nome, nivel: d.nivel, respondidas: d.valid })),
    sugestoesPendentes: sug.map((x) => x.titulo), errosAbertos: r.abertos, errosRecorrentes: r.recorrentes.map((x) => x.topic), prontidao: null,
  });
  const dados = wrapUntrusted(contexto, "dados_do_aluno"), pg = wrapUntrusted(q, "pergunta_do_aluno");
  try {
    const res = await getAIProvider().generateStructured({ task: "recommend", schemaName: "assistente_plano", system: SISTEMA_ASSISTENTE, prompt: `${dados.text}\n\n${pg.text}`, schema: RespostaAssistenteSchema, maxOutputTokens: 700, temperature: 0.2, timeoutMs: 25_000 });
    return res.data;
  } catch (e) {
    await logEvent("plano.assistente.error", { userId, error: (e as Error).message.slice(0, 300) });
    throw new UserFacingError("O assistente não conseguiu responder agora. Tente de novo em instantes.", "ai_unavailable");
  }
}
