/**
 * A rede nervosa dentro da esfera: neurônios com corpo, dendritos que se dividem e axônios que ligam um ao outro, como tubos de verdade
 * que afinam até o terminal. De cada região sai um nervo que atravessa o globo, pousa na parede do cristal e se espalha por ela em raízes
 * finas. Gerada uma vez com semente fixa: é sempre a mesma rede.
 */
type V = [number, number, number];
const mais = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], tam = (a: V) => Math.hypot(a[0], a[1], a[2]), un = (a: V): V => { const l = tam(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vet = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Raio da parede interna do cristal, nas medidas da rede (o shader mantém este raio preso ao vidro). */
export const PAREDE = 0.808;
const LIM = 0.70, MEIO = 0.30; // a rede preenche o globo e deixa o meio livre para a marca

export interface Rede { /** posição, normal, (caminho, fase, tipo, raio); tipo 0 fio, 1 corpo, 2 raiz no vidro */ vertices: Float32Array; indices: Uint32Array; corpos: V[] }

export function redeNervosa(semente = 11, neuronios = 26, lados = 5, detalhe = true): Rede {
  let s = semente; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, dirA = (): V => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };
  const v: number[] = [], ix: number[] = [], corpos: V[] = [];
  const cabe = (p: V): V => { const l = tam(p); return l > LIM ? mais([0, 0, 0], p, LIM / l) : l < MEIO ? mais([0, 0, 0], p, (MEIO + (MEIO - l) * 0.2) / (l || 1)) : p; };
  // corpos espalhados, com distância mínima entre si
  for (let t = 0; corpos.length < neuronios && t < 4000; t++) { const p = mais([0, 0, 0], dirA(), 0.40 + 0.24 * rnd()); if (corpos.every((c) => tam(mais(c, p, -1)) > 0.25)) corpos.push(p); }

  const tubo = (pts: V[], raio: (u: number) => number, c0: number, c1: number, fase: number, tipo: number, L = lados, tampa = false) => {
    let ref: V = [0.3, 0.9, 0.2]; const ini = v.length / 10;
    pts.forEach((p, i) => {
      const t = un(mais(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!, -1)), n = un(vet(t, un(vet(ref, t)))), b = vet(t, n), u = i / (pts.length - 1), r = raio(u); ref = n;
      for (let k = 0; k < L; k++) { const a = (k / L) * 6.28318, d: V = [n[0] * Math.cos(a) + b[0] * Math.sin(a), n[1] * Math.cos(a) + b[1] * Math.sin(a), n[2] * Math.cos(a) + b[2] * Math.sin(a)]; v.push(...mais(p, d, r), ...d, c0 + (c1 - c0) * u, fase, tipo, r); }
      if (i) for (let k = 0; k < L; k++) { const j = (k + 1) % L, a = ini + (i - 1) * L + k, c = ini + (i - 1) * L + j; ix.push(a, a + L, c, c, a + L, c + L); }
    });
    if (tampa) { const p = pts[pts.length - 1]!, o = ini + (pts.length - 1) * L, m = v.length / 10; v.push(...p, ...un(p), c1, fase, tipo, 0.004); for (let k = 0; k < L; k++) ix.push(m, o + k, o + ((k + 1) % L)); }
  };
  const esfera = (c: V, r: number, fase: number, tipo: number, semente: number) => {
    const M = detalhe ? 20 : 14, N = detalhe ? 26 : 18, ini = v.length / 10; for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const a = (i / M) * Math.PI, b = (j / N) * 6.28318, d: V = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], k = 1 + 0.16 * Math.sin(d[0] * 3.1 + semente) * Math.sin(d[1] * 2.7 + semente * 2) + 0.08 * Math.sin(d[2] * 5 + semente) + 0.025 * Math.sin(d[0] * 13 + semente) * Math.sin(d[1] * 11) * Math.sin(d[2] * 12 + semente * 3); v.push(...mais(c, d, r * k), ...d, 0, fase, tipo, r); }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = ini + i * (N + 1) + j; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  };
  const ramo = (p0: V, d0: V, comp: number, r0: number, nivel: number, caminho: number, fase: number) => {
    const passos = detalhe ? (nivel === 0 ? 12 : 8) : nivel === 0 ? 8 : 5, pts: V[] = [p0]; let d = d0, p = p0; const torce = dirA();
    for (let i = 1; i <= passos; i++) { d = un(mais(mais(d, torce, 0.15), dirA(), 0.24)); p = cabe(mais(p, d, comp / passos)); pts.push(p); }
    const r1 = nivel === 2 ? 0.0016 : r0 * 0.5; tubo(pts, (u) => (r0 + (r1 - r0) * Math.pow(u, 0.7)) * (nivel === 0 ? 1 + 2.4 * Math.exp(-u * 9) : 1) * (1 + 0.10 * Math.sin(u * 23 + fase)), caminho, caminho + comp, fase, 0, nivel === 2 ? Math.min(4, lados) : lados);
    if (detalhe && nivel < 2) for (let i = 1; i < passos; i++) if (rnd() < 0.6) { const e = dirA(), a = pts[i]!; esferinha(mais(a, e, r0 * 0.75 + 0.0036), 0.0019 + rnd() * 0.0011, fase); } // espinhas dos dendritos
    if (nivel === 2) { if (rnd() < 0.6) esferinha(p, 0.0062, fase); return; }
    const n = rnd() < 0.3 ? 3 : 2; for (let i = 0; i < n; i++) ramo(p, un(mais(d, dirA(), 0.85)), comp * (0.62 + rnd() * 0.25), r1, nivel + 1, caminho + comp, fase);
  };
  const esferinha = (c: V, r: number, fase: number) => { const ini = v.length / 10, D: V[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; D.forEach((d) => v.push(...mais(c, d, r), ...d, 0.6, fase, 0, r)); for (const t of [[4, 0, 2], [4, 2, 1], [4, 1, 3], [4, 3, 0], [5, 2, 0], [5, 1, 2], [5, 3, 1], [5, 0, 3]]) ix.push(...t.map((i) => ini + i)); };
  corpos.forEach((c, i) => {
    const fase = rnd(), r = 0.036 + rnd() * 0.016; esfera(c, r, fase, 1, i * 1.7);
    const q = 5 + Math.floor(rnd() * 2); for (let k = 0; k < q; k++) { const a = (k / q) * 6.28, z = ((k * 2 + 1) / q - 1) * 0.9, h = Math.sqrt(1 - z * z); ramo(mais(c, [0, 0, 0]), un(mais([h * Math.cos(a), h * Math.sin(a), z], dirA(), 0.4)), 0.15 + rnd() * 0.09, 0.0088, 0, 0, fase); }
    // axônios: ligam aos dois vizinhos mais próximos, com uma curva longa
    corpos.map((o, j) => ({ o, j, d: tam(mais(o, c, -1)) })).filter((x) => x.j > i).sort((a, b) => a.d - b.d).slice(0, 2).forEach(({ o, d }) => {
      const m1 = cabe(mais(mais(c, mais(o, c, -1), 0.33), dirA(), d * 0.42)), m2 = cabe(mais(mais(c, mais(o, c, -1), 0.66), dirA(), d * 0.42)), pts: V[] = []; const N = detalhe ? 54 : 34;
      for (let k = 0; k <= N; k++) { const u = k / N, w = 1 - u, B = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u], e = (x: 0 | 1 | 2) => c[x] * B[0]! + m1[x] * B[1]! + m2[x] * B[2]! + o[x] * B[3]!; pts.push(mais([e(0), e(1), e(2)], dirA(), k && k < N ? 0.0012 : 0)); }
      tubo(pts, (u) => 0.0056 * (1 + 2.2 * Math.exp(-u * 16) + 1.8 * Math.exp(-(1 - u) * 18)) * (0.62 + 0.42 * Math.pow(Math.abs(Math.sin(u * 28)), 0.35)), 0, d * 1.5, fase, 0); // a bainha: gomos longos com um estreitamento entre eles
    });
  });
  // ---- os nervos que seguram a rede no cristal
  const niveis = detalhe ? 3 : 2, raiz = (p0: V, d0: V, comp: number, r0: number, nivel: number, caminho: number, fase: number) => {
    const passos = detalhe ? 8 : 6, pts: V[] = [p0]; let p = p0, d = d0; const vira = (rnd() - 0.5) * 0.5;
    for (let i = 1; i <= passos; i++) { const n = un(p), lado = vet(n, d); d = mais(d, lado, vira * 0.35 + (rnd() - 0.5) * 0.42); d = un(mais(d, n, -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]))); p = mais([0, 0, 0], un(mais(p, d, comp / passos)), PAREDE); pts.push(p); }
    const r1 = r0 * 0.55; tubo(pts, (u) => r0 + (r1 - r0) * u, caminho, caminho + comp, fase, 2, nivel ? 3 : 4); if (nivel >= niveis - 1) return;
    const n = un(p), lado = vet(n, d); for (const x of [-1, 1]) raiz(p, un(mais(d, lado, x * (0.45 + rnd() * 0.5))), comp * (0.6 + rnd() * 0.25), r1, nivel + 1, caminho + comp, fase);
  };
  const N = 36; for (let i = 0; i < N; i++) {
    const z = 1 - (2 * i + 1) / N, a = i * 2.39996 + rnd() * 0.3, h = Math.sqrt(1 - z * z), dir = un(mais([h * Math.cos(a), h * Math.sin(a), z], dirA(), 0.10)), alvo = mais([0, 0, 0], dir, PAREDE), fase = rnd();
    const c = corpos.reduce((m, o) => (tam(mais(o, alvo, -1)) < tam(mais(m, alvo, -1)) ? o : m)), dist = tam(mais(alvo, c, -1)), m1 = mais(mais(c, un(mais(alvo, c, -1)), dist * 0.35), dirA(), dist * 0.22), m2 = mais(mais([0, 0, 0], dir, PAREDE - dist * 0.42), dirA(), dist * 0.10), pts: V[] = [], M = 18;
    for (let k = 0; k <= M; k++) { const u = k / M, w = 1 - u, B = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u], e = (x: 0 | 1 | 2) => c[x] * B[0]! + m1[x] * B[1]! + m2[x] * B[2]! + alvo[x] * B[3]!; pts.push([e(0), e(1), e(2)]); }
    // o pé alarga ao tocar o vidro, como uma gota que molha a superfície
    tubo(pts, (u) => 0.0052 * (1 + 1.7 * Math.exp(-u * 13)) + 0.0125 * Math.pow(u, 14), 0, dist, fase, 2, lados, true);
    const t = un(vet(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), b = vet(dir, t), q = 5 + Math.floor(rnd() * 3), gira = rnd() * 6.28;
    for (let k = 0; k < q; k++) { const g = gira + ((k + (rnd() - 0.5) * 0.5) / q) * 6.28318; raiz(alvo, un(mais(mais([0, 0, 0], t, Math.cos(g)), b, Math.sin(g))), 0.13 + rnd() * 0.09, 0.0042, 0, dist, fase); }
  }
  return { vertices: new Float32Array(v), indices: new Uint32Array(ix), corpos };
}
