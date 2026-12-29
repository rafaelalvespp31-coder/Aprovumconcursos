/** Geometria e rotações dos sólidos 4D. Pura, sem WebGL. Matrizes em coluna, prontas para uniformMatrix4fv. */
export type M4 = Float32Array;
export const identidade = (): M4 => { const m = new Float32Array(16); m[0] = m[5] = m[10] = m[15] = 1; return m; };
export const vezes = (a: M4, b: M4): M4 => { const r = new Float32Array(16); for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + l]! * b[c * 4 + k]!; r[c * 4 + l] = s; } return r; };
/** gira no plano formado por dois eixos (0 x, 1 y, 2 z, 3 w) */
export const plano = (i: number, j: number, a: number): M4 => { const m = identidade(), c = Math.cos(a), s = Math.sin(a); m[i * 4 + i] = c; m[j * 4 + j] = c; m[i * 4 + j] = s; m[j * 4 + i] = -s; return m; };
export const aplicar = (m: M4, v: readonly number[]) => [0, 1, 2, 3].map((l) => v.reduce((s, x, c) => s + m[c * 4 + l]! * x, 0));

/** O hipercubo: 16 quinas, 32 arestas, 24 faces e a trama fina que corre por dentro de cada face. */
export function hipercubo() {
  const quina = (n: number) => [0, 1, 2, 3].map((e) => ((n >> e) & 1 ? 1 : -1)), nos: number[] = [], arestas: number[] = [], faces: number[] = [], trama: number[] = [];
  for (let n = 0; n < 16; n++) {
    nos.push(...quina(n)); for (let e = 0; e < 4; e++) if (!((n >> e) & 1)) arestas.push(...quina(n), ...quina(n | (1 << e)));
    for (let e = 0; e < 4; e++) for (let f = e + 1; f < 4; f++) if (!((n >> e) & 1) && !((n >> f) & 1)) { const u = [0, 0, 0, 0], v = [0, 0, 0, 0]; u[e] = 2; v[f] = 2; faces.push(...quina(n), ...u, ...v); const q = quina(n), em = (s: number, t: number) => q.map((x, i) => x + u[i]! * s + v[i]! * t); for (const k of [1 / 3, 2 / 3]) trama.push(...em(k, 0), ...em(k, 1), ...em(0, k), ...em(1, k)); }
  }
  return { nos: new Float32Array(nos), arestas: new Float32Array(arestas), faces: new Float32Array(faces), trama: new Float32Array(trama) };
}
/** Feixes de fibras de Hopf: cada feixe é um punhado de círculos vizinhos, um por disciplina. (altura, giro, feixe, tom) */
export function feixes(n: number, fios: number) {
  const r: number[] = []; for (let g = 0; g < n; g++) for (let i = 0; i < fios; i++) { const a = (i / fios) * Math.PI * 2, raio = 0.17; r.push(Math.PI / 4 + Math.cos(a) * raio * 0.62, (g / n) * Math.PI * 2 + Math.sin(a) * raio, g, i % 2); } return new Float32Array(r);
}
/** Cilindro unitário (cos, sen, t) em triângulos indexados; `aneis` > 2 serve às fibras, com t em radianos. */
export function tubo(lados: number, aneis: number, fim = 1) {
  const v: number[] = [], ix: number[] = []; for (let j = 0; j < aneis; j++) for (let i = 0; i < lados; i++) { const a = (i / lados) * Math.PI * 2; v.push(Math.cos(a), Math.sin(a), (j / (aneis - 1)) * fim); if (j) { const p = (i + 1) % lados, q = (j - 1) * lados; ix.push(q + i, q + p, q + lados + i, q + p, q + lados + p, q + lados + i); } }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}
export function bola(m = 10, n = 14) {
  const v: number[] = [], ix: number[] = []; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const a = (j / m) * Math.PI, b = (i / n) * Math.PI * 2; v.push(Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)); if (j && i) { const q = (j - 1) * (n + 1) + i - 1; ix.push(q, q + 1, q + n + 1, q + 1, q + n + 2, q + n + 1); } }
  return { v: new Float32Array(v), ix: new Uint16Array(ix) };
}
