import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { requireUser } from "@/server/auth";
import { getProfile } from "@/server/queries";
import { effectivePlan } from "@/domain/plans/limits";
import { normalizeCouponCode } from "@/domain/partners/coupon";
import { PARTNER_COOKIE } from "@/server/services/referrals";
import { mpConfigured } from "@/server/services/payments";
import { AssinarPagina } from "@/components/vitrine/assinar-pagina";

export const metadata: Metadata = { title: "Assinar o Aprovum", robots: { index: false } };

/** Página de pagamento do APROVUM. Quem já tem o plano vai ao painel; quem não está logado passa pelo login e volta aqui. */
export default async function AssinarRota() {
  const user = await requireUser("/assinar");
  const { subscription } = await getProfile();
  const sub = subscription as unknown as { plan_id: string; status: string; current_period_end?: string | null } | null;
  if (effectivePlan(sub ? { planId: sub.plan_id, status: sub.status, currentPeriodEnd: sub.current_period_end ?? null } : null).paid) redirect("/painel");
  const chave = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim();
  const refCupom = normalizeCouponCode((await cookies()).get(PARTNER_COOKIE)?.value);
  return <AssinarPagina publicKey={chave && mpConfigured() ? chave : null} email={user.email ?? null} refCupom={refCupom} />;
}
