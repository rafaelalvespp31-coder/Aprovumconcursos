import { deficit } from "./dominio";

/**
 * Simulado estratégico (puro): reparte N questões entre as disciplinas pelo peso no edital e pelo déficit do aluno
 * (mais questões onde pesa mais e onde está mais fraco), limitado ao que a plataforma tem publicado.
 */
export interface DiscSimulado { nome: string; peso: number; valid: number; correct: number; disponiveis: number }
export interface ItemSimulado { nome: string; questoes: number; motivo: string }

export function compor(discs: readonly DiscSimulado[], total: number): ItemSimulado[] {
  const elegiveis = discs.filter((d) => d.disponiveis > 0);
  if (!elegiveis.length || total < 1) return [];
  const w = elegiveis.map((d) => Math.max(1, d.peso) * (0.5 + deficit(d.valid, d.correct).valor / 100));
  const soma = w.reduce((a, b) => a + b, 0);
  const meta = Math.min(total, elegiveis.reduce((a, d) => a + d.disponiveis, 0));
  const exato = w.map((x) => (x / soma) * meta);
  const n = exato.map((x, i) => Math.min(elegiveis[i]!.disponiveis, Math.floor(x)));
  // maiores restos primeiro, respeitando o que existe no banco
  let resta = meta - n.reduce((a, b) => a + b, 0);
  const ordem = exato.map((x, i) => ({ i, r: x - Math.floor(x) })).sort((a, b) => b.r - a.r);
  for (let pass = 0; resta > 0 && pass < 50; pass++) for (const { i } of ordem) { if (resta > 0 && n[i]! < elegiveis[i]!.disponiveis) { n[i]!++; resta--; } }
  return elegiveis.map((d, i) => {
    const dv = deficit(d.valid, d.correct);
    return { nome: d.nome, questoes: n[i]!, motivo: dv.provisorio ? "ainda sem diagnóstico" : dv.valor >= 50 ? "ponto fraco" : "manutenção" };
  }).filter((x) => x.questoes > 0).sort((a, b) => b.questoes - a.questoes);
}
