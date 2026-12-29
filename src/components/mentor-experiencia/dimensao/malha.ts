/**
 * As peças do calibre que segura a esfera, todas geradas por código, em raios da esfera. Cada vértice leva posição, normal, coordenadas do
 * acabamento (raio e ângulo em volta do próprio eixo, para o escovado seguir a peça) e o material.
 */
export const MAT = { polido: 0, escovado: 1, negro: 2, rubi: 3, esmalte: 4, parafuso: 5, brasa: 6, perlado: 7 } as const;
/** Dentes do sol, dos planetas e do anel (Zr = Zs + 2 Zp) e o passo em raio por dente. */
export const DENTES = { sol: 40, planeta: 20, anel: 80, planetas: 5, m: 0.0105 } as const;
export const RAIO = { sol: DENTES.sol * DENTES.m, planeta: DENTES.planeta * DENTES.m, anel: DENTES.anel * DENTES.m, orbita: (DENTES.sol + DENTES.planeta) * DENTES.m } as const;
/** Alturas das camadas. */
export const Y = { chapa: -1.335, engrenagem: -1.185, ponte: -1.105, colar: -0.80 } as const;
type V = [number, number, number];
const TAU = Math.PI * 2, un = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }, vet = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export interface Malha { v: Float32Array; ix: Uint32Array }

