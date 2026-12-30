/**
 * A câmera do acervo. O cenário (public/estudo/acervo/sala-*.webp) foi renderizado com ela; as pastas em WebGL usam os mesmos números e por isso
 * pousam exatamente sobre as bases de metal. Unidade "u" = 1 px da referência de 941 px de largura.
 */
export const F = 1600, HORIZONTE = 769, OLHO = 1, RECUO = 8;
/** x para a direita, d = distância da câmera, b = altura da base da pasta, g = giro em graus */
export interface Vaga { x: number; d: number; b: number; g: number; e: number }
const FRENTE: Vaga = { x: 0.14, d: 7.9, b: 0.35, g: 22, e: 0.94 }, ATRAS: Vaga = { x: 0.2, d: 21, b: 0.6, g: 20, e: 0.02 };
const ESQ_P: Vaga[] = [{ x: -2.2, d: 11.3, b: 0.515, g: 38, e: 0.85 }, { x: -2.52, d: 14.3, b: 1.76, g: 33, e: 0.9 }], DIR_P: Vaga[] = [{ x: 2.02, d: 12.3, b: 0.86, g: 34, e: 0.82 }, { x: 3.42, d: 13.6, b: 0.375, g: 31, e: 0.74 }];
const ESQ_G: Vaga[] = [{ x: -2.55, d: 11.2, b: 0.515, g: 30, e: 1 }, { x: -4.35, d: 14.6, b: 1.85, g: 32, e: 1 }, { x: -5.55, d: 14.5, b: 0.435, g: 34, e: 1 }], DIR_G: Vaga[] = [{ x: 2.72, d: 12.8, b: 0.375, g: 20, e: 1 }, { x: 4.7, d: 15, b: 1.7, g: 14, e: 1 }, { x: 5.8, d: 14.8, b: 0.435, g: 14, e: 1 }];
const mix = (a: Vaga, b: Vaga, t: number): Vaga => { const k = t * t * (3 - 2 * t); return { x: a.x + (b.x - a.x) * k, d: a.d + (b.d - a.d) * k, b: a.b + (b.b - a.b) * k, g: a.g + (b.g - a.g) * k, e: a.e + (b.e - a.e) * k }; };

/** Onde fica a pasta que está a `q` lugares da frente, numa roda de `n` pastas. Quem dá a volta passa por trás da pasta central. */
export function vaga(q: number, n: number, grande: boolean): Vaga {
  const E = grande ? ESQ_G : ESQ_P, D = grande ? DIR_G : DIR_P, le = Math.min(E.length, Math.floor((n - 1) / 2)), ld = Math.min(D.length, Math.floor(n / 2));
  let d = n > 1 ? (((q + le + 0.5) % n) + n) % n - le - 0.5 : 0; if (n > 1 && d > n / 2 + 0.5) d -= n;
  const lado = d < 0 ? E : D, m = d < 0 ? le : ld, a = Math.abs(d), i = Math.floor(a), v = (k: number) => (k === 0 ? FRENTE : k <= m ? lado[k - 1]! : ATRAS);
  if (i >= m) return mix(v(m), ATRAS, Math.min(1, (a - m) * 2)); // meia volta e já sumiu
  return mix(v(i), v(i + 1), a - i);
}
/** Lugar relativo inteiro mais próximo de -n/2..n/2, para girar sempre pelo caminho curto. */
export const curto = (d: number, n: number) => { const r = (((d % n) + n) % n); return r > n / 2 ? r - n : r; };
/** Ponto do mundo (x, altura, distância) na página, em "u" a partir do centro (x) e do alto do cenário (y). */
export const naPagina = (x: number, h: number, d: number) => ({ x: (F * x) / d, y: HORIZONTE + (F * (OLHO - h)) / d });
export const LARGURA = 1.9, ALTURA = 1.72;
