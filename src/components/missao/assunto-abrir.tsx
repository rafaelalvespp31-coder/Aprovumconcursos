"use client";

import { useActionState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { abrirAssuntoAction, type AbrirAssuntoState } from "@/app/(missao)/materias/actions";

/** Linha de tópico do livro: o toque abre a aula na hora (cria ou retoma o estudo e segue direto para ela). */
export function AssuntoAbrir({ materia, titulo, aulas, indice }: { materia: string; titulo: string; aulas: number; indice: number }) {
  const [state, action, pending] = useActionState<AbrirAssuntoState, FormData>(abrirAssuntoAction, {});
  return (
    <form action={action} className="me-ass" data-pending={pending ? 1 : undefined} style={{ ["--n" as string]: indice }}>
      <input type="hidden" name="materia" value={materia} />
      <input type="hidden" name="assunto" value={titulo} />
      <button type="submit" disabled={pending} aria-label={`Abrir aula: ${titulo}`}>
        <span className="me-ass-n" aria-hidden>{String(indice + 1).padStart(2, "0")}</span>
        <span className="me-ass-t">
          <b>{titulo}</b>
          <small>{pending ? "Abrindo a aula…" : `${aulas} ${aulas === 1 ? "aula" : "aulas"}`}</small>
        </span>
        <span className="me-ass-go" aria-hidden>{pending ? <LoaderCircle className="me-gira" size={18} /> : <ArrowRight size={18} />}</span>
      </button>
      {state.error && <p className="me-ass-erro" role="alert">{state.error}</p>}
    </form>
  );
}
