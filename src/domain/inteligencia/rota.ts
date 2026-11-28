/**
 * Rota da Aprovação (pura): em que fase da preparação o aluno está, com critérios explícitos para avançar.
 * Só usa dados reais; sem data de prova, a fase vem apenas do progresso. Não promete resultado.
 */
export type FaseId = "base" | "consolidacao" | "reta_final";
export interface EntradaRota { diasParaProva: number | null; cobertura: number | null; dominio: number | null; questoes: number; criticas: number; simuladoQuestoes: number }
export interface Criterio { texto: string; ok: boolean | null }
export interface Fase { id: FaseId; nome: string; objetivo: string; estado: "concluida" | "atual" | "proxima"; criterios: Criterio[] }
export interface Rota { atual: FaseId; fases: Fase[]; proximoPasso: string; diasParaProva: number | null }

export const META_COBERTURA = 70, META_DOMINIO = 70, MIN_QUESTOES_ROTA = 100, RETA_FINAL_DIAS = 30;

export function montarRota(e: EntradaRota): Rota {
  const baseOk = e.cobertura !== null && e.cobertura >= META_COBERTURA;
  const consolOk = e.dominio !== null && e.questoes >= MIN_QUESTOES_ROTA && e.dominio >= META_DOMINIO && e.criticas === 0;
  const reta = e.diasParaProva !== null && e.diasParaProva <= RETA_FINAL_DIAS;
  const atual: FaseId = reta ? "reta_final" : baseOk ? "consolidacao" : "base";
  const ordem: FaseId[] = ["base", "consolidacao", "reta_final"];
  const estado = (id: FaseId): Fase["estado"] => (id === atual ? "atual" : ordem.indexOf(id) < ordem.indexOf(atual) ? "concluida" : "proxima");
  const c = (texto: string, ok: boolean | null): Criterio => ({ texto, ok });
  const fases: Fase[] = [
    { id: "base", nome: "Base", objetivo: "Cobrir o edital: teoria dos assuntos, com questões de fixação.", estado: estado("base"),
      criterios: [c(`Teoria concluída em ${META_COBERTURA}% ou mais dos assuntos`, e.cobertura === null ? null : baseOk)] },
    { id: "consolidacao", nome: "Consolidação", objetivo: "Elevar o domínio com questões e revisões espaçadas; zerar disciplinas críticas.", estado: estado("consolidacao"),
      criterios: [c(`${MIN_QUESTOES_ROTA}+ questões registradas`, e.questoes >= MIN_QUESTOES_ROTA), c(`${META_DOMINIO}% ou mais de acertos`, e.dominio === null ? null : e.dominio >= META_DOMINIO), c("Nenhuma disciplina crítica", e.questoes < 10 ? null : e.criticas === 0)] },
    { id: "reta_final", nome: "Reta final", objetivo: "Simulados, revisão geral e correção dos pontos fracos até a prova.", estado: estado("reta_final"),
      criterios: [c(`Faltam ${RETA_FINAL_DIAS} dias ou menos para a prova`, e.diasParaProva === null ? null : reta), c("Simulados feitos (20+ questões)", e.simuladoQuestoes >= 20)] },
  ];
  const proximoPasso =
    atual === "base" ? (e.cobertura === null ? "Gere o cronograma e conclua as primeiras aulas." : `Conclua a teoria dos assuntos restantes (cobertura atual: ${e.cobertura}%).`)
    : atual === "consolidacao" ? (consolOk ? "Mantenha as revisões e comece a fazer simulados." : e.criticas > 0 ? "Priorize as disciplinas críticas: mais questões e revisões." : "Acumule mais questões e mantenha o ritmo para elevar o domínio.")
    : e.simuladoQuestoes < 20 ? "Faça simulados cronometrados e corrija os erros no caderno." : "Revise os erros recorrentes e mantenha as revisões em dia.";
  return { atual, fases, proximoPasso, diasParaProva: e.diasParaProva };
}
