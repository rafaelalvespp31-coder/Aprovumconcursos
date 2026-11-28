/**
 * Índice de prontidão: critérios transparentes e só com dados reais. NÃO é probabilidade de aprovação.
 * Componente sem dado sai da conta (pesos renormalizados); com pouca evidência o índice nem é exibido.
 */
export interface EntradaProntidao {
  topicosTotal: number;
  topicosComTeoria: number;
  questoes: number;
  acertos: number;
  minutosPlanejados: number;
  minutosFeitos: number;
  diasPlanejados: number;
  diasComEstudo: number;
  revisaoQuestoes: number;
  revisaoAcertos: number;
  simuladoQuestoes: number;
  simuladoAcertos: number;
}
export interface Componente { id: string; nome: string; valor: number | null; peso: number; detalhe: string }
export interface Prontidao { indice: number | null; confianca: "insuficiente" | "baixa" | "razoavel"; componentes: Componente[]; melhorar: string[] }

const MIN_QUESTOES_INDICE = 30;
const pct = (a: number, b: number) => (b > 0 ? Math.round((Math.min(a, b) / b) * 100) : null);

export function calcularProntidao(i: EntradaProntidao): Prontidao {
  const cobertura = pct(i.topicosComTeoria, i.topicosTotal);
  const dominio = i.questoes >= 10 ? pct(i.acertos, i.questoes) : null;
  const retencao = i.revisaoQuestoes >= 10 ? pct(i.revisaoAcertos, i.revisaoQuestoes) : null;
  const simulados = i.simuladoQuestoes >= 20 ? pct(i.simuladoAcertos, i.simuladoQuestoes) : null;
  const execucao = i.minutosPlanejados > 0 ? pct(i.minutosFeitos, i.minutosPlanejados) : null;
  const consistencia = pct(i.diasComEstudo, i.diasPlanejados);
  const componentes: Componente[] = [
    { id: "cobertura", nome: "Cobertura do edital", valor: cobertura, peso: 25, detalhe: `${i.topicosComTeoria} de ${i.topicosTotal} assuntos com teoria concluída` },
    { id: "dominio", nome: "Domínio (acertos)", valor: dominio, peso: 25, detalhe: dominio === null ? "menos de 10 questões registradas" : `${i.acertos} de ${i.questoes} questões` },
    { id: "retencao", nome: "Retenção (revisões)", valor: retencao, peso: 10, detalhe: retencao === null ? "menos de 10 questões de revisão" : `${i.revisaoAcertos} de ${i.revisaoQuestoes} nas revisões` },
    { id: "simulados", nome: "Simulados", valor: simulados, peso: 15, detalhe: simulados === null ? "menos de 20 questões de simulado" : `${i.simuladoAcertos} de ${i.simuladoQuestoes}` },
    { id: "consistencia", nome: "Consistência", valor: consistencia, peso: 15, detalhe: `${i.diasComEstudo} de ${i.diasPlanejados} dias planejados com estudo` },
    { id: "execucao", nome: "Execução do plano", valor: execucao, peso: 10, detalhe: `${Math.round(i.minutosFeitos / 6) / 10}h de ${Math.round(i.minutosPlanejados / 6) / 10}h planejadas` },
  ];
  const usados = componentes.filter((c) => c.valor !== null);
  const pesoUsado = usados.reduce((a, c) => a + c.peso, 0);
  const melhorar = componentes.filter((c) => c.valor === null || c.valor < 60).map((c) => (c.valor === null ? `${c.nome}: ainda sem dados suficientes` : `${c.nome}: ${c.valor}% (meta: 60% ou mais)`));
  // Poucas questões ou poucos componentes: não afirma prontidão.
  if (i.questoes < MIN_QUESTOES_INDICE || pesoUsado < 50) return { indice: null, confianca: "insuficiente", componentes, melhorar };
  const indice = Math.round(usados.reduce((a, c) => a + c.valor! * c.peso, 0) / pesoUsado);
  return { indice, confianca: pesoUsado >= 85 && i.questoes >= 100 ? "razoavel" : "baixa", componentes, melhorar };
}
