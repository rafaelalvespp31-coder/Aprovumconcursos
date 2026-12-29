/**
 * A rede nervosa dentro da esfera: neurônios com corpo, dendritos que se dividem e axônios que ligam um ao outro, como tubos de verdade
 * que afinam até o terminal. Gerada uma vez com semente fixa (é sempre a mesma rede); o que corre por ela são os impulsos, no shader.
 */
type V = [number, number, number];
const mais = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], tam = (a: V) => Math.hypot(a[0], a[1], a[2]), un = (a: V): V => { const l = tam(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vet = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const LIM = 0.72, MEIO = 0.30; // a rede preenche o globo e deixa o meio livre para a marca

export interface Rede { /** posição, normal, (caminho, fase, tipo, raio) */ vertices: Float32Array; indices: Uint32Array; corpos: V[] }

export function redeNervosa(semente = 11, neuronios = 26, lados = 5): Rede {
  let s = semente; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, dirA = (): V => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };
  const v: number[] = [], ix: number[] = [], corpos: V[] = [];
  const cabe = (p: V): V => { const l = tam(p); return l > LIM ? mais([0, 0, 0], p, LIM / l) : l < MEIO ? mais([0, 0, 0], p, (MEIO + (MEIO - l) * 0.2) / (l || 1)) : p; };
  // corpos espalhados, com distância mínima entre si
  for (let t = 0; corpos.length < neuronios && t < 4000; t++) { const p = mais([0, 0, 0], dirA(), 0.40 + 0.24 * rnd()); if (corpos.every((c) => tam(mais(c, p, -1)) > 0.25)) corpos.push(p); }

  const tubo = (pts: V[], raio: (u: number) => number, c0: number, c1: number, fase: number, tipo: number) => {
    let ref: V = [0.3, 0.9, 0.2]; const ini = v.length / 10;
    pts.forEach((p, i) => {
      const t = un(mais(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!, -1)), n = un(vet(t, un(vet(ref, t)))), b = vet(t, n), u = i / (pts.length - 1), r = raio(u); ref = n;
      for (let k = 0; k < lados; k++) { const a = (k / lados) * 6.28318, d: V = [n[0] * Math.cos(a) + b[0] * Math.sin(a), n[1] * Math.cos(a) + b[1] * Math.sin(a), n[2] * Math.cos(a) + b[2] * Math.sin(a)]; v.push(...mais(p, d, r), ...d, c0 + (c1 - c0) * u, fase, tipo, r); }
      if (i) for (let k = 0; k < lados; k++) { const j = (k + 1) % lados, a = ini + (i - 1) * lados + k, c = ini + (i - 1) * lados + j; ix.push(a, a + lados, c, c, a + lados, c + lados); }
    });
  };
  const esfera = (c: V, r: number, fase: number, tipo: number, semente: number) => {
    const M = 14, N = 18, ini = v.length / 10; for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const a = (i / M) * Math.PI, b = (j / N) * 6.28318, d: V = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], k = 1 + 0.16 * Math.sin(d[0] * 3.1 + semente) * Math.sin(d[1] * 2.7 + semente * 2) + 0.08 * Math.sin(d[2] * 5 + semente); v.push(...mais(c, d, r * k), ...d, 0, fase, tipo, r); }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = ini + i * (N + 1) + j; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  };
  const ramo = (p0: V, d0: V, comp: number, r0: number, nivel: number, caminho: number, fase: number) => {
    const passos = nivel === 0 ? 9 : 7, pts: V[] = [p0]; let d = d0, p = p0; const torce = dirA();
    for (let i = 1; i <= passos; i++) { d = un(mais(mais(d, torce, 0.20), dirA(), 0.30)); p = cabe(mais(p, d, comp / passos)); pts.push(p); }
    const r1 = nivel === 2 ? 0.0016 : r0 * 0.5; tubo(pts, (u) => (r0 + (r1 - r0) * Math.pow(u, 0.7)) * (nivel === 0 ? 1 + 2.4 * Math.exp(-u * 9) : 1) * (1 + 0.10 * Math.sin(u * 23 + fase)), caminho, caminho + comp, fase, 0);
    if (nivel === 2) { if (rnd() < 0.6) esferinha(p, 0.0062, fase); return; }
    const n = rnd() < 0.3 ? 3 : 2; for (let i = 0; i < n; i++) ramo(p, un(mais(d, dirA(), 0.85)), comp * (0.62 + rnd() * 0.25), r1, nivel + 1, caminho + comp, fase);
  };
  const esferinha = (c: V, r: number, fase: number) => { const ini = v.length / 10, D: V[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; D.forEach((d) => v.push(...mais(c, d, r), ...d, 0.6, fase, 0, r)); for (const t of [[4, 0, 2], [4, 2, 1], [4, 1, 3], [4, 3, 0], [5, 2, 0], [5, 1, 2], [5, 3, 1], [5, 0, 3]]) ix.push(...t.map((i) => ini + i)); };
  corpos.forEach((c, i) => {
    const fase = rnd(), r = 0.036 + rnd() * 0.016; esfera(c, r, fase, 1, i * 1.7);
    const q = 5 + Math.floor(rnd() * 2); for (let k = 0; k < q; k++) { const a = (k / q) * 6.28, z = ((k * 2 + 1) / q - 1) * 0.9, h = Math.sqrt(1 - z * z); ramo(mais(c, [0, 0, 0]), un(mais([h * Math.cos(a), h * Math.sin(a), z], dirA(), 0.4)), 0.15 + rnd() * 0.09, 0.0088, 0, 0, fase); }
    // axônios: ligam aos dois vizinhos mais próximos, com uma curva longa
    corpos.map((o, j) => ({ o, j, d: tam(mais(o, c, -1)) })).filter((x) => x.j > i).sort((a, b) => a.d - b.d).slice(0, 2).forEach(({ o, d }) => {
      const m1 = cabe(mais(mais(c, mais(o, c, -1), 0.33), dirA(), d * 0.42)), m2 = cabe(mais(mais(c, mais(o, c, -1), 0.66), dirA(), d * 0.42)), pts: V[] = []; const N = 26;
      for (let k = 0; k <= N; k++) { const u = k / N, w = 1 - u, B = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u], e = (x: 0 | 1 | 2) => c[x] * B[0]! + m1[x] * B[1]! + m2[x] * B[2]! + o[x] * B[3]!; pts.push(mais([e(0), e(1), e(2)], dirA(), k && k < N ? 0.0035 : 0)); }
      tubo(pts, (u) => 0.0056 * (1 + 2.2 * Math.exp(-u * 16) + 1.8 * Math.exp(-(1 - u) * 18)) * (1 + 0.16 * Math.sin(u * 62)), 0, d * 1.5, fase, 0); // o fio tem gomos, como a bainha de um axônio
    });
  });
  return { vertices: new Float32Array(v), indices: new Uint32Array(ix), corpos };
}
