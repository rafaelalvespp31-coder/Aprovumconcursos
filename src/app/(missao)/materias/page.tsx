import { requireUser } from "@/server/auth";
import { carregarMissao } from "@/server/services/missao";
import { MateriasPagina } from "@/components/missao/materias-pagina";

export const metadata = { title: "Matérias" };
export const dynamic = "force-dynamic";

export default async function MateriasRota({ searchParams }: { searchParams: Promise<{ busca?: string | string[] }> }) {
  const user = await requireUser("/materias");
  const dados = await carregarMissao(user.id).catch(() => ({ materias: [] }));
  const { busca } = await searchParams;
  return <MateriasPagina busca={typeof busca === "string" ? busca.slice(0, 60) : ""} materias={dados.materias} />;
}
