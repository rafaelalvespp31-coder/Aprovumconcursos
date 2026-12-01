import "server-only";
import { getMyPlan } from "./plans";

/** Montar o plano de estudo é do curso: só assinante (ou admin). Conta gratuita e degustação não montam. */
export async function podeMontarPlano(userId: string): Promise<boolean> {
  const p = await getMyPlan(userId);
  return p.paid || p.admin;
}

export const MSG_CURSO = "O plano de estudo faz parte do curso. Adquira o curso para montar o seu.";
