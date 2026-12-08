import { requireUser } from "@/server/auth";
import { carregarMissao } from "@/server/services/missao";
import { MateriasPagina } from "@/components/missao/materias-pagina";

export const metadata = { title: "Matérias" };
export const dynamic = "force-dynamic";

export default async function MateriasRota() {
  const user = await requireUser("/materias");
  const dados = await carregarMissao(user.id).catch(() => ({ materias: [] }));
  return <MateriasPagina materias={dados.materias} />;
}
