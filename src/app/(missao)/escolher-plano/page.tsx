import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { listarPlanos } from "@/server/services/planos-aluno";
import { EscolherPlano } from "@/components/missao/escolher-plano";
import { continuarPlanoAction, excluirPlanoAction } from "../painel/actions";

export const metadata = { title: "Escolher plano de estudo" };
export const dynamic = "force-dynamic";

/** Planos de estudo ativos do aluno: escolhe aqui qual concurso continua estudando. */
export default async function EscolherPlanoPage() {
  const user = await requireUser("/escolher-plano");
  const planos = await listarPlanos(user.id).catch(() => []);
  if (!planos.length) redirect("/painel");
  return <EscolherPlano planos={planos} continuar={continuarPlanoAction} excluir={excluirPlanoAction} />;
}
