/** Nível de efeitos visuais. "auto" decide pelo aparelho; o aluno pode fixar um nível. Puro. */
export const NIVEIS = ["performance", "equilibrado", "cinematico"] as const;
export type Nivel = (typeof NIVEIS)[number];
export type EscolhaNivel = "auto" | Nivel;
export const CHAVE_NIVEL = "aprovum-nivel", EVENTO_NIVEL = "aprovum:nivel";
export const lerEscolha = (v: string | null | undefined): EscolhaNivel => ((NIVEIS as readonly string[]).includes(v ?? "") ? (v as Nivel) : "auto");
/** `leve`: aparelho que não acompanhou ou economia de dados; `nucleos` e `memoria`: o que o navegador informa (memória só no Chrome). */
export function nivelDoAparelho({ escolha, leve, menosMovimento, nucleos, memoria }: { escolha: EscolhaNivel; leve: boolean; menosMovimento: boolean; nucleos: number; memoria?: number | undefined }): Nivel {
  if (menosMovimento) return "performance"; // o pedido do sistema vale mais que a escolha no app
  if (escolha !== "auto") return escolha; if (leve) return "performance";
  return nucleos >= 6 && (memoria === undefined || memoria >= 6) ? "cinematico" : "equilibrado";
}
