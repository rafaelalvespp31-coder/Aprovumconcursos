/** Correção de redação avulsa: no plano gratuito cada redação corrigida pela IA custa R$ 5,00 (só PIX). Puro. */
export const REDACAO_OFFER = "redacao" as const;
export const REDACAO_PRICE_CENTS = 500;
export const REDACAO_LABEL = "Correção de redação";
export const REDACAO_PRICE_TEXT = "R$ 5,00";

/** Nome do que foi pago (plano ou correção avulsa), para históricos e admin. */
export function paidItemLabel(offer: string, plans: Record<string, { label: string }>): string {
  if (offer === REDACAO_OFFER) return REDACAO_LABEL;
  if (offer === "curso") return "Curso do concurso";
  return plans[offer]?.label ?? offer;
}

/** Mensagem quando o aluno do plano gratuito tenta enviar sem ter pago a correção. */
export const REDACAO_PAGAMENTO_MSG = `No plano gratuito cada correção de redação custa ${REDACAO_PRICE_TEXT}, pago por PIX. Gere o PIX para enviar.`;
