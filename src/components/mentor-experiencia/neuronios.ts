/**
 * A rede dentro da esfera: neurônios minúsculos ligados como um circuito. Cada corpo solta dendritos orgânicos, finos como cabelo, e feixes de
 * condutores paralelos levam o sinal de um a outro seguindo camadas curvas, com as dobras de 45 graus de uma trilha de placa. Dali saem
 * fios que atravessam o globo, encostam na parede do cristal e viram trilhas gravadas nela, com as ilhas nas pontas. Gerada uma vez, com
 * semente fixa: é sempre a mesma rede.
 */
type V = [number, number, number];
const mais = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], tam = (a: V) => Math.hypot(a[0], a[1], a[2]), un = (a: V): V => { const l = tam(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const vet = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], esc = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], O: V = [0, 0, 0];
/** tira de `d` a parte que aponta para fora: o que sobra corre rente à camada */
const rente = (d: V, n: V) => un(mais(d, n, -esc(d, n)));
const girar = (d: V, n: V, a: number) => un(mais(mais(O, d, Math.cos(a)), vet(n, d), Math.sin(a)));
/** Raio da parede interna do cristal, nas medidas da rede (o shader mantém este raio preso ao vidro). */
export const PAREDE = 0.808;
const LIM = 0.72, MEIO = 0.36, Q45 = Math.PI / 4; // a rede preenche o globo e deixa o meio livre para a marca

/** tipo 0 dendrito, 1 corpo, 2 nervo que vai ao vidro, 3 condutor, 4 microcomponente (caminho vai de -1 a 1 ao longo dele), 5 ilha onde um condutor termina */
export interface Rede { /** posição, normal, (caminho, fase, tipo, raio) */ vertices: Float32Array; indices: Uint32Array; corpos: V[]; /** linhas centrais dos feixes e dos fios, por onde as partículas andam */ rotas: V[][] }

