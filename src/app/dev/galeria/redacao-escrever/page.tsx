"use client";
import { useMemo, useSyncExternalStore } from "react";
import { Editor, type AcoesRedacao } from "@/components/redacao/editor";
import { Acompanhar } from "@/components/redacao/acompanhar";
import "@/components/redacao/ui";

/** EXEMPLO de interface: o editor real com ações de exemplo (o rascunho fica só nesta aba). ?etapa=n mostra o acompanhamento. */
const CH = "galeria-redacao", espera = (ms: number) => new Promise((o) => setTimeout(o, ms));
const nada = () => () => {};
export default function Page() {
  const url = useSyncExternalStore(nada, () => location.search, () => ""), q = new URLSearchParams(url), etapa = q.get("etapa");
  const acoes = useMemo<AcoesRedacao>(() => ({
    rota: "/dev/galeria/redacao-escrever?r=",
    salvar: async (x) => { await espera(200); sessionStorage.setItem(CH, JSON.stringify(x)); return { ok: true, id: "exemplo" }; },
    enviar: async (x) => { sessionStorage.setItem(`${CH}-enviado`, JSON.stringify(x)); await espera(1600); return { ok: true, id: "exemplo" }; },
    extrair: async (f) => { await espera(700); const a = f.get("arquivo") as File; return a.name.endsWith(".pdf") ? { ok: true, texto: "Texto lido do arquivo de exemplo.", truncado: false } : { ok: false, error: "Por enquanto só aceitamos PDF com texto selecionável." }; },
  }), []);
  const pronto = useSyncExternalStore(nada, () => true, () => false); if (!pronto) return null;
  const g = JSON.parse(sessionStorage.getItem(CH) ?? "null") as { title: string; body: string; themeTitle: string | null; modality: string; lineLimit: number | null } | null;
  return <div className="rd">{etapa ? <Acompanhar etapa={["Identificando a modalidade e os critérios", "Interpretando o tema e analisando estrutura, coesão e argumentação", "Revisando gramática, ortografia e pontuação linha por linha"][Number(etapa) - 1] ?? null} texto={"A violência urbana é um problema que afeta a sociedade brasileira. Os jovens são os mais atingidos, pois faltam oportunidades de estudo e de trabalho nas periferias.\nPortanto, é necessário que o governo tome medidas, haja vista a gravidade do tema."} />
    : <Editor acoes={acoes} cobrar={q.has("gratis")} inicial={{ id: null, themeId: null, themeTitle: q.has("tema") ? "Desafios da segurança pública no Brasil contemporâneo" : (g?.themeTitle ?? null), themeText: "Texto de exemplo da proposta.", title: g?.title ?? "", body: g?.body ?? "", modality: g?.modality ?? "concurso", board: null, contest: null, criteriaText: null, lineLimit: g?.lineLimit ?? null, parentId: null }} temaDaProposta={q.has("tema")} />}</div>;
}
