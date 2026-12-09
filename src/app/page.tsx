import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth";
import { publicEnv } from "@/lib/env";
import { cookies } from "next/headers";
import { normalizeCouponCode } from "@/domain/partners/coupon";
import { PARTNER_COOKIE } from "@/server/services/referrals";
import { mpConfigured } from "@/server/services/payments";
import { Vitrine } from "@/components/vitrine/vitrine";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Aprovum Concursos — pague uma vez, estude para sempre",
  description: "Mentor IA 24h, questões, simulados e redação corrigida. Acesso vitalício em até 12x de R$ 35,00 ou R$ 377,00 à vista.",
  openGraph: { title: "Aprovum Concursos — promoção de lançamento", description: "Acesso vitalício em até 12x de R$ 35,00 ou R$ 377,00 à vista.", type: "website", locale: "pt_BR" },
};

/** Página pública do APROVUM. Quem já entrou vai direto ao painel. */
export default async function Home() {
  const configured = publicEnv().configured;
  const user = configured ? await getSessionUser().catch(() => null) : null;
  if (user) redirect("/painel");
  const chave = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim();
  const refCupom = normalizeCouponCode((await cookies()).get(PARTNER_COOKIE)?.value);
  return <Vitrine publicKey={chave && mpConfigured() ? chave : null} refCupom={refCupom} />;
}
