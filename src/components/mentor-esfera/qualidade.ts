/** Quantidade de detalhe da esfera por capacidade do aparelho (o hero já decide `leve` pelo atributo data-leve). */
export interface QualidadeEsfera {
  nivel: "leve" | "normal";
  filamentos: number;
  segmentosFio: number;
  ladosFio: number;
  segmentosEsfera: [number, number];
  /** filamentos também desenham um segundo tubo, mais grosso e fraco, para o brilho */
  brilhoNeon: boolean;
  /** fitas largas e translúcidas */
  fitas: boolean;
}

export const qualidadeEsfera = (leve: boolean): QualidadeEsfera =>
  leve
    ? { nivel: "leve", filamentos: 8, segmentosFio: 72, ladosFio: 4, segmentosEsfera: [64, 40], brilhoNeon: false, fitas: false }
    : { nivel: "normal", filamentos: 10, segmentosFio: 140, ladosFio: 5, segmentosEsfera: [128, 80], brilhoNeon: true, fitas: true };
