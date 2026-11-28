"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/server/auth";
import { UserFacingError } from "@/server/services/trails";
import { concluirAtividade, criarCadernoDiagnostico, destinoDaAtividade, decidirSugestao, gerarPlano, iniciarAtividade, perguntarAoAssistente, marcarErro, registrarErro, reprogramarAtividade, salvarDisponibilidade, type ResultadoGeracao } from "@/server/services/inteligencia";
import type { RespostaAssistente } from "@/domain/inteligencia/assistente";
import type { Disponibilidade } from "@/domain/inteligencia/disponibilidade";

export type Resp<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const falha = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof UserFacingError ? e.message : "Não foi possível agora. Tente de novo em instantes." });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const atualizar = () => { revalidatePath("/meu-plano-de-estudo", "layout"); };

export async function salvarDisponibilidadeAction(d: Disponibilidade): Promise<Resp> {
  const user = await requireUser("/meu-plano-de-estudo/disponibilidade");
  try {
    const r = await salvarDisponibilidade(user.id, d);
    if (r.erros.length) return { ok: false, error: r.erros[0]! };
    atualizar();
    return { ok: true };
  } catch (e) { return falha(e); }
}

export async function gerarPlanoAction(): Promise<Resp<{ resultado: ResultadoGeracao }>> {
  const user = await requireUser("/meu-plano-de-estudo/cronograma");
  try {
    const resultado = await gerarPlano(user.id);
    if (!resultado.total) return { ok: false, error: resultado.avisos[0] ?? "Não consegui montar o cronograma." };
    atualizar();
    return { ok: true, resultado };
  } catch (e) { return falha(e); }
}

export async function iniciarAtividadeAction(id: string): Promise<Resp> {
  const user = await requireUser("/meu-plano-de-estudo/meu-dia");
  if (!UUID.test(id)) return { ok: false, error: "Atividade inválida." };
  try { await iniciarAtividade(user.id, id); atualizar(); return { ok: true }; } catch (e) { return falha(e); }
}

/** Iniciar (ou continuar) a atividade e devolver para onde abrir: a aula catalogada do assunto ou o banco de questões. */
export async function abrirAtividadeAction(id: string, continuar = false): Promise<Resp<{ destino: string }>> {
  const user = await requireUser("/meu-plano-de-estudo/meu-dia");
  if (!UUID.test(id)) return { ok: false, error: "Atividade inválida." };
  try {
    if (!continuar) await iniciarAtividade(user.id, id);
    const destino = await destinoDaAtividade(user.id, id);
    atualizar();
    return { ok: true, destino };
  } catch (e) { return falha(e); }
}

export async function concluirAtividadeAction(id: string, r: { minutos: number; acertos: number | null; dificuldade: "nenhuma" | "baixa" | "media" | "alta" }): Promise<Resp> {
  const user = await requireUser("/meu-plano-de-estudo/meu-dia");
  if (!UUID.test(id) || !["nenhuma", "baixa", "media", "alta"].includes(r.dificuldade) || !Number.isFinite(r.minutos)) return { ok: false, error: "Dados inválidos." };
  try { await concluirAtividade(user.id, id, r); atualizar(); return { ok: true }; } catch (e) { return falha(e); }
}

/** Reprograma: marca a atividade e refaz o cronograma preservando o que já foi feito (o aluno vê o resumo do que mudou). */
export async function reprogramarAtividadeAction(id: string): Promise<Resp<{ resultado: ResultadoGeracao }>> {
  const user = await requireUser("/meu-plano-de-estudo/meu-dia");
  if (!UUID.test(id)) return { ok: false, error: "Atividade inválida." };
  try {
    await reprogramarAtividade(user.id, id);
    const resultado = await gerarPlano(user.id);
    atualizar();
    return { ok: true, resultado };
  } catch (e) { return falha(e); }
}

export async function decidirSugestaoAction(chave: string, aceitar: boolean): Promise<Resp> {
  const user = await requireUser("/meu-plano-de-estudo/meu-dia");
  if (typeof chave !== "string" || chave.length > 400) return { ok: false, error: "Sugestão inválida." };
  try { await decidirSugestao(user.id, chave, !!aceitar); atualizar(); return { ok: true }; } catch (e) { return falha(e); }
}

export async function registrarErroAction(e: { subject: string; topic: string; tipo: string; anotacao: string }): Promise<Resp> {
  const user = await requireUser("/meu-plano-de-estudo/erros");
  if (!e || typeof e.subject !== "string" || typeof e.topic !== "string" || typeof e.tipo !== "string" || typeof e.anotacao !== "string") return { ok: false, error: "Dados inválidos." };
  try { await registrarErro(user.id, e); atualizar(); return { ok: true }; } catch (x) { return falha(x); }
}
export async function marcarErroAction(id: string, resolvido: boolean): Promise<Resp> {
  const user = await requireUser("/meu-plano-de-estudo/erros");
  if (!UUID.test(id)) return { ok: false, error: "Erro inválido." };
  try { await marcarErro(user.id, id, !!resolvido); atualizar(); return { ok: true }; } catch (x) { return falha(x); }
}

export async function criarDiagnosticoAction(tipo: "diagnostico" | "simulado" = "diagnostico"): Promise<Resp<{ id: string }>> {
  const user = await requireUser("/meu-plano-de-estudo/desempenho");
  try { const id = await criarCadernoDiagnostico(user.id, tipo === "simulado" ? "simulado" : "diagnostico"); return { ok: true, id }; } catch (e) { return falha(e); }
}

export async function perguntarAssistenteAction(pergunta: string): Promise<Resp<{ resposta: RespostaAssistente }>> {
  const user = await requireUser("/meu-plano-de-estudo");
  if (typeof pergunta !== "string") return { ok: false, error: "Pergunta inválida." };
  try { return { ok: true, resposta: await perguntarAoAssistente(user.id, pergunta) }; } catch (e) { return falha(e); }
}
