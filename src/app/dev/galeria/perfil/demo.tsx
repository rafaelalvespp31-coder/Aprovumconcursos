"use client";

import { Perfil } from "@/components/perfil-cracha/perfil";
import { BotaoSair } from "@/components/perfil-cracha/conta";
import type { DadosPerfil, Salvo } from "@/components/perfil-cracha/tipos";

/** Na galeria o salvar é simulado: nada vai ao servidor. Nome vazio devolve o erro do servidor. */
const salvar = async (_: Salvo, f: FormData): Promise<Salvo> => { await new Promise((r) => setTimeout(r, 500)); return String(f.get("display_name")).trim() ? { ok: true } : { error: "Informe seu nome." }; };
const acoesFoto = { salvar: async (f: FormData) => { await new Promise((r) => setTimeout(r, 400)); return { ok: true as const, url: URL.createObjectURL(f.get("foto") as File) }; }, remover: async () => ({ ok: true as const, url: null }) };
export function Demo({ d }: { d: DadosPerfil }) { return <Perfil d={d} salvar={salvar} acoesFoto={acoesFoto} sair={<form onSubmit={(e) => e.preventDefault()}><BotaoSair /></form>} />; }
