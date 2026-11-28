/**
 * Diagnóstico de domínio e índice de prioridade (puros). Nada aqui inventa dado: sem evidência suficiente o assunto é
 * NÃO DIAGNOSTICADO e a prioridade usa só os fatores que existem (os pesos são renormalizados).
 */
export type Nivel = "critico" | "basico" | "intermediario" | "avancado" | "consolidado" | "nao_diagnosticado";

/** Mínimo de questões válidas para classificar: abaixo disso o resultado é estimativa provisória, não domínio. */
export const MIN_EVIDENCIA = 10;
/** Para chegar a AVANÇADO/CONSOLIDADO exige-se amostra maior (poucas questões nunca provam domínio). */
export const MIN_EVIDENCIA_DOMINIO = 25;

export function classificar(valid: number, correct: number): { nivel: Nivel; pct: number | null } {
  if (!Number.isFinite(valid) || valid < MIN_EVIDENCIA) return { nivel: "nao_diagnosticado", pct: valid > 0 ? Math.round((correct / valid) * 100) : null };
  const pct = Math.round((Math.min(correct, valid) / valid) * 100);
  let nivel: Nivel = pct < 40 ? "critico" : pct < 60 ? "basico" : pct < 75 ? "intermediario" : pct < 90 ? "avancado" : "consolidado";
  if ((nivel === "avancado" || nivel === "consolidado") && valid < MIN_EVIDENCIA_DOMINIO) nivel = "intermediario";
  return { nivel, pct };
}

export const ROTULO_NIVEL: Record<Nivel, string> = {
  critico: "Crítico", basico: "Básico", intermediario: "Intermediário", avancado: "Avançado", consolidado: "Consolidado", nao_diagnosticado: "Não diagnosticado",
};

export interface Pesos { peso: number; deficit: number; incidencia: number; esquecimento: number; urgencia: number }
/** Fórmula inicial (configurável): 25/25/20/15/15. */
export const PESOS_PADRAO: Pesos = { peso: 25, deficit: 25, incidencia: 20, esquecimento: 15, urgencia: 15 };

/** Cada fator vai de 0 a 100; undefined = o dado não existe (o fator sai da conta e os demais são renormalizados). */
export interface Fatores { peso?: number; deficit?: number; incidencia?: number; esquecimento?: number; urgencia?: number }

export function prioridade(f: Fatores, pesos: Pesos = PESOS_PADRAO): number {
  let soma = 0;
  let total = 0;
  for (const k of ["peso", "deficit", "incidencia", "esquecimento", "urgencia"] as const) {
    const v = f[k];
    if (v === undefined || !Number.isFinite(v)) continue;
    soma += Math.max(0, Math.min(100, v)) * pesos[k];
    total += pesos[k];
  }
  return total > 0 ? Math.round((soma / total) * 10) / 10 : 0;
}

/** Déficit de domínio (0–100). Sem diagnóstico: valor provisório alto (assunto ainda não conhecido merece contato), marcado pelo chamador. */
export function deficit(valid: number, correct: number): { valor: number; provisorio: boolean } {
  const c = classificar(valid, correct);
  if (c.nivel === "nao_diagnosticado") return { valor: 60, provisorio: true };
  return { valor: 100 - (c.pct ?? 0), provisorio: false };
}

/** Urgência temporal (0–100) pela proximidade da prova; sem data, undefined. */
export function urgencia(diasParaProva: number | null): number | undefined {
  if (diasParaProva === null || diasParaProva < 0) return undefined;
  if (diasParaProva <= 30) return 100;
  if (diasParaProva >= 365) return 10;
  return Math.round(100 - ((diasParaProva - 30) / 335) * 90);
}