class Peca {
  v: number[] = []; ix: number[] = [];
  ponto(p: V, n: V, u: number, w: number, m: number) { this.v.push(...p, ...n, u, w, m); return this.v.length / 9 - 1; }
  /** face plana de quatro cantos, com a normal da própria face */
  face(a: V, b: V, c: V, d: V, m: number, cx = 0, cz = 0) { let n = un(vet(sub(b, a), sub(c, a))); if (!Number.isFinite(n[0]) || Math.hypot(...vet(sub(b, a), sub(c, a))) < 1e-9) n = un(vet(sub(c, a), sub(d, a))); const i = [a, b, c, d].map((p) => this.ponto(p, n, Math.hypot(p[0] - cx, p[2] - cz), Math.atan2(p[2] - cz, p[0] - cx), m)); this.ix.push(i[0]!, i[1]!, i[2]!, i[0]!, i[2]!, i[3]!); }
  /** aro com contorno livre por dentro e por fora, chanfrado nas quinas de cima */
  aro(fora: (a: number) => number, dentro: (a: number) => number, y0: number, y1: number, seg: number, ch: number, m: number, mCh: number = MAT.polido, cx = 0, cz = 0, mLado = m) {
    const P = (r: number, a: number, y: number): V => [cx + r * Math.cos(a), y, cz + r * Math.sin(a)], temFuro = dentro(0) > 0.001;
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, fa = fora(a), fb = fora(b), da = dentro(a), db = dentro(b), c = temFuro ? ch : 0;
      this.face(P(da + c, a, y1), P(db + c, b, y1), P(fb - ch, b, y1), P(fa - ch, a, y1), m, cx, cz);
      this.face(P(fa - ch, a, y1), P(fb - ch, b, y1), P(fb, b, y1 - ch), P(fa, a, y1 - ch), mCh, cx, cz); this.face(P(fa, a, y1 - ch), P(fb, b, y1 - ch), P(fb, b, y0), P(fa, a, y0), mLado, cx, cz);
      if (temFuro) { this.face(P(db + c, b, y1), P(da + c, a, y1), P(da, a, y1 - ch), P(db, b, y1 - ch), mCh, cx, cz); this.face(P(db, b, y1 - ch), P(da, a, y1 - ch), P(da, a, y0), P(db, b, y0), mLado, cx, cz); }
    }
  }
  /** corpo torneado, com normais macias dentro de cada trecho */
  torno(perfil: readonly (readonly [number, number])[], seg: number, m: number, cx = 0, cz = 0, liso = false) {
    const nT = perfil.slice(0, -1).map(([r, y], i) => { const [s, z] = perfil[i + 1]!, l = Math.hypot(s - r, z - y) || 1; return [-(z - y) / l, (s - r) / l] as const; });
    for (let i = 0; i < perfil.length - 1; i++) {
      const o = this.v.length / 9; for (let k = 0; k <= seg; k++) { const a = (k / seg) * TAU, c = Math.cos(a), s = Math.sin(a); for (const j of [0, 1]) { const [r, y] = perfil[i + j]!; let n = nT[i]!; if (liso) { const q = nT[Math.min(nT.length - 1, Math.max(0, i + (j ? 1 : -1)))]!; n = [n[0] + q[0], n[1] + q[1]]; } this.ponto([cx + r * c, y, cz + r * s], un([n[0] * c, n[1], n[0] * s]), r, a, m); } }
      for (let k = 0; k < seg; k++) { const a = o + k * 2; this.ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    }
  }
  /** barra que segue uma linha no plano, com largura variável e chanfro */
  barra(linha: readonly (readonly [number, number])[], larg: (u: number) => number, y0: number, y1: number, ch: number, m: number) {
    const n = linha.length, q = linha.map(([x, z], i) => { const a = linha[Math.max(0, i - 1)]!, b = linha[Math.min(n - 1, i + 1)]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = larg(i / (n - 1)) / 2, dx = -(b[1] - a[1]) / l, dz = (b[0] - a[0]) / l; return { x, z, dx, dz, w }; });
    const P = (i: number, k: number, y: number): V => { const p = q[i]!; return [p.x + p.dx * k, y, p.z + p.dz * k]; };
    for (let i = 0; i < n - 1; i++) { const w = q[i]!.w, z = q[i + 1]!.w; this.face(P(i, w - ch, y1), P(i + 1, z - ch, y1), P(i + 1, ch - z, y1), P(i, ch - w, y1), m); for (const s of [1, -1]) { const A = P(i, s * (w - ch), y1), B = P(i + 1, s * (z - ch), y1), C = P(i + 1, s * z, y1 - ch), D = P(i, s * w, y1 - ch), E = P(i + 1, s * z, y0), F = P(i, s * w, y0); if (s > 0) { this.face(B, A, D, C, MAT.polido); this.face(C, D, F, E, m); } else { this.face(A, B, C, D, MAT.polido); this.face(D, C, E, F, m); } } }
  }
  /** rubi de relojoaria: um anel polido, a pedra abaulada e o furo do pivô */
  rubi(x: number, z: number, y: number, r: number, seg: number) { this.torno([[r * 1.62, y - 0.02], [r * 1.62, y + 0.004], [r * 1.5, y + 0.012], [r * 1.18, y + 0.012], [r * 1.04, y + 0.002]], seg, MAT.polido, x, z); this.torno([[r * 1.04, y], [r * 0.92, y + r * 0.26], [r * 0.66, y + r * 0.40], [r * 0.36, y + r * 0.36], [r * 0.24, y + r * 0.10]], seg, MAT.rubi, x, z, true); this.torno([[r * 0.26, y + r * 0.10], [r * 0.20, y + r * 0.42], [0, y + r * 0.50]], 10, MAT.polido, x, z, true); }
  /** parafuso de cabeça polida; a fenda é desenhada no shader */
  parafuso(x: number, z: number, y: number, r: number, seg: number, h = 0.018) { this.torno([[r * 1.22, y - 0.004], [r * 1.10, y - 0.012], [r, y - 0.012]], seg, MAT.negro, x, z); const g = this.v.length / 9; this.torno([[r, y - 0.012], [r, y + h * 0.7], [r * 0.86, y + h], [0, y + h]], seg, MAT.parafuso, x, z); const gira = (x * 17.3 + z * 9.1) % TAU; for (let i = g; i < this.v.length / 9; i++) { this.v[i * 9 + 7]! += gira; this.v[i * 9 + 6]! /= r; } }
  fim(): Malha { return { v: new Float32Array(this.v), ix: new Uint32Array(this.ix) }; }
}

