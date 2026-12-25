import { CardEdital } from "@/components/aprovum-ai/card-edital";
import type { PreparationTree } from "@/server/services/edital-view";

/** Dados de EXEMPLO (só na galeria de desenvolvimento) para revisar o card do edital sem backend. */
const tree = {
  prep: { id: "demo", title: "Prefeitura Municipal de Paulínia", contestName: "Prefeitura Municipal de Paulínia", roleName: "Guarda Civil Municipal", board: "VUNESP", year: 2026, orgLogo: null, createdAt: "2026-05-18T12:00:00Z", stats: {} },
  disciplines: [],
  totals: { topics: 48, done: 12, pct: 25, lessonsAvailable: 12, lessonsDone: 3, pending: 5, questionsAnswered: 10 },
} as unknown as PreparationTree;

const vazio = { roleName: null, board: null, year: null };

async function save() { "use server"; }
async function start(): Promise<{ error?: string }> { "use server"; return {}; }

/** Variações: ?orgao=Polícia Civil de Minas Gerais · ?pct=0..100 · ?iniciado=1 · ?semaulas=1 · ?vazio=1 · ?editar=1 */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const q = await searchParams;
  const pct = q.pct ? Number(q.pct) : tree.totals.pct;
  const demo = {
    ...tree,
    prep: { ...tree.prep, ...(q.orgao ? { title: q.orgao, contestName: q.orgao } : {}), ...(q.vazio ? vazio : {}), stats: q.iniciado ? { studyFolderId: "x" } : {} },
    totals: { ...tree.totals, pct, done: Math.round((pct * tree.totals.topics) / 100), lessonsAvailable: q.semaulas ? 0 : tree.totals.lessonsAvailable },
  } as PreparationTree;
  return (
    <div className="mx-auto max-w-[1032px]">
      <CardEdital tree={demo} save={save} start={start} editing={q.editar === "1"} />
    </div>
  );
}
