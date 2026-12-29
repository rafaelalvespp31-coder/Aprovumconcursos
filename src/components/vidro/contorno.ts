/** Uma peça de vidro: retângulo arredondado em px (círculo = raio metade do lado). */
export interface Peca { x: number; y: number; w: number; h: number; r: number; /** em vez de somar vidro, abre um encaixe nele */ furo?: boolean }
const QUINA = 11; // px do arredondado onde o encaixe encontra a borda

const sd = (p: Peca, x: number, y: number) => {
  const qx = Math.abs(x - p.x - p.w / 2) - p.w / 2 + p.r, qy = Math.abs(y - p.y - p.h / 2) - p.h / 2 + p.r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - p.r;
};
/** Distância até a borda do conjunto (negativa dentro). Peças a menos de `k` px uma da outra se unem num gargalo líquido. */
export function distancia(ps: readonly Peca[], k: number, x: number, y: number) {
  let d = Infinity;
  for (const p of ps) { if (p.furo) continue; const b = sd(p, x, y); if (d === Infinity) { d = b; continue; } const h = k > 0 ? Math.max(k - Math.abs(d - b), 0) / k : 0; d = Math.min(d, b) - (h * h * k) / 4; }
  for (const p of ps) { if (!p.furo) continue; const b = -sd(p, x, y), h = Math.max(QUINA - Math.abs(d - b), 0) / QUINA; d = Math.max(d, b) + (h * h * QUINA) / 4; }
  return d;
}

/** Contorno do conjunto como caminho SVG (marching squares com interpolação, passo em px). */
export function contorno(ps: readonly Peca[], k: number, w: number, h: number, passo = 3): string {
  const nx = Math.ceil(w / passo) + 1, ny = Math.ceil(h / passo) + 1, v = new Float32Array(nx * ny);
  for (let j = 0, i = 0; j < ny; j++) for (let a = 0; a < nx; a++, i++) v[i] = a === 0 || j === 0 || a === nx - 1 || j === ny - 1 ? 1 : distancia(ps, k, a * passo, j * passo);
  // cada aresta da malha tem um número; um segmento liga duas arestas, sempre com o vidro à direita
  const seg = new Map<number, number>(), H = (a: number, j: number) => (j * nx + a) * 2, V = (a: number, j: number) => (j * nx + a) * 2 + 1;
  for (let j = 0; j < ny - 1; j++) for (let a = 0; a < nx - 1; a++) {
    const i = j * nx + a, c = (v[i]! < 0 ? 8 : 0) | (v[i + 1]! < 0 ? 4 : 0) | (v[i + nx + 1]! < 0 ? 2 : 0) | (v[i + nx]! < 0 ? 1 : 0); if (!c || c === 15) continue;
    const t = H(a, j), b = H(a, j + 1), e = V(a, j), d = V(a + 1, j), liga = (p: number, q: number) => seg.set(p, q);
    switch (c) { case 1: liga(b, e); break; case 2: liga(d, b); break; case 3: liga(d, e); break; case 4: liga(t, d); break; case 5: liga(t, e); liga(b, d); break; case 6: liga(t, b); break; case 7: liga(t, e); break; case 8: liga(e, t); break; case 9: liga(b, t); break; case 10: liga(e, b); liga(d, t); break; case 11: liga(d, t); break; case 12: liga(e, d); break; case 13: liga(b, d); break; case 14: liga(e, b); break; }
  }
  const ponto = (n: number) => { const i = n >> 1, vert = n & 1, a = i % nx, j = (i - a) / nx, p = v[i]!, q = v[vert ? i + nx : i + 1]!, u = p / (p - q); return vert ? `${(a * passo).toFixed(1)} ${((j + u) * passo).toFixed(1)}` : `${((a + u) * passo).toFixed(1)} ${(j * passo).toFixed(1)}`; };
  let s = "";
  while (seg.size) { const ini = seg.keys().next().value!; let n = ini, L = "M"; for (;;) { const q = seg.get(n); s += L + ponto(n); L = "L"; seg.delete(n); if (q === undefined || q === ini) break; n = q; } s += "Z"; }
  return s;
}
