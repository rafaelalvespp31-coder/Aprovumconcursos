"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { createAdminClient } from "@/server/supabase";
import { createTrail, UserFacingError } from "@/server/services/trails";
import { logEvent } from "@/server/observability";

export interface AbrirAssuntoState { error?: string }

const AVULSAS = "Aulas avulsas";

/**
 * Tocar num tópico do livro abre a aula na hora: reaproveita o estudo que o aluno já tem deste tópico
 * (e a página do estudo segue direto para a aula) ou cria um novo com as aulas do catálogo.
 */
export async function abrirAssuntoAction(_: AbrirAssuntoState, form: FormData): Promise<AbrirAssuntoState> {
  const user = await requireUser("/materias");
  const slug = String(form.get("materia") ?? "").trim();
  const titulo = String(form.get("assunto") ?? "").trim();
  if (!slug || !titulo) return { error: "Tópico inválido." };

  const db = createAdminClient();
  let q = db.from("catalog_topics").select("id, subtopic_code, title").eq("status", "publicado").eq("discipline_mode", slug).order("subtopic_code", { ascending: true, nullsFirst: false }).order("title", { ascending: true }).limit(200);
  q = titulo === AVULSAS ? q.or("topic_group.is.null,topic_group.eq.") : q.eq("topic_group", titulo);
  const { data, error } = await q;
  if (error) { await logEvent("materias.abrir_error", { userId: user.id, error: error.message }); return { error: "Não foi possível abrir a aula agora. Tente novamente." }; }
  const ids = ((data ?? []) as Array<{ id: string }>).map((t) => t.id).slice(0, 20);
  if (!ids.length) return { error: "As aulas deste tópico ainda não estão disponíveis." };

  // Já estudando este tópico? Volta para o mesmo estudo (sem duplicar).
  const ja = await db.from("lessons").select("trail_id, created_at").eq("user_id", user.id).in("catalog_topic_id", ids).order("created_at", { ascending: false }).limit(20);
  const trilhas = [...new Set(((ja.data ?? []) as Array<{ trail_id: string }>).map((l) => l.trail_id))];
  if (trilhas.length) {
    const ativas = await db.from("trails").select("id").eq("user_id", user.id).is("archived_at", null).in("id", trilhas);
    const alvo = (ativas.data ?? [])[0]?.id as string | undefined;
    if (alvo) redirect(`/trilhas/${alvo}`);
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
  redirect(`/trilhas/${trailId}?catalogo=1`);
}
