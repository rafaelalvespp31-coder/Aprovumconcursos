import "server-only";
import { createAdminClient } from "../supabase";
import { getMyPlan } from "./plans";

/** Ids dos concursos cujo curso o aluno comprou. */
export async function cursosDoAluno(userId: string): Promise<string[]> {
  const { data } = await createAdminClient().from("course_access").select("contest_id").eq("user_id", userId);
  return ((data ?? []) as Array<{ contest_id: string }>).map((r) => r.contest_id);
}

/** Montar o plano de estudo é do curso: assinante, admin ou quem comprou o curso daquele concurso. Gratuito e degustação não montam. */
export async function podeMontarPlano(userId: string, contestId?: string | null): Promise<boolean> {
  const p = await getMyPlan(userId);
  if (p.paid || p.admin) return true;
  return !!contestId && (await cursosDoAluno(userId)).includes(contestId);
}

export const MSG_CURSO = "O plano de estudo faz parte do curso. Adquira o curso para montar o seu.";
