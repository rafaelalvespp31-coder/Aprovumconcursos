/** Ponte entre o formulário e a cena 3D: o formulário funciona sozinho; a cena, se existir, reage. */
export const EVENTO_LIQUIDO = "aprovum:entrada";
export type SinalLiquido = { tipo: "sinal"; campo: 0 | 1 | 2 } | { tipo: "ocupado"; sim: boolean };
export const avisarCena = (detail: SinalLiquido) => window.dispatchEvent(new CustomEvent<SinalLiquido>(EVENTO_LIQUIDO, { detail }));
