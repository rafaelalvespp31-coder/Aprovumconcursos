"use server";

import { podeAcessarConcurso, MSG_TRAVADO } from "@/server/services/curso-acesso";
import { setMentorGoalAction } from "@/app/(app)/mentor/actions";
import { getSessionUser, requireUser } from "@/server/auth";
import { gerarPlano, temDisponibilidade } from "@/server/services/inteligencia";
import { getMentorGoal } from "@/server/services/mentor-goal";
import { excluirPlano, listarPlanos, registrarPlano } from "@/server/services/planos-aluno";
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
  const anterior = await idDoUsuario().then((u) => (u ? getMentorGoal(u).then((g) => g?.editalId, () => undefined) : undefined)).catch(() => undefined);
  const r = await setMentorGoalAction(typeof nome === "string" ? nome : "", typeof editalId === "string" && editalId ? editalId : undefined);
  if (!r.ok) return { ok: false, error: r.error };
  let segundo = false;
  if (typeof editalId === "string" && editalId) {
    const uid = await idDoUsuario();
    if (uid) {
      await trocarCronograma(uid, editalId);
      // Montou o 2º (ou mais) plano: o aluno escolhe qual continua estudando.
      segundo = await registrarPlano(uid, editalId, anterior).then((x) => x.novo && x.total >= 2).catch(() => false);
    }
  }
  // Antes de qualquer plano: o aluno diz quando pode estudar; só depois o cronograma é gerado (a própria tela gera ao salvar).
  if (typeof editalId === "string" && editalId) {
    const uid = await idDoUsuario();
    if (uid && !(await temDisponibilidade(uid).catch(() => true))) return { ok: true, destino: "/meu-plano-de-estudo/disponibilidade?gerar=1" };
  }
  if (segundo) return { ok: true, destino: "/escolher-plano" };
  // Com plano, ou sem edital do concurso (a página mostra como enviar o edital): vai ao plano; senão, ao Mentor.
  return { ok: true, destino: r.plan || r.goal?.semEdital ? "/meu-plano-de-estudo" : "/mentor" };
}

export type AbrirConcursoResultado = { ok: true; destino: string } | { ok: false; error: string };

/** O aluno clicou num concurso cujo edital a equipe já publicou: recebe a estrutura pronta e vai à análise (Raio-X), se existir, ou ao conteúdo programático. */
export async function abrirConcursoAction(contestId: string): Promise<AbrirConcursoResultado> {
  const user = await requireUser("/painel");
  if (!(await podeAcessarConcurso(user.id, contestId).catch(() => false))) return { ok: false, error: MSG_TRAVADO };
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
  if (!(await podeAcessarConcurso(user.id, contestId).catch(() => false))) return { ok: false, error: MSG_TRAVADO };
  try {
    const { id } = await escolherConcursoPeloRaioX(user.id, contestId);
    return { ok: true, editalId: id };
  } catch (e) {
    return { ok: false, error: e instanceof UserFacingError ? e.message : "Não foi possível montar o plano agora." };
  }
}

async function idDoUsuario(): Promise<string | null> {
  return (await getSessionUser())?.id ?? null;
}

/**
 * O cronograma ativo é de um edital só. Ao escolher OUTRO concurso, o cronograma anterior (ex.: PRF) sai de cena (fica no
 * histórico, sem carregar atividades dele para o novo) e um novo nasce do edital escolhido; sem disponibilidade informada,
 * o aluno gera em "Meu dia".
 */
async function trocarCronograma(userId: string | null, editalId: string): Promise<void> {
  if (!userId) return;
  try {
    const db = createAdminClient();
    const ativo = await db.from("study_schedules").select("id, edital_id").eq("user_id", userId).eq("active", true).maybeSingle();
    const a = ativo.data as { id: string; edital_id: string | null } | null;
    if (!a || a.edital_id === editalId) return;
    await db.from("study_schedules").update({ active: false }).eq("id", a.id).eq("user_id", userId);
    // Plano que o aluno já tinha cronograma: volta com ele (o progresso fica). Senão, gera um novo.
    const antigo = await db.from("study_schedules").select("id").eq("user_id", userId).eq("edital_id", editalId).order("version", { ascending: false }).limit(1).maybeSingle();
    if (antigo.data) { await db.from("study_schedules").update({ active: true }).eq("id", (antigo.data as { id: string }).id).eq("user_id", userId); return; }
    await gerarPlano(userId).catch(() => undefined);
  } catch {
    /* o concurso já foi escolhido; o cronograma pode ser gerado em "Meu dia" */
  }
}

/** Na página "Escolher plano": o aluno diz qual plano continua estudando. Só planos dele. */
export async function continuarPlanoAction(editalId: string): Promise<EscolhaResultado> {
  const user = await requireUser("/escolher-plano");
  const plano = (await listarPlanos(user.id).catch(() => [])).find((p) => p.editalId === editalId);
  if (!plano) return { ok: false, error: "Esse plano não está mais disponível." };
  const r = await setMentorGoalAction(plano.nome, plano.editalId);
  if (!r.ok) return { ok: false, error: r.error };
  await trocarCronograma(user.id, plano.editalId);
  return { ok: true, destino: "/meu-plano-de-estudo/meu-dia" };
}

/** Exclui um plano de estudo do aluno. Se era o atual, passa para outro plano (ou fica sem plano). */
export async function excluirPlanoAction(editalId: string): Promise<{ ok: true; restantes: number } | { ok: false; error: string }> {
  const user = await requireUser("/escolher-plano");
  try {
    const antes = await listarPlanos(user.id);
    const alvo = antes.find((p) => p.editalId === editalId || p.ids.includes(editalId));
    if (!alvo) return { ok: false, error: "Esse plano não está mais disponível." };
    await excluirPlano(user.id, alvo.ids);
    const resto = antes.filter((p) => p !== alvo);
    if (alvo.ativo) {
      const prox = resto[0];
      if (prox) { await setMentorGoalAction(prox.nome, prox.editalId); await trocarCronograma(user.id, prox.editalId); }
      else await setMentorGoalAction("");
    }
    return { ok: true, restantes: resto.length };
  } catch {
    return { ok: false, error: "Não foi possível excluir agora. Tente de novo." };
  }
}
