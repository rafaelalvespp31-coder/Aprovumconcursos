/** Caderno de erros (puro): tipos, resumo e o que cada tipo pede do aluno. */
export const TIPOS_ERRO = ["conteudo", "interpretacao", "atencao", "pegadinha", "chute", "tempo"] as const;
export type TipoErro = (typeof TIPOS_ERRO)[number];
export const ROTULO_ERRO: Record<TipoErro, string> = { conteudo: "Falta de conteúdo", interpretacao: "Interpretação", atencao: "Desatenção", pegadinha: "Pegadinha da banca", chute: "Chute", tempo: "Falta de tempo" };
export const DICA_ERRO: Record<TipoErro, string> = {
  conteudo: "Volte à teoria do assunto e refaça questões.", interpretacao: "Treine sublinhar o comando e as palavras de negação.",
  atencao: "Releia o enunciado antes de marcar; confira a alternativa final.", pegadinha: "Anote o padrão da banca e procure-o nas próximas questões.",
  chute: "Marque só o que sabe justificar; chutes não contam como domínio.", tempo: "Treine em blocos cronometrados.",
};
export interface ErroReg { id: string; day: string; subject: string; topic: string; tipo: TipoErro; anotacao: string; resolvido: boolean }
export const ehTipo = (x: unknown): x is TipoErro => typeof x === "string" && (TIPOS_ERRO as readonly string[]).includes(x);

export interface ResumoErros { abertos: number; resolvidos: number; porTipo: Array<{ tipo: TipoErro; n: number }>; recorrentes: Array<{ subject: string; topic: string; n: number }> }
/** Recorrente = assunto com 3+ erros ainda não superados. */
export function resumirErros(erros: readonly ErroReg[]): ResumoErros {
  const abertos = erros.filter((e) => !e.resolvido);
  const t = new Map<TipoErro, number>();
  const a = new Map<string, { subject: string; topic: string; n: number }>();
  for (const e of abertos) {
    t.set(e.tipo, (t.get(e.tipo) ?? 0) + 1);
    const k = `${e.subject}|${e.topic}`;
    const x = a.get(k) ?? { subject: e.subject, topic: e.topic, n: 0 };
    x.n++; a.set(k, x);
  }
  return {
    abertos: abertos.length, resolvidos: erros.length - abertos.length,
    porTipo: [...t].map(([tipo, n]) => ({ tipo, n })).sort((x, y) => y.n - x.n),
    recorrentes: [...a.values()].filter((x) => x.n >= 3).sort((x, y) => y.n - x.n),
  };
}
