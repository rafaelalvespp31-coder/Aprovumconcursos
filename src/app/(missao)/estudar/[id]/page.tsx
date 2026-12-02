import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { carregarConteudoCompleto } from "@/server/services/edital-view";
import { podeAcessarConcurso, podeMontarPlano } from "@/server/services/curso-acesso";
import { EstudarConcurso } from "@/components/missao/estudar-concurso";
import { abrirAulaDoConteudoAction, montarPlanoAction } from "../../conteudo-programatico/[id]/actions";

export const metadata = { title: "Estudar" };
export const dynamic = "force-dynamic";

/** "Estudar agora": página nova e limpa do concurso escolhido — matérias, conteúdo programático simplificado e aulas clicáveis. */
export default async function EstudarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/estudar/${id}`);
  const c = await carregarConteudoCompleto(user.id, id).catch(() => null);
  if (!c) notFound();
  if (c.analiseConcursoId && !(await podeAcessarConcurso(user.id, c.analiseConcursoId).catch(() => false))) redirect(`/painel?curso=${encodeURIComponent(c.analiseConcursoId)}`);
  if (!c.disciplinas.length) redirect(`/conteudo-programatico/${id}`);
  const travado = !(await podeMontarPlano(user.id, c.analiseConcursoId).catch(() => false));
  return (
    <EstudarConcurso
      id={c.id}
      titulo={c.titulo}
      cargo={c.cargo}
      banca={c.banca}
      contestId={c.analiseConcursoId ?? null}
      disciplinas={c.disciplinas.map((d) => ({ id: d.id, nome: d.nome, topicos: d.topicos.map((t) => ({ codigo: t.codigo, titulo: t.titulo, aulas: t.aulas.map((a) => ({ titulo: a.titulo, catalogId: a.catalogId })) })) }))}
      travado={travado}
      abrirAula={abrirAulaDoConteudoAction}
      montar={montarPlanoAction}
    />
  );
}
