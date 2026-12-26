import { ICONES, iconeAutomatico, type EstudoFolder, type EstudoTrail } from "../base";

/** Id da área "Sem pasta": na gaveta ela é a última pasta, cinza. */
export const SOLTAS = "sem-pasta";
export type CorPasta = "vermelho" | "azul" | "verde" | "amarelo" | "preto" | "cinza";
/** Tom de cada pasta fora da imagem (o mesmo do papelão renderizado): `c` a face, `l` o lado de baixo das peças. */
export const TOM: Record<CorPasta, { c: string; l: string }> = {
  vermelho: { c: "#b8160c", l: "#5e0500" }, azul: { c: "#164a97", l: "#08214a" }, verde: { c: "#15693a", l: "#07351b" },
  amarelo: { c: "#c4540f", l: "#672703" }, preto: { c: "#2b2b2e", l: "#060607" }, cinza: { c: "#5c616a", l: "#2a2d32" },
};
export const corDe = (c?: string | null): CorPasta => (c && c in TOM ? (c as CorPasta) : "vermelho");
export const simboloDe = (nome: string, icon?: string | null) => (icon && icon in ICONES ? icon : iconeAutomatico(nome));
export const corDaPasta = (f: Pick<EstudoFolder, "color"> | null): CorPasta => (f ? corDe(f.color) : "cinza");

/** Uma pasta como ela aparece na gaveta. */
export interface NaGaveta {
  id: string; nome: string; cor: CorPasta; simbolo: string; pasta: EstudoFolder | null;
  aulas: EstudoTrail[]; feitas: number; partes: number; pct: number;
  /** próxima aula por estudar */
  proxima: EstudoTrail | null;
}
export const somar = (ts: EstudoTrail[]) => ts.reduce((s, t) => ({ feitas: s.feitas + t.progress.done, partes: s.partes + t.progress.total }), { feitas: 0, partes: 0 });
/** Percentual que nunca mostra 100% antes da hora. */
export const porcento = (feitas: number, partes: number) => (!partes ? 0 : feitas >= partes ? 100 : Math.min(99, Math.round((feitas / partes) * 100)));
