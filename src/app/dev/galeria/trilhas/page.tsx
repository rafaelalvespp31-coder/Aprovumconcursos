import { MeuEstudo, type EstudoTrail } from "@/components/meu-estudo/meu-estudo";
import { aulasPorAssunto, missaoDoPlano, missaoDaRotina } from "@/domain/studies/meu-estudo";

/**
 * Prévia da página Meu Estudo com dados de EXEMPLO (galeria). Em produção os dados vêm do Supabase.
 * `?vazio=1` sem pastas; `?poucas=1` duas pastas; `?muitas=1` nove pastas; `?rotina=1` missão sem cronograma.
 */
const F = (n: number) => `00000000-0000-4000-8300-${String(n).padStart(12, "0")}`, T = (n: number) => `00000000-0000-4000-8100-${String(n).padStart(12, "0")}`, L = (t: number, n: number) => `00000000-0000-4000-8${String(200 + t)}-${String(n).padStart(12, "0")}`;
const ago = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString();
const PASTAS: [string, string, [string, number, number][]][] = [
  ["CTB", "azul", [["Teoria geral do CTB", 4, 4], ["Sistema Nacional de Trânsito", 5, 5], ["Normas gerais de circulação", 6, 8], ["Infrações", 5, 5], ["Penalidades", 3, 4], ["Medidas administrativas", 2, 3], ["Crimes de trânsito", 0, 3]]],
  ["Processo Penal", "verde", [["Inquérito policial", 5, 6], ["Prisões e liberdade provisória", 5, 8]]],
  ["Informática", "cinza", [["Hardware e software", 3, 3], ["Segurança da informação", 0, 2]]],
  ["Constitucional", "preto", [["Direitos e garantias fundamentais", 6, 7], ["Segurança pública", 3, 4]]],
  ["Penal", "vermelho", [["Teoria do crime", 6, 8], ["Crimes contra a pessoa", 2, 4]]],
  ["Direito Administrativo", "cinza", [["Atos administrativos", 1, 6]]], ["Raciocínio Lógico", "azul", [["Proposições", 2, 5]]], ["Língua Portuguesa", "amarelo", [["Crase", 0, 3]]], ["Direitos Humanos", "verde", []],
];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { vazio, poucas, muitas, rotina, pasta, assunto } = await searchParams, ps = vazio ? [] : PASTAS.slice(0, poucas ? 2 : muitas ? 9 : 5), folders = ps.map(([name, color], i) => ({ id: F(i + 1), name, color })); let t = 0;
  const trails: EstudoTrail[] = [], aulas: Parameters<typeof aulasPorAssunto>[0][number][] = [], prog: Parameters<typeof aulasPorAssunto>[1][number][] = [];
  ps.forEach(([, , as], i) => as.forEach(([title, done, total]) => {
    t++; const banca = t % 2 ? ["cebraspe", "Cebraspe"] : ["fgv", "FGV"]; trails.push({ id: T(t), title, subtitle: banca[1]!, status: { label: "Em estudo", tone: "verde" }, folderId: F(i + 1), progress: { done, total }, banca: banca[0]!, bancaLabel: banca[1]!, updatedAt: ago(i + 1), lastStudiedAt: done ? ago(i + 1) : null });
    for (let n = 1; n <= total; n++) { aulas.push({ id: L(t, n), trail_id: T(t), title: `${["Conceitos e fundamentos", "Regras gerais", "Exceções e prazos", "Jurisprudência aplicada", "Casos práticos", "Questões comentadas", "Pontos de atenção", "Revisão do assunto"][(n - 1) % 8]}`, sort_order: n, estimated_minutes: 12 + ((n * 7) % 14) }); if (n <= done + 1) prog.push({ lesson_id: L(t, n), state: n <= done ? "dominada" : "em_andamento", levels_passed: n <= done ? 3 : 1, reading_completed_at: ago(2), passed_at: n <= done ? ago(3) : null }); }
  }));
  const atv = (id: number, kind: "teoria" | "questoes" | "revisao" | "erros" | "simulado", subject: string, topic: string, min: number, questions = 0, status = "pendente") => ({ id: `00000000-0000-4000-8500-${String(id).padStart(12, "0")}`, kind, subject, topic, questions, startMin: 480, endMin: 480 + min, status });
  const itens = rotina || vazio ? missaoDaRotina({ revisoes: vazio ? 0 : 3, aula: vazio ? null : { id: L(3, 7), titulo: "Pontos de atenção", minutos: 19, feita: false }, questoesHoje: vazio ? 0 : 8, metaQuestoes: 20, erros: vazio ? 0 : 4, marcados: [] }) : missaoDoPlano([atv(1, "revisao", "Direito Penal", "Direito Penal", 25, 0, "concluido"), atv(2, "questoes", "Processo Penal", "", 30, 30, "concluido"), atv(3, "teoria", "Constitucional", "Constitucional", 40, 0, "concluido"), atv(4, "erros", "Penal", "", 15), atv(5, "simulado", "", "", 40, 20)]);
  return <MeuEstudo base="/dev/galeria" folders={folders} trails={trails} dados={{ aulas: aulasPorAssunto(aulas, prog), painel: vazio ? { geral: null, mes: 0, questoesHoje: 0, precisao: null, dias: 0, serie: [] } : { geral: 78.4, mes: 8.2, questoesHoje: 124, precisao: 86, dias: 12, serie: [20, 34, 28, 40, 36, 52, 48, 60, 44, 70, 66, 88, 96, 124] }, missao: { origem: rotina || vazio ? "rotina" : "plano", itens } }} continueHref={vazio ? null : `/dev/galeria/aula`} atual={vazio ? null : T(3)} archivedCount={vazio ? 0 : 2} pastaInicial={pasta ?? null} assuntoInicial={assunto ?? null} />;
}
