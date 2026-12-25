import { cookies } from "next/headers";
import { isAdmin, requireUser } from "@/server/auth";
import { getProfile } from "@/server/queries";
import { effectivePlan } from "@/domain/plans/limits";
import { normalizeCouponCode } from "@/domain/partners/coupon";
import { PARTNER_COOKIE } from "@/server/services/referrals";
import { mpConfigured } from "@/server/services/payments";
import { HeroOperador } from "@/components/hero/hero-operador";
import { getStudiesHome } from "@/server/studies-home";
import type { AgoraDoAluno } from "@/components/hero/inicio/acessos";
import { AssinarTopo } from "@/components/plano/assinar";

/** A aula em andamento, para o cartão principal. Se a leitura falhar, a página abre do mesmo jeito, sem ela. */
async function agoraDoAluno(): Promise<AgoraDoAluno> {
  const h = await getStudiesHome().catch(() => null), c = h?.current;
  return { nome: h?.name ?? null, aula: c ? { href: `/aula/${c.lessonId}`, titulo: c.lessonTitle, estudo: c.trailTitle, feitas: c.lessonsDone, total: c.lessonsTotal, minutos: c.minutes } : null };
}

export const metadata = { title: "APROVUM" };
export const dynamic = "force-dynamic";

/** Página principal pós-login: arte do operador com o fogo dos olhos animado em three.js. Plano gratuito vê o botão "Assinar". */
export default async function MissaoPage() {
  const user = await requireUser("/painel");
  const dados = agoraDoAluno(); // chega depois, sem segurar a abertura da página
  // se a leitura do plano falhar, o botão não aparece: melhor do que oferecer assinatura a quem já pagou
  const [perfil, admin] = await Promise.all([getProfile().catch(() => null), isAdmin().catch(() => true)]);
  const sub = perfil?.subscription as unknown as { plan_id: string; status: string; current_period_end?: string | null } | null | undefined;
  const gratuito = !!perfil && !admin && !effectivePlan(sub ? { planId: sub.plan_id, status: sub.status, currentPeriodEnd: sub.current_period_end ?? null } : null).paid;
  const publicKey = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim();
  const mp = gratuito && publicKey && mpConfigured() ? { publicKey, email: user.email ?? null, refCupom: normalizeCouponCode((await cookies()).get(PARTNER_COOKIE)?.value) || null } : null;
  return (
    <>
      {gratuito && <AssinarTopo mp={mp} />}
      <HeroOperador dados={dados} />
    </>
  );
}
