/** Textos dos cartões de concurso, sempre a partir do cadastro da equipe (nada inventado). */
import type { ConcursoCard } from "./materias";

export type ChipConcurso = { texto: string; tipo: "destaque" | "verde" | "amarelo" | "relogio" };

/** AAAA-MM-DD → DD/MM/AAAA (devolve o texto original se não tiver esse formato). */
export function formatarData(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
}

const ROTULO_SITUACAO: Record<string, string> = {
  previsto: "Edital em breve",
  autorizado: "Concurso autorizado",
  edital_publicado: "Edital publicado",
  inscricoes_abertas: "Inscrições abertas",
  inscricoes_encerradas: "Inscrições encerradas",
  prova_realizada: "Prova realizada",
  encerrado: "Encerrado",
};

/** Selo no alto do cartão: destaque (marcado pela equipe) ou a situação do concurso. */
export function chipDoConcurso(c: Pick<ConcursoCard, "destaque" | "situacao">): ChipConcurso {
  if (c.destaque) return { texto: "Destaque", tipo: "destaque" };
  switch (c.situacao) {
    case "inscricoes_abertas": return { texto: "Inscrições abertas", tipo: "verde" };
    case "edital_publicado": return { texto: "Edital publicado", tipo: "verde" };
    case "autorizado": return { texto: "Autorizado", tipo: "amarelo" };
    case "inscricoes_encerradas": return { texto: "Inscrições encerradas", tipo: "relogio" };
    case "prova_realizada": return { texto: "Prova realizada", tipo: "relogio" };
    case "encerrado": return { texto: "Encerrado", tipo: "relogio" };
    default: return { texto: "Em breve", tipo: "relogio" };
  }
}

/** Linha de data/situação do cartão: prazo de inscrição, data da prova (só se confirmada) ou a situação. */
export function quandoDoConcurso(c: Pick<ConcursoCard, "situacao" | "provaEm" | "inscricaoAte">): string {
  const ate = formatarData(c.inscricaoAte);
  if (c.situacao === "inscricoes_abertas" && ate) return `Inscrições até ${ate}`;
  const prova = formatarData(c.provaEm);
  if (prova && c.situacao !== "prova_realizada" && c.situacao !== "encerrado") return `Prova ${prova}`;
  return ROTULO_SITUACAO[c.situacao] ?? "Edital em breve";
}

export const formatarVagas = (n: number): string => `${n.toLocaleString("pt-BR")} ${n === 1 ? "vaga" : "vagas"}`;

/** Edital aberto = inscrições abertas (e o prazo, se houver, ainda não passou). */
export function editalAberto(c: Pick<ConcursoCard, "situacao" | "inscricaoAte">, hoje: Date = new Date()): boolean {
  if (c.situacao !== "inscricoes_abertas") return false;
  const d = diasParaInscricao(c, hoje);
  return d == null || d >= 0;
}

/** Dias que faltam para o fim das inscrições (0 = último dia); null sem prazo. */
export function diasParaInscricao(c: Pick<ConcursoCard, "inscricaoAte">, hoje: Date = new Date()): number | null {
  const m = c.inscricaoAte ? /^(\d{4})-(\d{2})-(\d{2})/.exec(c.inscricaoAte) : null;
  if (!m) return null;
  const fim = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const h = new Date(hoje.getTime() - 3 * 3600_000); // dia de Brasília
  return Math.round((fim - Date.UTC(h.getUTCFullYear(), h.getUTCMonth(), h.getUTCDate())) / 86_400_000);
}

/** Texto curto de urgência da faixa: "Último dia", "Faltam 5 dias" (só quando faltam até 30). */
export function urgenciaDaInscricao(c: Pick<ConcursoCard, "inscricaoAte">, hoje: Date = new Date()): string | null {
  const d = diasParaInscricao(c, hoje);
  if (d == null || d < 0 || d > 30) return null;
  return d === 0 ? "Último dia" : d === 1 ? "Falta 1 dia" : `Faltam ${d} dias`;
}
