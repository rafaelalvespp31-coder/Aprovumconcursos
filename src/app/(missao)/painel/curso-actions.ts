"use server";

import { requireUser } from "@/server/auth";
import { createAdminClient } from "@/server/supabase";
import { ofertaDoCurso } from "@/server/services/payments";
import { cursosDoAluno } from "@/server/services/curso-acesso";
import { UserFacingError } from "@/server/services/trails";
import type { CursoOferta } from "@/domain/plans/curso";

export type CursoParaCompra = { ok: true; oferta: CursoOferta; email: string | null; jaTem: boolean } | { ok: false; error: string };

/** Dados do curso para o card de compra: preço e nome vêm do banco. Sem contestId, é o curso da PM SP. */
export async function cursoParaCompraAction(contestId: string | null): Promise<CursoParaCompra> {
  const user = await requireUser("/painel");
  try {
    let id = contestId;
    if (!id) {
      const { data } = await createAdminClient().from("course_offers").select("contest_id, contest_catalog(name, institution, analise_em)").eq("active", true);
      const linhas = ((data ?? []) as unknown as Array<{ contest_id: string; contest_catalog: { name: string; institution: string | null; analise_em: string | null } | null }>).filter((l) => /\bpm ?sp\b|policia militar (do estado )?de sao paulo/.test(`${l.contest_catalog?.name} ${l.contest_catalog?.institution}`.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()));
      id = (linhas.find((l) => l.contest_catalog?.analise_em) ?? linhas[0])?.contest_id ?? null;
    }
    if (!id) return { ok: false, error: "Este curso ainda não está à venda." };
    const oferta = await ofertaDoCurso(id);
    return { ok: true, oferta, email: user.email ?? null, jaTem: (await cursosDoAluno(user.id)).includes(id) };
  } catch (e) {
    return { ok: false, error: e instanceof UserFacingError ? e.message : "Não foi possível abrir o curso agora." };
  }
}
