import { QuizView } from "@/app/(app)/quiz/quiz-view";
import { buildAll, type LawNode } from "@/domain/quiz/cloze";
import { levelFor, patente, tierFor, toNextLevel } from "@/domain/quiz/levels";

/** Prévia do Modo Jogo com dispositivos de exemplo (sem servidor: verificar não funciona aqui). */
const N = (key: string, kind: string, marker: string | null, sourceText: string, parentKey: string | null = null): LawNode => ({ key, kind, marker, sourceText, parentKey, path: marker ?? key });
const nodes: LawNode[] = [
  N("N0028", "artigo", "Art. 10", "Art. 10. O inquérito deverá terminar no prazo de 10 dias, se o indiciado tiver sido preso em flagrante, ou estiver preso preventivamente, ou no prazo de 30 dias, quando estiver solto, mediante fiança ou sem ela."),
  N("N0045", "artigo", "Art. 17", "Art. 17. A autoridade policial não poderá mandar arquivar autos de inquérito."),
  N("N0014", "artigo", "Art. 6º", "Art. 6º Logo que tiver conhecimento da prática da infração penal, a autoridade policial deverá:"),
  N("N0018", "inciso", "IV", "IV - ouvir o ofendido;", "N0014"),
];
/** ?longo=1: dispositivo bem grande, para conferir que a frase cabe na tela sem rolar. */
const LONG = N(
  "N0999",
  "artigo",
  "Art. 5º",
  "Art. 5º Nos crimes de ação pública o inquérito policial será iniciado de ofício, mediante requisição da autoridade judiciária ou do Ministério Público, ou a requerimento do ofendido, e a autoridade policial deverá dirigir-se ao local, apreender os objetos que tiverem relação com o fato, colher todas as provas que servirem para o esclarecimento do fato, ouvir o ofendido e o indiciado.",
);
const toItems = (ns: LawNode[], tier?: 1 | 2 | 3 | 4, bank = 5) => buildAll(ns, "galeria", { blanks: 2, bank, context: true, tier }).map(({ answers, ...rest }) => ({ ...rest, blanks: answers.length }));
const items = toItems(nodes, 2);
const respostas = Object.fromEntries(buildAll(nodes, "galeria", { blanks: 2, bank: 5, context: true, tier: 2 }).map((i) => [i.nodeKey, i.answers]));
const longItems = toItems([LONG], undefined, 4);
const topics = [
  { id: "00000000-0000-4000-8000-000000000001", title: "Inquérito Policial (CPP, arts. 4º a 23)", discipline: "Direito Processual Penal", lawCode: "CPP", total: 42, mastered: 13 },
  { id: "00000000-0000-4000-8000-000000000002", title: "Homicídio (CP, art. 121)", discipline: "Direito Penal", lawCode: "CP", total: 20, mastered: 0 },
];

/** ?temas=1: mais temas, para ver a lista cheia. */
const MAIS = [["Crimes contra o patrimônio (CP, arts. 155 a 183)", "Direito Penal", "CP", 58, 21], ["Direitos e deveres individuais (CF, art. 5º)", "Direito Constitucional", "CF", 80, 80], ["Segurança pública (CF, art. 144)", "Direito Constitucional", "CF", 16, 0], ["Lei de Execução Penal: disciplina", "Legislação Especial", "LEP", 34, 5], ["Abuso de autoridade (Lei 13.869/2019)", "Legislação Especial", null, 27, 0]].map(([title, discipline, lawCode, total, mastered], i) => ({ id: `00000000-0000-4000-8000-0000000001${String(i).padStart(2, "0")}`, title: title as string, discipline: discipline as string, lawCode: lawCode as string | null, total: total as number, mastered: mastered as number }));

const lv = (answered: number) => {
  const level = levelFor(answered);
  return { level, patente: patente(level), nextPatente: patente(level + 1), tier: tierFor(level), answered, toNext: toNextLevel(answered) };
};
const ranking = [
  { pos: 1, name: "Marina S.", xp: 940, answered: 58 },
  { pos: 2, name: "Carlos R.", xp: 715, answered: 44 },
  { pos: 3, name: "Lucas M.", xp: 300, answered: 20, isMe: true },
  { pos: 4, name: "Júlia P.", xp: 210, answered: 17 },
  { pos: 5, name: "Aluno APROVUM", xp: 90, answered: 9 },
].map((r) => ({ isMe: false, hits: Math.round(r.answered * 0.8), total: 5, ...r, patente: patente(levelFor(r.answered)) }));

/** Exemplo de prévia: ?nivel=1 abre o popup de passagem de nível; ?ranking=1 o ranking. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const level = lv(sp.nivel ? 20 : 13);
  return (
    <QuizView
      previewRespostas={respostas}
      home={{ topics: sp.temas ? [...topics, ...MAIS] : topics, level, xp: 130, todayHits: 7, streak: { current: 3, best: 5, studiedToday: true, last7: [false, true, false, false, true, true, true], message: "Faltam 4 dias para 7 seguidos" } }}
      initialRound={{ topic: topics[0]!, items: sp.longo ? longItems : items, level, movedFrom: null, lives: { max: 5, left: 5, lockedUntil: null } }}
      previewLevelUp={sp.nivel ? { from: lv(19), to: level } : undefined}
      previewRanking={ranking}
      lives={3}
      dailyGoal={20}
    />
  );
}
