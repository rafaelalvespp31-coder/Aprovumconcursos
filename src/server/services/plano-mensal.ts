import "server-only";
import { createAdminClient } from "../supabase";
import { UserFacingError } from "./trails";
import { brDay, effectivePlan, mensalLimitMessage, MENSAL_MAX, type MensalKind } from "@/domain/plans/limits";
import { currentOffer } from "@/domain/plans/offers";

/** Oferta paga em vigor do aluno ("mensal" | "semestral" | "anual" | "vitalicio"), ou "gratuito". */
export async function ofertaDoAluno(userId: string): Promise<ReturnType<typeof currentOffer>> {
  const { data } = await createAdminClient().from("subscriptions").select("plan_id, status, current_period_end, billing_period").eq("user_id", userId).maybeSingle();
  if (!data) return "gratuito";
  const eff = effectivePlan({ planId: data.plan_id as string, status: data.status as string, currentPeriodEnd: data.current_period_end as string | null });
  return currentOffer(eff.paid, (data.billing_period as string | null) ?? null, !!data.current_period_end);
}

async function ehAdmin(userId: string): Promise<boolean> {
  const r = await createAdminClient().from("admin_roles").select("user_id").eq("user_id", userId).eq("role", "admin").maybeSingle();
  return !!r.data;
}

/** true quando o aluno está no plano MENSAL (e não é admin): vale o limite diário. */
export async function noPlanoMensal(userId: string): Promise<boolean> {
  if (await ehAdmin(userId)) return false;
  return (await ofertaDoAluno(userId)) === "mensal";
}

/**
 * Reserva 1 uso do dia para o plano mensal. Lança o aviso quando o limite acabou.
 * Devolve uma função que desfaz a reserva (use se a ação falhar depois). Para os outros planos não faz nada.
 */
export async function reservarMensal(userId: string, kind: MensalKind): Promise<() => Promise<void>> {
  if (!(await noPlanoMensal(userId))) return async () => undefined;
  const { day } = brDay();
  const db = createAdminClient();
  const { data, error } = await db.rpc("bump_mensal_usage", { p_user: userId, p_kind: kind, p_day: day, p_max: MENSAL_MAX[kind] });
  if (error) throw new Error(`limite do plano indisponível: ${error.message}`);
  if (data !== true) throw new UserFacingError(mensalLimitMessage(kind), "plan_limit");
  return async () => {
    await db.rpc("refund_mensal_usage", { p_user: userId, p_kind: kind, p_day: day }).then(() => undefined, () => undefined);
  };
}
