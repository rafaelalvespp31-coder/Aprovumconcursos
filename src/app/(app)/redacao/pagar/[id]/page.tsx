import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { getMyPlan } from "@/server/services/plans";
import { getSubmission, redacaoPaga } from "@/server/services/redacao";
import { mpConfigured } from "@/server/services/payments";
import { contar, validarParaEnvio } from "@/domain/redacao/texto";
import { PagarRedacao } from "@/components/redacao/pagar-redacao";

export const metadata = { title: "Pagar correção" };
export const dynamic = "force-dynamic";

/** Plano gratuito: a correção por IA custa R$ 5,00 por redação. O PIX é gerado assim que esta página abre. */
export default async function PagarRedacaoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/redacao/pagar/${id}`);
  const sub = await getSubmission(user.id, id);
  if (!sub) redirect("/redacao/escrever");
  if (!["rascunho", "falhou"].includes(sub.status)) redirect(`/redacao/${sub.id}`);
  const plan = await getMyPlan(user.id);
  // Plano pago, degustação e admin não pagam por redação.
  if (plan.unlimited) redirect(`/redacao/escrever?id=${sub.id}`);
  if (!validarParaEnvio(sub.body).ok) redirect(`/redacao/escrever?id=${sub.id}`);
  const jaPaga = await redacaoPaga(user.id, sub.id);
  const publicKey = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim() ?? "";
  return <PagarRedacao id={sub.id} titulo={sub.title || sub.themeTitle || "Sua redação"} palavras={contar(sub.body).words} jaPaga={jaPaga} disponivel={mpConfigured() && !!publicKey} publicKey={publicKey} />;
}
