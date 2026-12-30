/**
 * O caminho da luz num tubo oco de cristal, como o globo do Mentor: parede grossa e ar por dentro. No corte, o tubo é um círculo de raio 1 com
 * uma cavidade de raio RI; `x` vai de 0 (borda) a 1 (eixo). Para cada x um raio desce do olho e se divide em cada face (refrata, reflete ou
 * reflete por inteiro) até sair. O shader usa a tabela para saber de onde vem a luz que se vê ali: do estúdio ou da página atrás.
 */
export const PASSOS = 256;
export const RI = 0.885;
const N = 1.5;
type V2 = readonly [number, number];
export interface Saida { /** direção de saída: 0 = para o eixo da peça, π/2 = para quem olha */ ang: number; peso: number }
export interface Raio { /** normal na entrada: componente para fora e para quem olha */ nx: number; nz: number; /** fração que atravessa até a página */ passa: number; saidas: Saida[] }

const fresnel = (c: number, n1: number, n2: number) => { const s = (n1 / n2) * Math.sqrt(Math.max(0, 1 - c * c)); if (s >= 1) return 1; const t = Math.sqrt(1 - s * s), a = (n1 * c - n2 * t) / (n1 * c + n2 * t), b = (n1 * t - n2 * c) / (n1 * t + n2 * c); return (a * a + b * b) / 2; };
/** distância até o círculo de raio r, à frente; null se o raio passa longe */
const bate = (p: V2, d: V2, r: number) => { const b = p[0] * d[0] + p[1] * d[1], c = p[0] * p[0] + p[1] * p[1] - r * r, q = b * b - c; if (q < 0) return null; const s = Math.sqrt(q); for (const t of [-b - s, -b + s]) if (t > 1e-6) return t; return null; };

export function tracar(x: number): Raio {
  const s = 1 - x, topo = Math.sqrt(Math.max(0, 1 - s * s)), saidas: Saida[] = []; let passa = 0;
  // coordenadas: a borda fica em -1 e o eixo em 0, então "para dentro" é +
  const pilha: { p: V2; d: V2; vidro: boolean; peso: number; n: number }[] = [];
  /** divide o raio na face de normal `m` (apontando contra ele) */
  const dividir = (p: V2, d: V2, m: V2, de: number, para: number, peso: number, vidro: boolean, n: number) => {
    const c = Math.min(1, -(d[0] * m[0] + d[1] * m[1])), F = fresnel(c, de, para), k = de / para, q = 1 - k * k * (1 - c * c); if (F < 1 && q > 0) { const w = k * c - Math.sqrt(q); pilha.push({ p, d: [k * d[0] + w * m[0], k * d[1] + w * m[1]], vidro: !vidro, peso: peso * (1 - F), n: n + 1 }); }
    return { F, d: [d[0] + 2 * c * m[0], d[1] + 2 * c * m[1]] as V2 };
  };
  dividir([-s, topo], [0, -1], [-s, topo], 1, N, 1, false, 0);
  while (pilha.length) {
    const r = pilha.pop()!; if (r.peso < 0.004 || r.n > 24) continue; const fora = bate(r.p, r.d, 1), dentro = bate(r.p, r.d, RI), raio = Math.hypot(r.p[0], r.p[1]);
    if (!r.vidro && raio > 0.99) { if (r.d[1] < -0.95) passa += r.peso; else saidas.push({ ang: Math.atan2(r.d[1], r.d[0]), peso: r.peso }); continue; }
    const cav = r.vidro ? dentro !== null && (fora === null || dentro < fora) : true, t = cav ? dentro : fora; if (t === null) continue; const p: V2 = [r.p[0] + r.d[0] * t, r.p[1] + r.d[1] * t], l = Math.hypot(p[0], p[1]);
    // normal contra o raio: na cavidade, vista do vidro, aponta para fora; vista do ar, para dentro. Na face de fora, vista do vidro, para dentro
    const sinal = r.vidro && cav ? 1 : -1, m: V2 = [(p[0] / l) * sinal, (p[1] / l) * sinal], v = dividir(p, r.d, m, r.vidro ? N : 1, r.vidro ? 1 : N, r.peso, r.vidro, r.n); pilha.push({ p, d: v.d, vidro: r.vidro, peso: r.peso * v.F, n: r.n + 1 });
  }
  // saídas quase na mesma direção são a mesma luz
  const juntas: Saida[] = []; for (const a of saidas.sort((p, q) => q.peso - p.peso)) { const j = juntas.find((o) => Math.abs(o.ang - a.ang) < 0.16); if (j) j.peso += a.peso; else juntas.push({ ...a }); }
  juntas.sort((a, b) => b.peso - a.peso); return { nx: s, nz: topo, passa, saidas: juntas.slice(0, 3) };
}
/** Tabela para a placa de vídeo, quatro linhas de PASSOS pontos: três saídas (direção em 16 bits, força) e a passagem. */
export function tabela(): Uint8Array {
  const t = new Uint8Array(PASSOS * 4 * 4), b = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 255);
  for (let i = 0; i < PASSOS; i++) {
    const r = tracar((i + 0.5) / PASSOS); for (let l = 0; l < 3; l++) { const q = r.saidas[l], a = Math.round((((q?.ang ?? 0) + Math.PI) / (2 * Math.PI)) * 65535), o = (l * PASSOS + i) * 4; t[o] = a >> 8; t[o + 1] = a & 255; t[o + 2] = b(q?.peso ?? 0); t[o + 3] = 255; }
    t[(3 * PASSOS + i) * 4] = b(r.passa); t[(3 * PASSOS + i) * 4 + 3] = 255;
  }
  return t;
}
