import { createAdminClient } from "@/server/supabase";
import { getMentorGoal } from "@/server/services/mentor-goal";

/** Um plano de estudo = um concurso que o aluno montou (guardado em profiles.preferences.planos_estudo, na ordem em que foram montados). */
export interface PlanoAluno { editalId: string; nome: string; cargo: string | null; ativo: boolean; desde: string }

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
  const { lista } = await lerGuardados(userId);
  if (!lista.length) return [];
  const db = createAdminClient();
  const { data } = await db.from("edital_preparations").select("id, contest_name, role_name, status").eq("user_id", userId).in("id", lista.map((p) => p.editalId));
  const preps = new Map(((data ?? []) as Array<{ id: string; contest_name: string | null; role_name: string | null; status: string }>).filter((p) => ["concluido", "conferencia"].includes(p.status)).map((p) => [p.id, p]));
  const atual = (await getMentorGoal(userId).catch(() => null))?.editalId;
  return lista.filter((p) => preps.has(p.editalId)).map((p) => {
    const e = preps.get(p.editalId)!;
    return { editalId: p.editalId, nome: e.contest_name?.trim() || "Meu concurso", cargo: e.role_name, ativo: p.editalId === atual, desde: p.em };
  });
}
