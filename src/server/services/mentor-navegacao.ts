import "server-only";
import { createAdminClient } from "../supabase";
import { logEvent } from "../observability";
import { loadPublishedIndex } from "./catalog";
import { activateTrail, createTrail, enforceRateLimit, UserFacingError } from "./trails";
import { acharAula, normalizar, type Candidato } from "@/domain/mentor/navegacao";

export type ResultadoAulaPorVoz =
  | { ok: true; destino: string; titulo: string; iniciada: boolean }
  | { ok: false; motivo: "nao_encontrada" | "varios" | "limite"; opcoes?: string[]; mensagem?: string };

const contentTypeOf = (title: string) =>
  /\b(arts?\.?|artigos?|§|inciso|lei\s+n?º?|c[óo]digo|constitui[çc][ãa]o|\bCF\b|\bCP\b|\bCPP\b)/i.test(title) ? "artigo_lei" : "tema_livre";

/**
 * Mentor por voz: acha a aula pelo que o aluno falou. Primeiro entre as aulas que ele já tem (abre direto); se só existir
 * no catálogo, cria o estudo a partir dele (o mesmo caminho do "Novo estudo") e abre a primeira aula.
 */
export async function resolverAulaPorVoz(userId: string, consulta: string): Promise<ResultadoAulaPorVoz> {
  const q = String(consulta ?? "").slice(0, 160);
  if (q.trim().length < 2) return { ok: false, motivo: "nao_encontrada" };
  await enforceRateLimit(userId, "mentor_navegar", 40);
  const db = createAdminClient();
  const [minhas, catalogo] = await Promise.all([
    db.from("lessons").select("id, title, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(1000),
    loadPublishedIndex().catch(() => []),
  ]);
  const candidatos: Candidato[] = [
    ...((minhas.data ?? []) as Array<{ id: string; title: string }>).map((l) => ({ id: l.id, titulo: l.title, origem: "aluno" as const })),
    ...catalogo.map((t) => ({ id: t.id, titulo: t.title, origem: "catalogo" as const })),
  ];
  const r = acharAula(q, candidatos);
  if (r.tipo === "nenhum") return { ok: false, motivo: "nao_encontrada" };
  if (r.tipo === "varios") return { ok: false, motivo: "varios", opcoes: r.opcoes.map((o) => o.titulo) };
  const e = r.escolhido;
  if (e.origem === "aluno") return { ok: true, destino: `/aula/${e.id}`, titulo: e.titulo, iniciada: false };
  try {
    const { trailId } = await createTrail(userId, { board: "outra", otherBoardName: "Várias bancas", contentType: contentTypeOf(e.titulo), content: e.titulo, title: e.titulo }, { useCatalog: true, catalogTopicId: e.id });
    const primeira = await db.from("lessons").select("id").eq("trail_id", trailId).eq("user_id", userId).order("sort_order").limit(1).maybeSingle();
    const id = (primeira.data as { id?: string } | null)?.id;
    return { ok: true, destino: id ? `/aula/${id}` : `/trilhas/${trailId}?catalogo=1`, titulo: e.titulo, iniciada: true };
  } catch (err) {
    if (err instanceof UserFacingError) return { ok: false, motivo: "limite", mensagem: err.message };
    await logEvent("mentor.navegar.erro", { userId, error: (err as Error).message.slice(0, 200) });
    return { ok: false, motivo: "limite", mensagem: "Não consegui iniciar essa aula agora." };
  }
}

/**
 * Abre a aula de um assunto do catálogo para o aluno (plano de estudo → Iniciar): se ele já tem essa aula entre os estudos
 * dele, abre a que já existe; senão cria o estudo a partir do catálogo (sem duplicar) e abre a primeira aula.
 */
export async function abrirAulaDoCatalogo(userId: string, catalogTopicId: string, titulo: string): Promise<string | null> {
  return (await abrirAulaDoCatalogoDetalhado(userId, catalogTopicId, titulo)).destino;
}

/** Igual a `abrirAulaDoCatalogo`, mas devolve também o motivo (mensagem ao aluno) quando não consegue abrir. */
export async function abrirAulaDoCatalogoDetalhado(userId: string, catalogTopicId: string, titulo: string): Promise<{ destino: string | null; erro: string | null }> {
  const db = createAdminClient();
  /** O aluno escolheu esta aula direto no edital: se estiver travada na sequência de um estudo, libera para ele. */
  const liberar = async (lessonId: string) => {
    const l = await db.from("lessons").select("trail_id").eq("id", lessonId).eq("user_id", userId).maybeSingle();
    const trailId = (l.data as { trail_id?: string } | null)?.trail_id;
    // Estudo montado pelo catálogo fica "em conferência" (sem progresso) até ser ativado: ativa para a aula abrir.
    if (trailId) await activateTrail(trailId, userId).catch(() => undefined);
    await db.from("learning_progress").update({ state: "disponivel" }).eq("user_id", userId).eq("lesson_id", lessonId).eq("state", "nao_iniciada");
    return { destino: `/aula/${lessonId}`, erro: null };
  };
  // 1º: a aula do catálogo que ele já tem (pelo vínculo com o assunto, não pelo nome — o título pode estar escrito diferente).
  const pelo = await db.from("lessons").select("id").eq("user_id", userId).eq("catalog_topic_id", catalogTopicId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  const idPelo = (pelo.data as { id?: string } | null)?.id;
  if (idPelo) return liberar(idPelo);
  const minhas = await db.from("lessons").select("id, title").eq("user_id", userId).order("created_at", { ascending: false }).limit(1000);
  const ja = acharAula(titulo, ((minhas.data ?? []) as Array<{ id: string; title: string }>).map((l) => ({ id: l.id, titulo: l.title, origem: "aluno" as const })));
  if (ja.tipo !== "nenhum" && ja.tipo !== "varios" && ja.escolhido.origem === "aluno" && normalizar(ja.escolhido.titulo) === normalizar(titulo)) return liberar(ja.escolhido.id);
  try {
    await enforceRateLimit(userId, "mentor_navegar", 40);
    const { trailId } = await createTrail(userId, { board: "outra", otherBoardName: "Várias bancas", contentType: contentTypeOf(titulo), content: titulo, title: titulo }, { useCatalog: true, catalogTopicId });
    const primeira = await db.from("lessons").select("id").eq("trail_id", trailId).eq("user_id", userId).order("sort_order").limit(1).maybeSingle();
    const id = (primeira.data as { id?: string } | null)?.id;
    return id ? await liberar(id) : { destino: `/trilhas/${trailId}?catalogo=1`, erro: null };
  } catch (err) {
    await logEvent("plano.abrir_aula.erro", { userId, error: (err as Error).message.slice(0, 200) });
    return { destino: null, erro: err instanceof UserFacingError ? err.message : null };
  }
}
