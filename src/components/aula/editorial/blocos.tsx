"use client";

import type { ReactNode } from "react";
import type { Bloco } from "@/domain/content/blocos";
import { PracticeCard } from "@/components/practice-card";
import { Dominio } from "./dominio";
import { Julgar } from "./julgar";
import { Ficha, Precedentes } from "./leitura";
import { Perguntas } from "./perguntas";

/** Um bloco editorial na tela. `texto` desenha o markdown de cada parte; `chave` guarda o que o aluno já fez. */
export function BlocoEditorial({ b, chave, legenda, texto }: { b: Exclude<Bloco, { t: "texto" }>; chave: string; legenda: Record<string, string>; texto: (md: string) => ReactNode }) {
  switch (b.t) {
    case "julgar": return <Julgar itens={b.itens} chave={chave} texto={texto} />;
    case "perguntas": return <Perguntas itens={b.itens} texto={texto} />;
    case "ficha": return <Ficha linhas={b.linhas} legenda={legenda} texto={texto} />;
    case "precedentes": return <Precedentes itens={b.itens} texto={texto} />;
    case "dominio": return <Dominio itens={b.itens} chave={chave} texto={texto} />;
    case "casos": return <PracticeCard nome="Casos da aula" progressKey={`casos:${chave}`} cases={b.itens.map((c) => ({ situation: c.situacao, question: "", answer: c.resposta }))} titulos={b.itens.map((c) => c.titulo || c.rotulo)} />;
  }
}
