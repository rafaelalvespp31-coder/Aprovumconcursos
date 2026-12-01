"use server";

import { requireUser } from "@/server/auth";
import { MSG_CURSO, podeMontarPlano } from "@/server/services/curso-acesso";
import { escolherConcursoPublicado } from "@/server/services/edital";
import { abrirConcursoPeloRaioXAction, escolherConcursoAction, type EscolhaResultado } from "../../painel/actions";

/**
 * "Montar meu plano de estudo" direto da análise. Com edital oficial publicado, usa a cópia dele; sem edital (ainda não saiu),
 * usa o Raio-X que a equipe já fez (matérias e principais focos). Em ambos, o plano nasce na hora.
 */
export async function montarPlanoDoConcursoAction(contestId: string, nome: string, origem: "edital" | "focos" = "edital"): Promise<EscolhaResultado> {
  const user = await requireUser("/painel");
  if (!(await podeMontarPlano(user.id, contestId))) return { ok: false, error: MSG_CURSO };
  if (origem === "focos") {
    const r = await abrirConcursoPeloRaioXAction(contestId);
    if (!r.ok) return r;
    return escolherConcursoAction(nome, r.editalId);
  }
  // O edital do aluno vem direto do serviço (o destino de abrirConcursoAction agora pode ser a análise, não o conteúdo programático).
  try {
    const { id } = await escolherConcursoPublicado(user.id, contestId);
    return escolherConcursoAction(nome, id);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Não consegui abrir este concurso agora." };
  }
}
