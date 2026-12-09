import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth";
import { publicEnv } from "@/lib/env";
import { cookies } from "next/headers";
import { normalizeCouponCode } from "@/domain/partners/coupon";
import { PARTNER_COOKIE } from "@/server/services/referrals";
import { mpConfigured } from "@/server/services/payments";
import { Vitrine } from "@/components/vitrine/vitrine";

/** Página pública do APROVUM. Quem já entrou vai direto ao painel. */
export default async function Home() {
  const configured = publicEnv().configured;
  const user = configured ? await getSessionUser().catch(() => null) : null;
  if (user) redirect("/painel");
  const chave = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim();
  const refCupom = normalizeCouponCode((await cookies()).get(PARTNER_COOKIE)?.value);
  return <Vitrine publicKey={chave && mpConfigured() ? chave : null} refCupom={refCupom} />;
}