export function redeNervosa(semente = 11, neuronios = 64, lados = 5, detalhe = true): Rede {
  let s = semente; const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, dirA = (): V => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; };
  const v: number[] = [], ix: number[] = [], corpos: V[] = [], rotas: V[][] = [];
  const cabe = (p: V): V => { const l = tam(p); return l > LIM ? mais(O, p, LIM / l) : l < MEIO ? mais(O, p, (MEIO + (MEIO - l) * 0.2) / (l || 1)) : p; };
  // corpos em três camadas, com distância mínima entre si
  for (let t = 0; corpos.length < neuronios && t < 9000; t++) { const p = mais(O, dirA(), [0.46, 0.57, 0.67][t % 3]! + (rnd() - 0.5) * 0.04); if (corpos.every((c) => tam(mais(c, p, -1)) > 0.17)) corpos.push(p); }

  const tubo = (pts: V[], raio: (u: number) => number, c0: number, c1: number, fase: number, tipo: number, L = lados) => {
    let ref: V = [0.3, 0.9, 0.2]; const ini = v.length / 10;
    pts.forEach((p, i) => {
      const t = un(mais(pts[Math.min(i + 1, pts.length - 1)]!, pts[Math.max(i - 1, 0)]!, -1)), n = un(vet(t, un(vet(ref, t)))), b = vet(t, n), u = i / (pts.length - 1), r = raio(u); ref = n;
      for (let k = 0; k < L; k++) { const a = (k / L) * 6.28318, d: V = [n[0] * Math.cos(a) + b[0] * Math.sin(a), n[1] * Math.cos(a) + b[1] * Math.sin(a), n[2] * Math.cos(a) + b[2] * Math.sin(a)]; v.push(...mais(p, d, r), ...d, c0 + (c1 - c0) * u, fase, tipo, r); }
      if (i) for (let k = 0; k < L; k++) { const j = (k + 1) % L, a = ini + (i - 1) * L + k, c = ini + (i - 1) * L + j; ix.push(a, a + L, c, c, a + L, c + L); }
    });
  };
  const esfera = (c: V, r: number, fase: number, tipo: number, semente: number, M: number, N: number, achata = 0) => {
    const ini = v.length / 10, eixo = un(c); for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const a = (i / M) * Math.PI, b = (j / N) * 6.28318, d: V = [Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b), Math.cos(a)], k = achata ? 1 : 1 + 0.13 * Math.sin(d[0] * 3.1 + semente) * Math.sin(d[1] * 2.7 + semente * 2) + 0.07 * Math.sin(d[2] * 5 + semente); v.push(...mais(mais(c, d, r * k), eixo, -achata * esc(d, eixo) * r), ...d, 0, fase, tipo, r); }
    for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = ini + i * (N + 1) + j; ix.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  };
  /** a ilha onde um condutor termina: um botão achatado contra a camada */
  const ilha = (c: V, r: number, fase: number) => esfera(c, r, fase, 5, 0, 4, detalhe ? 9 : 6, 0.62);
  /** um microcomponente soldado sobre o feixe: corpo de cerâmica com os dois terminais de metal */
  const componente = (c: V, d: V, fase: number, k: number) => {
    const n = un(c), x = rente(d, n), y = vet(n, x), m: V = [0.0135 * k, 0.0072 * k, 0.0042 * k], o = mais(c, n, 0.004), E = [x, y, n] as const;
    for (let f = 0; f < 6; f++) { const e = f >> 1, s = f & 1 ? 1 : -1, a = (e + 1) % 3, b = (e + 2) % 3, ini = v.length / 10, nn = mais(O, E[e]!, s); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { const w: V = [0, 0, 0]; w[e] = s; w[a] = p; w[b] = q; v.push(...mais(mais(mais(o, x, w[0] * m[0]), y, w[1] * m[1]), n, w[2] * m[2]), ...nn, w[0], fase, 4, 0.006); } ix.push(ini, ini + 1, ini + 2, ini, ini + 2, ini + 3); }
  };
  const ramo = (p0: V, d0: V, comp: number, r0: number, nivel: number, caminho: number, fase: number) => {
    const passos = detalhe ? (nivel ? 7 : 10) : nivel ? 4 : 6, pts: V[] = [p0]; let d = d0, p = p0; const torce = dirA();
    for (let i = 1; i <= passos; i++) { d = un(mais(mais(d, torce, 0.16), dirA(), 0.30)); p = cabe(mais(p, d, comp / passos)); pts.push(p); }
    const r1 = nivel === 2 ? 0.0006 : r0 * 0.5; tubo(pts, (u) => (r0 + (r1 - r0) * Math.pow(u, 0.7)) * (nivel ? 1 : 1 + 2.1 * Math.exp(-u * 10)), caminho, caminho + comp, fase, 0, 3);
    if (nivel === 2 || (!detalhe && nivel === 1)) return; for (let i = 0; i < 2; i++) ramo(p, un(mais(d, dirA(), 0.95)), comp * (0.55 + rnd() * 0.3), r1, nivel + 1, caminho + comp, fase);
  };

  // ---- feixes: condutores paralelos que andam rente à camada e só viram de 45 em 45 graus
  const PASSO = detalhe ? 0.018 : 0.026, LC = 3;
  /** linha central: posições, direção e normal em cada passo; `alvo` atrai as dobras, sem ele a trilha vagueia */
  const linha = (c: V, d0: V, alvo: V | null, comp: number) => {
    const pts: V[] = [c], ds: V[] = [], R0 = tam(c), R1 = alvo ? tam(alvo) : R0, total = alvo ? tam(mais(alvo, c, -1)) : comp; let p = c, n = un(c), d = rente(d0, n), falta = 0, reto = 0; ds.push(d);
    for (let k = 0; k < 90; k++) {
      if (!alvo && k * PASSO > comp) break; const dist = alvo ? tam(mais(alvo, p, -1)) : 1; if (alvo && dist < PASSO * 2.2) break;
      if (!falta && reto > 0.06) {
        if (alvo) { const q = rente(mais(alvo, p, -1), n), a = Math.atan2(esc(vet(d, q), n), esc(d, q)); if (Math.abs(a) > (dist < 0.10 ? 0.24 : 0.52)) falta = Math.sign(a) * (dist < 0.10 ? Math.min(Q45, Math.abs(a)) : Q45); }
        else if (rnd() < 0.24) falta = (rnd() < 0.5 ? -1 : 1) * Q45;
      }
      if (falta) { const g = Math.sign(falta) * Math.min(Math.abs(falta), Q45 / 2); d = girar(d, n, g); falta = Math.abs(falta - g) < 1e-6 ? 0 : falta - g; reto = 0; } else reto += PASSO;
      const u = alvo ? Math.min(1, Math.max(0, 1 - dist / total)) : 0; p = mais(O, un(mais(p, d, PASSO)), R0 + (R1 - R0) * u * u * (3 - 2 * u)); n = un(p); d = rente(d, n); pts.push(p); ds.push(d);
    }
    return { pts, ds };
  };
  const feixe = (l: ReturnType<typeof linha>, vias: number, vao: number, r: number, fase: number, chega: boolean, ilhas: boolean) => {
    const M = l.pts.length - 1; if (M < 3) return; rotas.push(l.pts);
    if (M > 7 && rnd() < 0.42) { const k = Math.floor(M * (0.35 + rnd() * 0.3)); componente(l.pts[k]!, l.ds[k]!, rnd(), 0.8 + rnd() * 0.5); }
    for (let j = 0; j < vias; j++) {
      const lado = (j - (vias - 1) / 2) * vao, fim = chega ? M : Math.max(3, M - Math.floor(rnd() * M * 0.45)), pts: V[] = [];
      for (let k = 0; k <= fim; k++) { const p = l.pts[k]!, n = un(p), abre = Math.min(1, k / 5) * (chega ? Math.min(1, (M - k) / 5) : 1), x = abre * abre * (3 - 2 * abre); pts.push(mais(O, un(mais(p, vet(n, l.ds[k]!), lado * x)), tam(p))); }
      tubo(pts, () => r, 0, fim * PASSO, fase + j * 0.171, 3, LC); if (ilhas && !chega) ilha(pts[fim]!, r * 3.1, fase);
    }
  };

  corpos.forEach((c, i) => {
    const fase = rnd(), grande = i % 8 === 0, r = grande ? 0.026 : 0.0125 + rnd() * 0.006; esfera(c, r, fase, 1, i * 1.7, detalhe ? 14 : 9, detalhe ? 18 : 12);
    const q = grande ? 8 : 5; for (let k = 0; k < q; k++) { const a = (k / q) * 6.28, z = ((k * 2 + 1) / q - 1) * 0.9, h = Math.sqrt(1 - z * z); ramo(c, un(mais([h * Math.cos(a), h * Math.sin(a), z], dirA(), 0.4)), (grande ? 0.085 : 0.055) + rnd() * 0.04, grande ? 0.0042 : 0.0028, 0, 0, fase); }
    // o circuito: cada corpo se liga aos três vizinhos seguintes por um feixe
    corpos.map((o, j) => ({ o, j, d: tam(mais(o, c, -1)) })).filter((x) => x.j > i).sort((a, b) => a.d - b.d).slice(0, 3).forEach(({ o }) => {
      const n = un(c), q0 = rente(mais(o, c, -1), n); feixe(linha(c, girar(q0, n, (rnd() < 0.5 ? -1 : 1) * Q45), o, 0), 2 + Math.floor(rnd() * (detalhe ? 3 : 2)), 0.0100, 0.00165, rnd(), true, false);
    });
    // e um ramal que morre em ilhas, na mesma camada
    if (i % 2 === 0) feixe(linha(c, dirA(), null, 0.16 + rnd() * 0.22), 3 + Math.floor(rnd() * 3), 0.0115, 0.0015, rnd(), false, true);
  });
  // ---- os fios que levam a rede até o cristal e as trilhas gravadas nele
  const N = 40; for (let i = 0; i < N; i++) {
    const z = 1 - (2 * i + 1) / N, a = i * 2.39996 + rnd() * 0.3, h = Math.sqrt(1 - z * z), dir = un(mais([h * Math.cos(a), h * Math.sin(a), z], dirA(), 0.10)), alvo = mais(O, dir, PAREDE), fase = rnd();
    const c = corpos.reduce((m, o) => (tam(mais(o, alvo, -1)) < tam(mais(m, alvo, -1)) ? o : m)), dist = tam(mais(alvo, c, -1)), m1 = mais(mais(c, un(mais(alvo, c, -1)), dist * 0.35), dirA(), dist * 0.2), m2 = mais(O, dir, PAREDE - dist * 0.42), pts: V[] = [], M = detalhe ? 16 : 11;
    for (let k = 0; k <= M; k++) { const u = k / M, w = 1 - u, B = [w * w * w, 3 * w * w * u, 3 * w * u * u, u * u * u], e = (x: 0 | 1 | 2) => c[x] * B[0]! + m1[x] * B[1]! + m2[x] * B[2]! + alvo[x] * B[3]!; pts.push([e(0), e(1), e(2)]); }
    rotas.push(pts); tubo(pts, (u) => 0.0026 * (1 + 1.4 * Math.exp(-u * 13)) + 0.0030 * Math.pow(u, 14), 0, dist, fase, 2, 4); ilha(alvo, 0.0095, fase);
    const t = un(vet(dir, Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), q = 3 + (i % 2), g0 = Math.floor(rnd() * 8) * Q45; for (let k = 0; k < q; k++) feixe(linha(alvo, girar(t, dir, g0 + Math.round((k * 8) / q) * Q45), null, 0.14 + rnd() * 0.20), 1 + Math.floor(rnd() * 3), 0.0125, 0.0016, rnd(), false, true);
  }
  return { vertices: new Float32Array(v), indices: new Uint32Array(ix), corpos, rotas };
}
