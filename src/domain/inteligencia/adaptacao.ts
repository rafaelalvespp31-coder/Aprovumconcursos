import { classificar, MIN_EVIDENCIA } from "./dominio";
import { somaDias } from "./agendador";

/**
 * Replanejamento adaptativo (puro): lê o que o aluno realmente fez e PROPÕE ajustes explicados (o que muda, por quê, benefício).
 * Nada é alterado em silêncio: quem aplica ou rejeita é o aluno.
 */
export interface LogAtividade {
  day: string; kind: string; subject: string; topic: string;
  status: "pendente" | "em_andamento" | "concluido" | "reprogramado";
  plannedMin: number; actualMin: number | null; questions: number; correct: number | null;
  difficulty: "nenhuma" | "baixa" | "media" | "alta" | null;
}
export const chaveTopico = (disciplina: string, topico: string) => `${disciplina}|${topico}`;

/** Evidência por assunto a partir das atividades concluídas (questões feitas e acertos registrados pelo aluno). */
export function evidenciaPorTopico(logs: readonly LogAtividade[]): Map<string, { valid: number; correct: number; dificeis: number; feitas: number }> {
  const m = new Map<string, { valid: number; correct: number; dificeis: number; feitas: number }>();
  for (const l of logs) {
    if (l.status !== "concluido") continue;
    const k = chaveTopico(l.subject, l.topic);
    const e = m.get(k) ?? { valid: 0, correct: 0, dificeis: 0, feitas: 0 };
    e.feitas++;
    if (l.difficulty === "alta") e.dificeis++;
    if (l.questions > 0 && l.correct !== null) { e.valid += l.questions; e.correct += Math.min(l.correct, l.questions); }
    m.set(k, e);
  }
  return m;
}

export type Cenario = "dificuldade" | "alto_desempenho" | "atraso";
export interface Ajustes { reforcar: string[]; aliviar: string[]; redistribuir: boolean }
export interface Sugestao { chave: string; cenario: Cenario; titulo: string; oQueMudou: string[]; porQue: string; beneficio: string; ajustes: Ajustes }

const JANELA = 14;

export function analisarExecucao(logs: readonly LogAtividade[], hoje: string, recorrentes: ReadonlyArray<{ subject: string; topic: string }> = []): Sugestao[] {
  const desde = somaDias(hoje, -JANELA);
  const recentes = logs.filter((l) => l.day >= desde && l.day <= hoje);
  const ev = evidenciaPorTopico(recentes);
  const nome = (k: string) => k.split("|")[1] ?? k;
  const out: Sugestao[] = [];

  // A) dificuldade: "muita dificuldade" registrada ou aproveitamento baixo com amostra mínima.
  const dificeis = [...new Set([...[...ev].filter(([, e]) => e.dificeis > 0 || (e.valid >= 10 && e.correct / e.valid < 0.6)).map(([k]) => k), ...recorrentes.map((r) => chaveTopico(r.subject, r.topic))])].sort();
  if (dificeis.length) {
    out.push({
      chave: `dificuldade|${dificeis.join("+")}`, cenario: "dificuldade",
      titulo: dificeis.length === 1 ? `Reforçar ${nome(dificeis[0]!)}` : `Reforçar ${dificeis.length} assuntos com dificuldade`,
      oQueMudou: [`Esses assuntos sobem de prioridade e passam a ter mais questões: ${dificeis.slice(0, 4).map(nome).join(", ")}${dificeis.length > 4 ? "…" : ""}.`, "As revisões deles são antecipadas (D1, D3, D7, D15, D30)."],
      porQue: "Você registrou muita dificuldade, ficou abaixo de 60% de acertos ou acumulou 3+ erros ainda não superados no caderno de erros nesses assuntos.",
      beneficio: "Mais contato e recuperação ativa cedo, antes do esquecimento, aumentam a chance de consolidar o assunto.",
      ajustes: { reforcar: dificeis, aliviar: [], redistribuir: false },
    });
  }
  // B) alto desempenho consistente: reduz o básico e amplia os intervalos de revisão.
  const fortes = [...ev].filter(([, e]) => e.feitas >= 2 && e.dificeis === 0 && e.valid >= 20 && e.correct / e.valid >= 0.85).map(([k]) => k).sort();
  if (fortes.length) {
    out.push({
      chave: `alto_desempenho|${fortes.join("+")}`, cenario: "alto_desempenho",
      titulo: fortes.length === 1 ? `${nome(fortes[0]!)}: manutenção` : `${fortes.length} assuntos dominados: manutenção`,
      oQueMudou: [`Sem novas aulas básicas nesses assuntos; só questões de manutenção: ${fortes.slice(0, 4).map(nome).join(", ")}${fortes.length > 4 ? "…" : ""}.`, "Os intervalos de revisão aumentam (D3, D14, D30)."],
      porQue: "Você manteve 85% ou mais de acertos, com pelo menos 20 questões e sem dificuldade registrada.",
      beneficio: "O tempo liberado vai para os assuntos mais fracos, sem perder o que você já domina.",
      ajustes: { reforcar: [], aliviar: fortes, redistribuir: false },
    });
  }
  // C) atraso: atividades vencidas na última semana sem execução.
  const sete = somaDias(hoje, -7);
  const atrasadas = logs.filter((l) => l.day >= sete && l.day < hoje && (l.status === "pendente" || l.status === "reprogramado"));
  if (atrasadas.length >= 3) {
    const topicos = [...new Set(atrasadas.map((l) => chaveTopico(l.subject, l.topic)))].sort();
    out.push({
      chave: `atraso|${topicos.join("+")}`, cenario: "atraso",
      titulo: `${atrasadas.length} atividades atrasadas`,
      oQueMudou: ["As atividades atrasadas são redistribuídas pelos seus próximos horários livres, sem sobrecarregar nenhum dia.", "As revisões essenciais são preservadas."],
      porQue: `${atrasadas.length} atividades dos últimos 7 dias não foram feitas.`,
      beneficio: "Você recupera o conteúdo perdido em ritmo sustentável, em vez de acumular tudo num dia só.",
      ajustes: { reforcar: [], aliviar: [], redistribuir: true },
    });
  }
  return out;
}

/** Quantidade mínima de questões para os números do aluno contarem como evidência. */
export { MIN_EVIDENCIA, classificar };
