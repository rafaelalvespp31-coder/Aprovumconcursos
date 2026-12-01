/** Curso por concurso: cada concurso aberto no catálogo tem o seu curso à venda (tabela course_offers). Puro. */
export const CURSO_OFFER = "curso" as const;

export interface CursoOferta {
  contestId: string;
  nome: string;
  cargo: string | null;
  priceCents: number;
  installments: number;
  /** Parcela mostrada no card (12x no cartão); o valor real de cada parcela é o que o Mercado Pago calcula. */
  installmentCents: number;
}

