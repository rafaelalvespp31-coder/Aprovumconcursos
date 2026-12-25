import { RedacaoHomeElite } from "@/components/redacao/home-elite";
import { Temas } from "@/components/redacao/temas";
import { Professor } from "@/components/redacao/professor";
import { Editor } from "@/components/redacao/editor";
import { Exercicio } from "@/components/redacao/exercicio";
import { Acompanhar } from "@/components/redacao/acompanhar";
import RedacaoLayout from "@/app/(app)/redacao/layout";
import type { CompetenciaView, HistoryItem } from "@/server/services/redacao";

/** EXEMPLO de interface (galeria de desenvolvimento): notas fictícias só para revisar o layout. Não é resultado real. */
const dia = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
const item = (id: string, themeTitle: string, modality: string, score: number | null, dias: number, status = "concluida"): HistoryItem => ({ id, title: themeTitle, themeTitle, modality, status, score, max: score === null ? null : 1000, createdAt: dia(dias), parentId: null, wordCount: 320 });
const hist: HistoryItem[] = [
  item("a", "Inteligência Artificial e o mercado de trabalho", "enem", 920, 0),
  item("b", "Desigualdade Social no Brasil contemporâneo", "concurso", 780, 1),
  item("c", "Meio Ambiente e desenvolvimento sustentável", "enem", 700, 3),
  item("d", "Educação no Brasil: desafios do século XXI", "vestibular", 860, 5),
  item("e", "Mobilidade urbana", "enem", 640, 9),
  item("f", "Saúde mental dos jovens", "enem", 600, 14),
];
const competencias: CompetenciaView[] = [180, 160, 160, 160, 120].map((score, i) => ({ key: `c${i + 1}`, label: `Competência ${["I", "II", "III", "IV", "V"][i]} — exemplo`, score, max: 200, level: 4, justification: "" }));

const editor = { id: null, themeId: null, themeTitle: null, themeText: null, title: "", body: "A violência urbana é um problema que afeta a sociedade brasileira.\n\nPortanto, é necessário agir.", modality: "concurso", board: null, contest: null, criteriaText: null, lineLimit: null, parentId: null };
const ex = { id: "x", category: "concordancia", explanation: "Explicação de exemplo.", status: "novo", score: null, max: null, answers: null, feedback: null, createdAt: dia(0), questions: [{ id: "q1", tipo: "multipla_escolha", enunciado: "Qual frase está correta?", alternativas: ["Os jovens são atingidos.", "Os jovem são atingido."] }, { id: "q2", tipo: "reescrita", enunciado: "Reescreva: falta oportunidades." }] } as never;

/** ?vazio=1 · ?rascunho=1 · ?tela=escrever|temas|professor|exercicio|corrigindo */
export default async function Page({ searchParams }: { searchParams: Promise<{ vazio?: string; rascunho?: string; tela?: string }> }) {
  const { vazio, rascunho, tela } = await searchParams;
  const h = vazio ? [] : rascunho ? [item("r", "Segurança pública e tecnologia", "concurso", null, 0, "rascunho"), ...hist] : hist;
  return (
    <RedacaoLayout>
      {tela === "escrever" ? <Editor inicial={editor} temaDaProposta={false} cobrar /> : tela === "temas" ? <Temas categorias={[{ slug: "a", name: "Segurança" }]} temas={[]} iaAtiva /> : tela === "professor" ? <Professor avaliacaoId={null} titulo={null} /> : tela === "exercicio" ? <Exercicio ex={ex} /> : tela === "corrigindo" ? <Acompanhar etapa={null} /> : <RedacaoHomeElite hist={h} competencias={vazio ? [] : competencias} iaAtiva />}
    </RedacaoLayout>
  );
}
