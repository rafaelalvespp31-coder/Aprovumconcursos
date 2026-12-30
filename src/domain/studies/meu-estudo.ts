import { lessonPct } from "@/domain/mentor/engine";

/** Meu Estudo: matéria (pasta) → assunto (estudo) → aula. Regras puras; tudo o que a tela mostra sai de linhas reais do banco. */
export interface AulaDoAssunto { id: string; n: number; titulo: string; minutos: number; /** leitura + três níveis, 0 a 100 */ pct: number; feita: boolean; /** ainda não liberada: depende da aula anterior */ trancada: boolean }
export interface LinhaAula { id: string; trail_id: string; title: string; sort_order: number; estimated_minutes: number | null }
export interface LinhaProgresso { lesson_id: string; state: string; levels_passed: number | null; reading_completed_at: string | null; passed_at: string | null }

export function aulasPorAssunto(aulas: readonly LinhaAula[], progresso: readonly LinhaProgresso[]): Record<string, AulaDoAssunto[]> {
  const p = new Map(progresso.map((x) => [x.lesson_id, x])), r: Record<string, AulaDoAssunto[]> = {};
  for (const a of [...aulas].sort((x, y) => x.sort_order - y.sort_order)) {
    const x = p.get(a.id), niveis = x?.levels_passed ?? 0, lista = (r[a.trail_id] ??= []);
    lista.push({ id: a.id, n: lista.length + 1, titulo: a.title, minutos: a.estimated_minutes ?? 0, pct: lessonPct(!!x?.reading_completed_at, niveis), feita: niveis >= 3, trancada: !x || x.state === "nao_iniciada" });
  }
  return r;
}

export interface PainelEstudo { /** aulas concluídas sobre o total dos estudos ativos, em % com uma casa; null = ainda não há aulas */ geral: number | null; /** quanto do total foi concluído neste mês, em pontos */ mes: number; questoesHoje: number; /** acertos sobre respostas, em %; null = nenhuma resposta */ precisao: number | null; dias: number; /** questões por dia, das mais antigas para hoje */ serie: number[] }
const decimo = (x: number) => Math.round(x * 10) / 10;
export function painelDoEstudo(e: { ativos: ReadonlySet<string>; aulas: readonly LinhaAula[]; progresso: readonly LinhaProgresso[]; inicioDoMes: string; atividade: ReadonlyArray<{ correct: number; wrong: number }>; respondidas: number; certas: number; dias: number }): PainelEstudo {
  const ids = new Set(e.aulas.filter((a) => e.ativos.has(a.trail_id)).map((a) => a.id)), prontas = e.progresso.filter((p) => ids.has(p.lesson_id) && (p.levels_passed ?? 0) >= 3), doMes = prontas.filter((p) => p.passed_at && Date.parse(p.passed_at) >= Date.parse(e.inicioDoMes));
  const serie = e.atividade.map((d) => d.correct + d.wrong);
  return { geral: ids.size ? decimo((prontas.length / ids.size) * 100) : null, mes: ids.size ? decimo((doMes.length / ids.size) * 100) : 0, questoesHoje: serie.at(-1) ?? 0, precisao: e.respondidas > 0 ? Math.round((e.certas / e.respondidas) * 100) : null, dias: e.dias, serie };
}

/** Uma linha da missão do dia. `plano`: atividade do cronograma (marcada no próprio cronograma); `rotina`: montada com o que o aluno tem pendente. */
export interface ItemMissao { id: string; titulo: string; medida: string; feito: boolean; href: string | null; origem: "plano" | "rotina"; /** andamento parcial, quando dá para medir */ parte?: { feitas: number; total: number } }
export interface AtividadeDoDia { id: string; kind: "teoria" | "questoes" | "revisao" | "simulado" | "erros"; subject: string; topic: string; questions: number; startMin: number; endMin: number; status: string }

const min = (m: number) => `${m} min`, quest = (n: number) => `${n} ${n === 1 ? "questão" : "questões"}`;
export function missaoDoPlano(lista: readonly AtividadeDoDia[]): ItemMissao[] {
  return lista.filter((a) => a.status !== "reprogramado").map((a) => {
    const dur = min(Math.max(0, a.endMin - a.startMin)), tema = a.topic || a.subject;
    const [titulo, medida] = a.kind === "questoes" ? [`Resolver ${a.questions ? quest(a.questions) : "questões"}: ${a.subject}`, dur] : a.kind === "revisao" ? [`Revisar ${tema}`, dur] : a.kind === "erros" ? [`Revisar erros anteriores: ${a.subject}`, dur] : a.kind === "simulado" ? ["Fazer mini simulado", a.questions ? quest(a.questions) : dur] : [`Estudar ${tema}`, dur];
    return { id: a.id, titulo, medida, feito: a.status === "concluido", href: null, origem: "plano" as const };
  });
}
/** Sem cronograma, a missão sai do que está de fato pendente. O que dá para medir se conclui sozinho; o resto o aluno marca. */
export function missaoDaRotina(e: { revisoes: number; aula: { id: string; titulo: string; minutos: number; feita: boolean } | null; questoesHoje: number; metaQuestoes: number; erros: number; marcados: readonly string[] }): ItemMissao[] {
  const m = new Set(e.marcados), r: ItemMissao[] = [];
  if (e.revisoes > 0 || m.has("revisoes")) r.push({ id: "revisoes", titulo: e.revisoes > 0 ? `Fazer ${e.revisoes} ${e.revisoes === 1 ? "revisão programada" : "revisões programadas"}` : "Fazer as revisões programadas", medida: min(Math.max(10, Math.min(60, e.revisoes * 10))), feito: m.has("revisoes"), href: "/revisoes", origem: "rotina" });
  if (e.aula) r.push({ id: "aula", titulo: `Estudar ${e.aula.titulo}`, medida: e.aula.minutos > 0 ? min(e.aula.minutos) : "1 aula", feito: e.aula.feita || m.has("aula"), href: `/aula/${e.aula.id}`, origem: "rotina" });
  const meta = Math.max(1, e.metaQuestoes); r.push({ id: "questoes", titulo: `Resolver ${quest(meta)}`, medida: `${Math.min(e.questoesHoje, meta)} de ${meta}`, feito: e.questoesHoje >= meta || m.has("questoes"), href: "/questoes", origem: "rotina", parte: { feitas: Math.min(e.questoesHoje, meta), total: meta } });
  if (e.erros > 0 || m.has("erros")) r.push({ id: "erros", titulo: "Revisar erros anteriores", medida: e.erros > 0 ? `${e.erros} ${e.erros === 1 ? "erro" : "erros"}` : "Em dia", feito: m.has("erros"), href: "/meu-plano-de-estudo/erros", origem: "rotina" });
  return r;
}
export const ITENS_ROTINA = ["revisoes", "aula", "questoes", "erros"] as const;
