import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { listarPlanos } from "@/server/services/planos-aluno";
import { EscolherPlano } from "@/components/missao/escolher-plano";
import { continuarPlanoAction } from "../painel/actions";

export const metadata = { title: "Escolher plano de estudo" };
export const dynamic = "force-dynamic";

/** Quem montou mais de um plano escolhe aqui qual continua estudando. */
export default async function EscolherPlanoPage() {
  const user = await requireUser("/escolher-plano");
  const planos = await listarPlanos(user.id).catch(() => []);
  if (planos.length < 2) redirect("/meu-plano-de-estudo");
  return <EscolherPlano planos={planos} continuar={continuarPlanoAction} />;
}
