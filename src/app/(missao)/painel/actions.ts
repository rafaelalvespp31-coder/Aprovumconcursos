"use server";

import { setMentorGoalAction } from "@/app/(app)/mentor/actions";
import { requireUser } from "@/server/auth";
import { analiseDoBanco } from "@/domain/edital/analise";
import { createAdminClient } from "@/server/supabase";
import { escolherConcursoPeloRaioX, escolherConcursoPublicado } from "@/server/services/edital";
import { UserFacingError } from "@/server/services/trails";

export type EscolhaResultado = { ok: true; destino: string } | { ok: false; error: string };

/**
 * Salva o edital anexado como objetivo (profiles.preferences.mentor_goal, via Mentor): o plano nasce do conteúdo programático dele
 * e o aluno vai ao "Meu plano de estudo"; sem plano, o Mentor continua a conversa a partir do objetivo salvo.
 */
export async function escolherConcursoAction(nome: string, editalId?: string): Promise<EscolhaResultado> {
  const r = await setMentorGoalAction(typeof nome === "string" ? nome : "", typeof editalId === "string" && editalId ? editalId : undefined);
  if (!r.ok) return { ok: false, error: r.error };
  // Com plano, ou sem edital do concurso (a página mostra como enviar o edital): vai ao plano; senão, ao Mentor.
  return { ok: true, destino: r.plan || r.goal?.semEdital ? "/meu-plano-de-estudo" : "/mentor" };
}

export type AbrirConcursoResultado = { ok: true; destino: string } | { ok: false; error: string };

/** O aluno clicou num concurso cujo edital a equipe já publicou: recebe a estrutura pronta e vai à análise (Raio-X), se existir, ou ao conteúdo programático. */
export async function abrirConcursoAction(contestId: string): Promise<AbrirConcursoResultado> {
  const user = await requireUser("/painel");
  try {
    const { id } = await escolherConcursoPublicado(user.id, contestId);
    const conteudo = `/conteudo-programatico/${id}`;
    // Raio-X pronto: o aluno cai direto na análise do concurso (peso das matérias e estratégia); o conteúdo programático fica a um toque, pelo "voltar".
    const { data } = await createAdminClient().from("contest_catalog").select("analise").eq("id", contestId).maybeSingle();
    if (analiseDoBanco((data as { analise?: unknown } | null)?.analise ?? null)) return { ok: true, destino: `/analise-concurso/${contestId}?voltar=${encodeURIComponent(conteudo)}` };
    return { ok: true, destino: conteudo };
  } catch (e) {
    return { ok: false, error: e instanceof UserFacingError ? e.message : "Não foi possível abrir este concurso agora." };
  }
}

/** Concurso sem edital oficial: cria a cópia do aluno a partir do Raio-X (a análise já feita) e devolve o id da preparação. */
export async function abrirConcursoPeloRaioXAction(contestId: string): Promise<{ ok: true; editalId: string } | { ok: false; error: string }> {
  const user = await requireUser("/painel");
  try {
    const { id } = await escolherConcursoPeloRaioX(user.id, contestId);
    return { ok: true, editalId: id };
  } catch (e) {
    return { ok: false, error: e instanceof UserFacingError ? e.message : "Não foi possível montar o plano agora." };
  }
}