/** Perfil do dente: 1 no topo, −1 no fundo, com flancos inclinados. */
const dente = (fase: number) => { const f = Math.abs(((fase % 1) + 1.5) % 1 - 0.5) * 2; return Math.min(1, Math.max(-1, (0.5 - f) * 3.4)); }, ALTO = 0.0098;
function roda(p: Peca, z: number, raio: number, aro: number, cubo: number, raiosN: number, y0: number, y1: number, porDente: number, mat: number) {
  p.aro((a) => raio + ALTO * dente((a * z) / TAU), () => raio - aro, y0, y1, z * porDente, 0.005, mat); p.aro(() => cubo, () => cubo * 0.45, y0, y1 + 0.010, 40, 0.006, MAT.polido);
  // raios em curva, afinando do cubo para o aro
  for (let i = 0; i < raiosN; i++) { const a0 = (i / raiosN) * TAU, L: [number, number][] = []; for (let k = 0; k <= 9; k++) { const u = k / 9, r = cubo * 0.92 + (raio - aro + 0.004 - cubo * 0.92) * u, a = a0 + 0.52 * u * u; L.push([r * Math.cos(a), r * Math.sin(a)]); } p.barra(L, (u) => (0.36 - 0.10 * u) * cubo + 0.010, y0 + 0.010, y1 - 0.004, 0.004, mat); }
}
/** A chapa de baixo não é redonda: seis lóbulos, um para cada garra. */
export const contornoChapa = (a: number) => 1.085 + 0.235 * Math.pow(0.5 + 0.5 * Math.cos(6 * (a - Math.PI / 2 - Math.PI / 6)), 1.6);
export const GARRAS = 6, anguloGarra = (i: number) => Math.PI / 2 + Math.PI / 6 + (i * Math.PI) / 3; // nenhuma bem de frente

