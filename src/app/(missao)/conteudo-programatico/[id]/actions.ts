"use server";

import { requireUser } from "@/server/auth";
import { MSG_CURSO, podeMontarPlano } from "@/server/services/curso-acesso";
import { refazerLeitura } from "@/server/services/edital";
import { abrirAulaDoCatalogoDetalhado } from "@/server/services/mentor-navegacao";
import { escolherConcursoAction, type EscolhaResultado } from "../../painel/actions";

/** Monta o plano a partir do conteúdo programático que o aluno acabou de conferir. */
export async function montarPlanoAction(nome: string, editalId: string): Promise<EscolhaResultado> {
  const user = await requireUser(`/conteudo-programatico/${editalId}`);
  if (!(await podeMontarPlano(user.id))) return { ok: false, error: MSG_CURSO };
  return escolherConcursoAction(nome, editalId);
}

/** Refaz a leitura do mesmo edital (sem reenviar o PDF) com o especialista; o navegador acompanha pelo /avancar. */
export async function refazerLeituraAction(editalId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await requireUser(`/conteudo-programatico/${editalId}`);
  try {
    await refazerLeitura(user.id, editalId);
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Não consegui refazer a leitura agora." };
  }
}

/** Aula clicável do conteúdo programático: abre a aula do aluno (cria o estudo a partir do catálogo, sem duplicar). */
export async function abrirAulaDoConteudoAction(editalId: string, catalogId: string, titulo: string): Promise<{ ok: true; destino: string } | { ok: false; error: string }> {
  const user = await requireUser(`/conteudo-programatico/${editalId}`);
  if (typeof catalogId !== "string" || !/^[0-9a-f-]{36}$/i.test(catalogId)) return { ok: false, error: "Aula inválida." };
  const r = await abrirAulaDoCatalogoDetalhado(user.id, catalogId, String(titulo ?? "").slice(0, 200)).catch(() => ({ destino: null, erro: null }));
  return r.destino ? { ok: true, destino: r.destino } : { ok: false, error: r.erro ?? "Não consegui abrir essa aula agora. Tente de novo." };
}
