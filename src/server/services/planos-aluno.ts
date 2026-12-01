import { createAdminClient } from "@/server/supabase";
import { getMentorGoal } from "@/server/services/mentor-goal";

/** Um plano de estudo = um concurso que o aluno montou (guardado em profiles.preferences.planos_estudo, na ordem em que foram montados). */
export interface PlanoAluno { editalId: string; nome: string; cargo: string | null; ativo: boolean; desde: string; /** Todas as cópias do mesmo concurso que o aluno tem (o plano é um só). */ ids: string[] }

interface Guardado { editalId: string; em: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function lerGuardados(userId: string): Promise<{ lista: Guardado[]; prefs: Record<string, unknown> }> {
  const { data } = await createAdminClient().from("profiles").select("preferences").eq("id", userId).maybeSingle();
  const prefs = ((data as { preferences?: Record<string, unknown> } | null)?.preferences ?? {}) as Record<string, unknown>;
  const bruto = Array.isArray(prefs.planos_estudo) ? (prefs.planos_estudo as unknown[]) : [];
  const lista = bruto.filter((x): x is Guardado => !!x && typeof (x as Guardado).editalId === "string" && UUID.test((x as Guardado).editalId)).map((x) => ({ editalId: x.editalId, em: typeof x.em === "string" ? x.em : "" }));
  return { lista, prefs };
}

/** Registra o plano do edital (uma vez só). `novo` = é a primeira vez que o aluno monta este plano. */
export async function registrarPlano(userId: string, editalId: string, anterior?: string): Promise<{ total: number; novo: boolean }> {
  const { lista, prefs } = await lerGuardados(userId);
  // O plano que o aluno tinha ANTES desta escolha (quando a lista ainda não existia) também conta.
  const atual = anterior;
  const base = [...lista];
  if (atual && !base.some((p) => p.editalId === atual)) base.unshift({ editalId: atual, em: "" });
  if (base.some((p) => p.editalId === editalId)) return { total: base.length, novo: false };
  base.push({ editalId, em: new Date().toISOString() });
  const up = await createAdminClient().from("profiles").update({ preferences: { ...prefs, planos_estudo: base.slice(-20) } }).eq("id", userId);
  if (up.error) throw new Error(up.error.message);
  return { total: base.length, novo: true };
}

/** Planos do aluno (só os que ainda têm edital dele), com o atual marcado. */
export async function listarPlanos(userId: string): Promise<PlanoAluno[]> {
  const { lista: guardados } = await lerGuardados(userId);
  const db = createAdminClient();
  // Planos de antes desta lista existir: o concurso atual e os que já têm cronograma também contam.
  const atual0 = (await getMentorGoal(userId).catch(() => null))?.editalId;
  const sch = await db.from("study_schedules").select("edital_id, created_at").eq("user_id", userId).order("created_at", { ascending: true });
  const lista: Guardado[] = [...guardados];
  const tem = (id: string) => lista.some((p) => p.editalId === id);
  for (const r of ((sch.data ?? []) as Array<{ edital_id: string | null; created_at: string }>)) if (r.edital_id && UUID.test(r.edital_id) && !tem(r.edital_id)) lista.push({ editalId: r.edital_id, em: r.created_at });
  if (atual0 && !tem(atual0)) lista.push({ editalId: atual0, em: "" });
  if (!lista.length) return [];
  const { data } = await db.from("edital_preparations").select("id, contest_name, role_name, status").eq("user_id", userId).in("id", lista.map((p) => p.editalId));
  const preps = new Map(((data ?? []) as Array<{ id: string; contest_name: string | null; role_name: string | null; status: string }>).filter((p) => ["concluido", "conferencia"].includes(p.status)).map((p) => [p.id, p]));
  const atual = (await getMentorGoal(userId).catch(() => null))?.editalId;
  const comSch = new Set(((sch.data ?? []) as Array<{ edital_id: string | null }>).map((r) => r.edital_id).filter((x): x is string => !!x));
  const grupos = new Map<string, PlanoAluno>();
  for (const p of lista) {
    const e = preps.get(p.editalId);
    if (!e) continue;
    const nome = e.contest_name?.trim() || "Meu concurso";
    const chave = `${nome}|${e.role_name ?? ""}`.toLowerCase().replace(/\s+/g, " ");
    const novo: PlanoAluno = { editalId: p.editalId, nome, cargo: e.role_name, ativo: p.editalId === atual0, desde: p.em, ids: [p.editalId] };
    const g = grupos.get(chave);
    if (!g) { grupos.set(chave, novo); continue; }
    // Mesmo concurso em duplicidade: fica um só (o atual; senão o que tem cronograma; senão o mais recente).
    const nota = (x: PlanoAluno) => (x.ativo ? 2 : 0) + (comSch.has(x.editalId) ? 1 : 0);
    const melhor = nota(novo) > nota(g) || (nota(novo) === nota(g) && novo.desde > g.desde) ? novo : g;
    grupos.set(chave, { ...melhor, ativo: novo.ativo || g.ativo, ids: [...g.ids, p.editalId] });
  }
  return [...grupos.values()];
}

/** Exclui o plano: tira da lista e apaga os cronogramas (e atividades) daquele edital. O edital em si não é apagado. */
export async function excluirPlano(userId: string, editalIds: string[]): Promise<void> {
  const alvos = editalIds.filter((x) => UUID.test(x));
  if (!alvos.length) return;
  const { lista, prefs } = await lerGuardados(userId);
  const db = createAdminClient();
  const sch = await db.from("study_schedules").select("id").eq("user_id", userId).in("edital_id", alvos);
  const ids = ((sch.data ?? []) as Array<{ id: string }>).map((x) => x.id);
  if (ids.length) {
    const a = await db.from("study_activities").delete().eq("user_id", userId).in("schedule_id", ids);
    if (a.error) throw new Error(a.error.message);
    const d = await db.from("study_schedules").delete().eq("user_id", userId).in("id", ids);
    if (d.error) throw new Error(d.error.message);
  }
  const up = await db.from("profiles").update({ preferences: { ...prefs, planos_estudo: lista.filter((p) => !alvos.includes(p.editalId)) } }).eq("id", userId);
  if (up.error) throw new Error(up.error.message);
}