export interface Calibre { fixo: Malha; sol: Malha; planeta: Malha; ponte: Malha; garras: Malha }
export function calibre(fino: boolean): Calibre {
  const S = fino ? 1 : 0.6, seg = (n: number) => Math.max(8, Math.round(n * S)), T = TAU, ye = Y.engrenagem;
  const fixo = new Peca(); {
    const f = fixo; f.aro(contornoChapa, () => 0, Y.chapa - 0.125, Y.chapa, seg(300), 0.013, MAT.perlado, MAT.polido, 0, 0, MAT.negro);
    f.aro((a) => contornoChapa(a) + 0.012, () => 0.4, Y.chapa - 0.088, Y.chapa - 0.070, seg(240), 0.002, MAT.esmalte, MAT.esmalte); // filete que contorna a lateral
    f.torno([[0.40, Y.chapa + 0.004], [0.12, Y.chapa + 0.012], [0, Y.chapa + 0.012]], seg(48), MAT.brasa);
    // anel dentado por dentro, com degrau polido e a coroa negra por fora
    f.aro(() => RAIO.anel + 0.075, (a) => RAIO.anel - ALTO * dente((a * DENTES.anel) / T), ye - 0.05, ye + 0.012, DENTES.anel * (fino ? 8 : 6), 0.005, MAT.escovado);
    f.torno([[1.045, Y.chapa], [1.045, ye + 0.020], [1.032, ye + 0.036], [0.955, ye + 0.036], [0.944, ye + 0.024], [0.944, ye + 0.008], [0.915, ye + 0.008]], seg(160), MAT.negro);
    f.torno([[1.0455, ye + 0.019], [1.033, ye + 0.0365], [1.024, ye + 0.0365]], seg(160), MAT.polido); f.torno([[0.966, ye + 0.0365], [0.9545, ye + 0.0365], [0.9435, ye + 0.0235]], seg(160), MAT.polido);
    for (let i = 0; i < 18; i++) { const a = ((i + 0.5) / 18) * T; f.parafuso(0.994 * Math.cos(a), 0.994 * Math.sin(a), ye + 0.036, 0.0195, seg(20), 0.012); }
    // rubis e parafusos na chapa, entre as garras
    for (let i = 0; i < 6; i++) { const a = anguloGarra(i), b = a + Math.PI / 6; f.parafuso(1.245 * Math.cos(a), 1.245 * Math.sin(a), Y.chapa, 0.040, seg(28)); for (const s of [-0.055, 0.055]) f.parafuso(1.072 * Math.cos(b + s), 1.072 * Math.sin(b + s), Y.chapa, 0.0115, seg(14), 0.010); f.torno([[0.092, Y.chapa - 0.12], [0.098, Y.chapa - 0.15], [0.098, Y.chapa - 0.205], [0.088, Y.chapa - 0.215]], seg(28), MAT.negro, 1.17 * Math.cos(a), 1.17 * Math.sin(a)); }
  }
  const sol = new Peca(); roda(sol, DENTES.sol, RAIO.sol, 0.070, 0.105, 6, ye - 0.05, ye + 0.012, fino ? 8 : 6, MAT.escovado); sol.aro(() => RAIO.sol - 0.024, () => RAIO.sol - 0.046, ye + 0.010, ye + 0.0135, seg(96), 0.001, MAT.esmalte, MAT.esmalte);
  const planeta = new Peca(); roda(planeta, DENTES.planeta, RAIO.planeta, 0.036, 0.058, 5, ye - 0.05, ye + 0.012, fino ? 10 : 7, MAT.escovado);
  // ponte que carrega os planetas: cinco braços em curva, com rubi em cada ponta
  const ponte = new Peca(); {
    const n = DENTES.planetas; ponte.aro(() => 0.150, () => 0, Y.ponte - 0.034, Y.ponte, seg(56), 0.010, MAT.negro);
    for (let i = 0; i < n; i++) { const a = (i / n) * T, L: [number, number][] = []; for (let k = 0; k <= 12; k++) { const u = k / 12, r = 0.10 + (RAIO.orbita - 0.10) * u, b = a - 0.55 * Math.sin(Math.PI * u) * (1 - u) * 1.1; L.push([r * Math.cos(b), r * Math.sin(b)]); } ponte.barra(L, (u) => 0.076 - 0.036 * Math.sin(Math.PI * u), Y.ponte - 0.034, Y.ponte, 0.008, MAT.negro); const x = RAIO.orbita * Math.cos(a), z = RAIO.orbita * Math.sin(a); ponte.aro(() => 0.082, () => 0, Y.ponte - 0.034, Y.ponte + 0.002, seg(40), 0.009, MAT.negro, MAT.polido, x, z); ponte.rubi(x, z, Y.ponte + 0.002, 0.034, seg(26)); }
    ponte.rubi(0, 0, Y.ponte + 0.002, 0.056, seg(34));
  }
  // garras: nascem no lóbulo da chapa, sobem em curva e prendem a esfera por seis rubis
  const garras = new Peca(); {
    const linha: V[] = [[1.165, Y.chapa - 0.01, 0], [1.150, -1.20, 0], [1.095, -1.05, 0], [1.018, -0.90, 0], [0.948, -0.755, 0], [0.906, -0.635, 0], [0.893, -0.545, 0]], N = seg(56), pts: V[] = [];
    for (let i = 0; i <= N; i++) { const u = (i / N) * (linha.length - 1), k = Math.min(linha.length - 2, Math.floor(u)), t = u - k, a = linha[Math.max(0, k - 1)]!, b = linha[k]!, c = linha[k + 1]!, d = linha[Math.min(linha.length - 1, k + 2)]!, h = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t); pts.push([h(0), h(1), 0]); }
    // seção: duas lâminas chanfradas com um sulco de esmalte no meio (x = largura, y = para fora)
    const sec: [number, number, number][] = [[-1, -0.6, MAT.negro], [-1, 0.35, MAT.polido], [-0.72, 1, MAT.escovado], [-0.24, 1, MAT.polido], [-0.17, 0.45, MAT.esmalte], [0.17, 0.45, MAT.polido], [0.24, 1, MAT.escovado], [0.72, 1, MAT.polido], [1, 0.35, MAT.negro], [1, -0.6, MAT.polido], [0.7, -1, MAT.negro], [-0.7, -1, MAT.polido]];
    for (let g = 0; g < GARRAS; g++) {
      const a = anguloGarra(g), R: V = [Math.cos(a), 0, Math.sin(a)], L: V = [-Math.sin(a), 0, Math.cos(a)], anel = (i: number) => { const p = pts[i]!, q = pts[Math.min(N, i + 1)]!, o = pts[Math.max(0, i - 1)]!, u = i / N, tx = q[0] - o[0], ty = q[1] - o[1], l = Math.hypot(tx, ty), nx = ty / l, ny = -tx / l, w = 0.062 - 0.030 * u + 0.018 * Math.exp(-u * 9), e = 0.030 - 0.012 * u, f = Math.min(1, (1 - u) * 9 + 0.35); return sec.map(([s, k]) => { const r = p[0] + nx * k * e * f, y = p[1] + ny * k * e * f; return [R[0] * r + L[0] * s * w * f, y, R[2] * r + L[2] * s * w * f] as V; }); };
      let ant = anel(0); for (let i = 1; i <= N; i++) { const at = anel(i); for (let k = 0; k < sec.length; k++) { const j = (k + 1) % sec.length; garras.face(ant[j]!, ant[k]!, at[k]!, at[j]!, sec[k]![2]); } ant = at; }
      // ponta arredondada e a pastilha de rubi que toca o cristal
      const p = pts[N]!, c: V = [R[0] * (p[0] - 0.010), p[1] - 0.010, R[2] * (p[0] - 0.010)]; const o = garras.v.length / 9; for (let i = 0; i <= 8; i++) for (let k = 0; k <= 12; k++) { const t = (i / 8) * Math.PI, b = (k / 12) * T, n: V = [Math.sin(t) * Math.cos(b), Math.cos(t), Math.sin(t) * Math.sin(b)]; garras.ponto([c[0] + n[0] * 0.024, c[1] + n[1] * 0.024, c[2] + n[2] * 0.024], n, i, k, MAT.rubi); } for (let i = 0; i < 8; i++) for (let k = 0; k < 12; k++) { const q = o + i * 13 + k; garras.ix.push(q, q + 1, q + 13, q + 1, q + 14, q + 13); }
    }
    // colar onde a esfera assenta, com serrilha (vai com as garras: a frente dele passa por cima do cristal)
    garras.torno([[0.600, Y.colar + 0.004], [0.615, Y.colar + 0.018], [0.640, Y.colar + 0.018], [0.655, Y.colar + 0.004]], seg(120), MAT.polido); garras.aro((a) => 0.658 + 0.005 * dente((a * 150) / T), () => 0.602, Y.colar - 0.045, Y.colar + 0.006, 150 * 4, 0.001, MAT.escovado);
    garras.torno([[0.650, Y.colar - 0.045], [0.640, Y.colar - 0.060], [0.605, Y.colar - 0.060]], seg(120), MAT.negro);
    // hastes finas que ligam as garras ao colar
    for (let g = 0; g < GARRAS; g++) { const a = anguloGarra(g), L: [number, number][] = [0, 1, 2, 3, 4, 5].map((k) => { const r = 0.64 + 0.34 * (k / 5); return [r * Math.cos(a), r * Math.sin(a)]; }); garras.barra(L, (u) => 0.030 + 0.030 * Math.pow(Math.abs(u - 0.5) * 2, 2), Y.colar - 0.050, Y.colar - 0.022, 0.005, MAT.polido); }
  }
  return { fixo: fixo.fim(), sol: sol.fim(), planeta: planeta.fim(), ponte: ponte.fim(), garras: garras.fim() };
}
/** Ângulos das peças para um ângulo da ponte. O anel fica parado; as relações de dentes fazem o resto e os dentes sempre se encaixam. */
export function engrenar(ponte: number) {
  const sol = ponte * (1 + DENTES.anel / DENTES.sol), planetas = Array.from({ length: DENTES.planetas }, (_, i) => { const f = ponte + (i / DENTES.planetas) * TAU; return f + Math.PI - Math.PI / DENTES.planeta + ((f - sol) * DENTES.sol) / DENTES.planeta; });
  return { sol, planetas };
}
