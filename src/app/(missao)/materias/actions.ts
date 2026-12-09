"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { createAdminClient } from "@/server/supabase";
import { getTrailPlan } from "@/server/queries";
import { activateTrail, createTrail, UserFacingError } from "@/server/services/trails";
import { idsDoAssunto } from "@/server/services/missao";
import { logEvent } from "@/server/observability";

export interface AbrirAssuntoState { error?: string }

/** Estados em que a aula já está liberada, na ordem de preferência (igual à página do estudo). */
const ABERTAS = ["em_andamento", "disponivel", "aula_concluida", "em_revisao"];

/** Libera o estudo (se for novo) e devolve a aula certa para abrir, sem passar pela página do estudo. */
async function aulaParaAbrir(trailId: string, userId: string): Promise<string | null> {
  await activateTrail(trailId, userId).catch((e) => { if (!(e instanceof UserFacingError)) throw e; });
  const aulas = (await getTrailPlan(trailId)).flatMap((m) => m.lessons);
  const alvo = ABERTAS.map((s) => aulas.find((l) => l.state === s)).find(Boolean) ?? aulas.find((l) => l.state && l.state !== "nao_iniciada") ?? aulas[0];
  return alvo?.id ?? null;
}

/**
 * Tocar num tópico do livro abre a aula na hora: reaproveita o estudo que o aluno já tem deste tópico
 * ou cria um com as aulas do catálogo, e vai direto para a aula (sem páginas intermediárias).
 */
export async function abrirAssuntoAction(_: AbrirAssuntoState, form: FormData): Promise<AbrirAssuntoState> {
  const [user, ids] = await Promise.all([
    requireUser("/materias"),
    idsDoAssunto(String(form.get("materia") ?? "").trim(), String(form.get("assunto") ?? "").trim()).catch(() => []),
  ]);
  const titulo = String(form.get("assunto") ?? "").trim();
  if (!titulo) return { error: "Tópico inválido." };
  if (!ids.length) return { error: "As aulas deste tópico ainda não estão disponíveis." };

  const db = createAdminClient();
  // Já estudando este tópico? Volta para o mesmo estudo (sem duplicar).
  const ja = await db.from("lessons").select("trail_id").eq("user_id", user.id).in("catalog_topic_id", ids).order("created_at", { ascending: false }).limit(20);
  const trilhas = [...new Set(((ja.data ?? []) as Array<{ trail_id: string }>).map((l) => l.trail_id))];
  if (trilhas.length) {
    const ativas = await db.from("study_trails").select("id").eq("user_id", user.id).is("archived_at", null).in("id", trilhas);
    const existente = (ativas.data ?? [])[0]?.id as string | undefined;
    if (existente) {
      const aula = await aulaParaAbrir(existente, user.id).catch(() => null);
      redirect(aula ? `/aula/${aula}` : `/trilhas/${existente}`);
    }
  }

  let trailId: string;
  try {
    const r = await createTrail(user.id, { board: "outra", otherBoardName: "Várias bancas", contentType: "tema_livre", content: titulo, title: titulo }, ids.length > 1 ? { useCatalog: true, catalogTopicIds: ids } : { useCatalog: true, catalogTopicId: ids[0] });
    trailId = r.trailId;
  } catch (err) {
    if (err instanceof UserFacingError) return { error: err.message };
    await logEvent("materias.abrir_error", { userId: user.id, error: (err as Error).message });
    return { error: "Não foi possível abrir a aula agora. Tente novamente em instantes." };
  }
  const aula = await aulaParaAbrir(trailId, user.id).catch(() => null);
  redirect(aula ? `/aula/${aula}` : `/trilhas/${trailId}?catalogo=1`);
}
