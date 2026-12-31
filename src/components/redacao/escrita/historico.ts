/** Desfazer e refazer do texto da folha. Digitação contínua vira um passo só; importar, limpar e colar são passos próprios. */
export interface Historico { passos: string[]; i: number; t: number }
export const novoHistorico = (texto: string): Historico => ({ passos: [texto], i: 0, t: -Infinity });
const PAUSA = 700, MAX = 200;
export function anotar(h: Historico, texto: string, agora: number, avulso = false): Historico {
  const atual = h.passos[h.i]!; if (texto === atual) return h; const junto = !avulso && h.i > 0 && h.i === h.passos.length - 1 && agora - h.t < PAUSA && Math.abs(texto.length - atual.length) <= 2;
  const passos = junto ? [...h.passos.slice(0, h.i), texto] : [...h.passos.slice(0, h.i + 1), texto].slice(-MAX); return { passos, i: passos.length - 1, t: avulso ? -Infinity : agora };
}
export const podeDesfazer = (h: Historico) => h.i > 0;
export const podeRefazer = (h: Historico) => h.i < h.passos.length - 1;
export const andar = (h: Historico, d: 1 | -1): Historico => ({ ...h, i: Math.max(0, Math.min(h.passos.length - 1, h.i + d)), t: -Infinity });
