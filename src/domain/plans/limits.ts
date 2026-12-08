/**
 * Planos do APROVUM: o gratuito tem limites diários; os pagos (Pro e Premium) são ilimitados.
 * Puro: decide o plano em vigor e se uma ação ainda cabe no dia (fuso de Brasília).
 */

export const FREE_LIMITS = {
  /** Aulas diferentes por dia (abrir ou responder as questões de uma aula conta como estudar aquela aula). */
  lessonsPerDay: 1,
  /** Questões respondidas por dia no banco de questões e nos cadernos. */
  questionsPerDay: 5,
  /** Questões do Modo Jogo por dia no plano gratuito (pago, degustação e admin: ilimitado). */
  gameQuestionsPerDay: 5,
} as const;

export const PLAN_IDS = ["free", "pro", "premium"] as const;
export type PlanId = (typeof PLAN_IDS)[number];
export const PLAN_LABELS: Record<PlanId, string> = { free: "Gratuito", pro: "Pro", premium: "Premium" };

export const BILLING_PERIODS = ["mensal", "semestral", "anual"] as const;
export type BillingPeriod = (typeof BILLING_PERIODS)[number];
export const PERIOD_MONTHS: Record<BillingPeriod, number> = { mensal: 1, semestral: 6, anual: 12 };
export const PERIOD_LABELS: Record<BillingPeriod, string> = { mensal: "Mensal", semestral: "Semestral", anual: "Anual" };

export interface SubscriptionRow {
  planId: string;
  status: string;
  /** Fim do período pago (null = sem data de vencimento). */
  currentPeriodEnd: string | null;
}

export type PlanState = "gratuito" | "ativo" | "expirado" | "cancelado";

/** Plano em vigor agora: pago vencido ou cancelado volta a valer como gratuito. */
export function effectivePlan(sub: SubscriptionRow | null, now: Date = new Date()): { planId: PlanId; paid: boolean; state: PlanState } {
  if (!sub || sub.planId === "free" || !(PLAN_IDS as readonly string[]).includes(sub.planId)) return { planId: "free", paid: false, state: "gratuito" };
  if (sub.status === "canceled") return { planId: "free", paid: false, state: "cancelado" };
  if (sub.currentPeriodEnd && new Date(sub.currentPeriodEnd).getTime() <= now.getTime()) return { planId: "free", paid: false, state: "expirado" };
  return { planId: sub.planId as PlanId, paid: true, state: "ativo" };
}

/** Novo vencimento ao marcar como pago: soma o período ao vencimento atual (se ainda vigente) ou a partir de hoje. */
export function nextPeriodEnd(currentEnd: string | null, period: BillingPeriod, now: Date = new Date()): Date {
  const base = currentEnd && new Date(currentEnd).getTime() > now.getTime() ? new Date(currentEnd) : now;
  const d = new Date(base);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + PERIOD_MONTHS[period]);
  // 31/jan + 1 mês = último dia de fevereiro (não 3 de março).
  if (d.getUTCDate() < day) d.setUTCDate(0);
  return d;
}

/** Dia corrente em Brasília (AAAA-MM-DD) e o instante em que ele começou. */
export function brDay(now: Date = new Date()): { day: string; start: string } {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return { day, start: new Date(`${day}T00:00:00-03:00`).toISOString() };
}

export type QuotaKind = "aula" | "questoes" | "jogo";

export function quotaFor(kind: QuotaKind): number {
  return kind === "aula" ? FREE_LIMITS.lessonsPerDay : kind === "questoes" ? FREE_LIMITS.questionsPerDay : FREE_LIMITS.gameQuestionsPerDay;
}

/** Mensagem quando o limite do dia acaba. */
export function limitMessage(kind: QuotaKind): string {
  if (kind === "aula") return `O plano gratuito libera ${FREE_LIMITS.lessonsPerDay} aula por dia e você já estudou a de hoje. Volte amanhã ou assine um plano para estudar sem limites.`;
  if (kind === "questoes") return `Você respondeu as ${FREE_LIMITS.questionsPerDay} questões de hoje do plano gratuito. Volte amanhã ou assine um plano para resolver sem limites.`;
  return `Você fez as ${FREE_LIMITS.gameQuestionsPerDay} questões do Modo Jogo de hoje do plano gratuito. O jogo está travado e libera amanhã, a partir da meia-noite (horário de Brasília). Planos pagos jogam sem limite.`;
}

/** Correções de redação por dia (plano pago e degustação; admin não tem limite). O plano gratuito não corrige de graça: paga R$ 5,00 por redação. */
export function redacaoDailyLimit(generalLimit: number): number {
  return generalLimit;
}

export function redacaoLimitMessage(limit: number): string {
  return `Você atingiu o limite de ${limit} correções por dia. Volte amanhã ou reescreva depois.`;
}

/** Usos de IA da redação por dia (além da correção): gratuito x pago/degustação. Ajuste aqui. */
export const REDACAO_IA_DIARIO = {
  "redacao.tema": { free: 1, pago: 10, label: "gerar propostas de tema" },
  "redacao.exercicio": { free: 1, pago: 10, label: "gerar exercícios" },
  "redacao.exercicio_correcao": { free: 1, pago: 10, label: "corrigir exercícios" },
  "redacao.comparacao": { free: 1, pago: 10, label: "comparar versões" },
  "redacao.chat": { free: 10, pago: 60, label: "conversar com o professor" },
} as const;
export type RedacaoIaKind = keyof typeof REDACAO_IA_DIARIO;

export function redacaoIaLimit(kind: RedacaoIaKind, plan: { unlimited: boolean }): number {
  return plan.unlimited ? REDACAO_IA_DIARIO[kind].pago : REDACAO_IA_DIARIO[kind].free;
}

export function redacaoIaMessage(kind: RedacaoIaKind, limit: number, free: boolean): string {
  const o = REDACAO_IA_DIARIO[kind].label;
  return free
    ? `O plano gratuito libera ${limit} uso${limit > 1 ? "s" : ""} por dia para ${o} e o de hoje acabou. Volte amanhã ou assine um plano para usar mais.`
    : `Você atingiu o limite de ${limit} usos por dia para ${o}. Volte amanhã.`;
}

/**
 * Plano MENSAL: usos por dia (fuso de Brasília). Semestral mantém as regras anteriores; anual e vitalício são ilimitados.
 * Ajuste os números aqui.
 */
export const MENSAL_LIMITS = {
  /** Mentor por voz: segundos por dia (5 min). */
  voiceSeconds: 300,
  /** Correções de redação por dia. */
  redacoes: 1,
  /** Post-its ("Marcar trecho") criados por dia. */
  postits: 2,
  /** Explicações do trecho ("Explicar") por dia. */
  explicacoes: 3,
} as const;
export type MensalKind = "redacao" | "postit" | "explicacao";
export const MENSAL_MAX: Record<MensalKind, number> = { redacao: MENSAL_LIMITS.redacoes, postit: MENSAL_LIMITS.postits, explicacao: MENSAL_LIMITS.explicacoes };

export function mensalLimitMessage(kind: MensalKind): string {
  const n = MENSAL_MAX[kind];
  const nome = kind === "redacao" ? (n === 1 ? "correção de redação" : "correções de redação") : kind === "postit" ? (n === 1 ? "trecho marcado" : "trechos marcados") : (n === 1 ? "explicação" : "explicações");
  return `O plano mensal inclui ${n} ${nome} por dia e o de hoje acabou. Volta amanhã, a partir da meia-noite (horário de Brasília). Nos planos anual e vitalício não há limite.`;
}
