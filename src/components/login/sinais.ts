/** Ponte entre o formulário e a cena do fundo: o formulário funciona sozinho; a cena, se existir, reage. */
export const EVENTO_LIQUIDO = "aprovum:entrada";
/** sinal: solta uma onda a partir do elemento. ocupado: o fundo se agita enquanto o servidor responde. */
export type SinalLiquido = { tipo: "sinal"; de: Element | null } | { tipo: "ocupado"; sim: boolean };
export const avisarCena = (detail: SinalLiquido) => window.dispatchEvent(new CustomEvent<SinalLiquido>(EVENTO_LIQUIDO, { detail }));
