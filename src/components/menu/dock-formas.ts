/**
 * Geometria do menu inferior, em px a partir da base: a barra que cresce e vira o menu expandido, a esfera encaixada nela e a gota de
 * novidades que se abre em card. Puro (testado); o desenho fica em dock-gl.ts.
 */
export const BARRA = 66, ESFERA = { r: 37, y: 41 }, VAO = 5, GOTA = 12, CARD_BASE = 92;
export interface Caixa { x: number; y: number; w: number; h: number; r: number }
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const entre = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
/** barra (p = 0) até menu expandido (p = 1); `y` é a base */
export const barraEm = (w: number, p: number, painel: number): Caixa => ({ x: 0, y: 0, w, h: BARRA + Math.max(0, p) * painel, r: mix(BARRA / 2, 36, entre(p * 2)) });
/** gota de novidades (c = 0) até card (c = 1): primeiro alarga, depois sobe */
export function cardEm(w: number, c: number, alto: number): Caixa {
  const larga = mix(GOTA * 2, w, 1 - (1 - entre(c * 1.35)) ** 3 + Math.max(0, c - 1) * 0.06), h = mix(GOTA * 2, alto, entre(c, 0, 1.06) ** 1.35), cx = mix(w / 2 + 29, w / 2, entre(c * 1.6)), base = mix(ESFERA.y + 19, CARD_BASE, entre(c * 1.5));
  return { x: entre(cx - larga / 2, 0, Math.max(0, w - larga)) - Math.max(0, larga - w) / 2, y: base, w: larga, h, r: Math.min(larga / 2, h / 2, mix(GOTA, 34, entre(c * 1.4))) };
}
/** a barra sendo sugada pela esfera (s = 0 a 1): encolhe até caber inteira atrás dela */
export function sugada(b: Caixa, s: number): Caixa { const q = entre(s), w = mix(b.w, ESFERA.r * 1.5, q), h = mix(b.h, ESFERA.r * 1.2, q); return { x: b.x + (b.w - w) / 2, y: mix(b.y, ESFERA.y - h / 2, q), w, h, r: Math.min(mix(b.r, h / 2, q), h / 2) }; }
/** o disco do menu radial: raio do vidro, raio da órbita das opções e raio de cada uma */
export function discoEm(w: number) { const disco = Math.min(w / 2 + 4, 204), lente = Math.min(40, disco * 0.207); return { disco, lente, orbita: disco - lente - 8 }; }
/** centro da opção `i` de `n` quando o leque está `r` aberto (0 = dentro da esfera); px a partir do centro da esfera, y para cima */
export function opcaoEm(w: number, i: number, n: number, r: number) { const d = discoEm(w), m = (n - 1) / 2, k = entre(r * 1.5 - (Math.abs(i - m) / Math.max(1, m)) * 0.4, 0, 1 + Math.max(0, r - 1) * 0.5), a = (((i - m) * 148) / (n - 1)) * (Math.PI / 180) * (0.35 + 0.65 * k); return { x: Math.sin(a) * d.orbita * k, y: Math.cos(a) * d.orbita * k, r: d.lente * entre(0.2 + k * 0.8, 0, 1.05), k: entre(k) }; }
/** opção mais perto do dedo (px a partir do centro da esfera), ou -1 fora do leque */
export function opcaoPerto(w: number, n: number, x: number, y: number) { const d = discoEm(w), l = Math.hypot(x, y); if (l < d.orbita * 0.55 || l > d.disco * 1.15) return -1; const i = Math.round((Math.atan2(x, y) * 180) / Math.PI / (148 / (n - 1)) + (n - 1) / 2); return i < 0 || i >= n ? -1 : i + 0; }
/** 0 a 1: quanto a aba com centro em `c` está coberta pela lente em `x` */
export const coberta = (x: number, larg: number, c: number) => { const q = entre(1 - (Math.abs(x - c) - larg * 0.12) / (larg * 0.5)); return q * q * (3 - 2 * q); };
/** solta o menu puxado: abre se passou de um terço ou se o dedo saiu depressa para cima (px/ms) */
export const abreAoSoltar = (p: number, v: number, estava: boolean) => (v < -0.45 ? true : v > 0.45 ? false : p > (estava ? 0.66 : 0.34));
