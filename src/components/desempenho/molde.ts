import { alturaDe, barrasEm, nivelDe, type Barras, type Quadro, type Leitura } from "@/domain/progress/painel";

/**
 * O molde do vidro: o número e as barras desenhados em 2D viram um campo de distância. Cada ponto guarda também a altura do líquido, o centro
 * da peça a que pertence (o líquido balança em torno dele) e se ela está em foco. O volume é erguido desse molde na placa de vídeo.
 */
export interface Molde { dados: Float32Array; w: number; h: number; barras: Barras | null; /** daqui para baixo são as barras */ corte: number }
const FONTE = '"Mona Sans Variable", system-ui, sans-serif', INF = 1e12;

/** distância exata (Felzenszwalb) em uma dimensão */
function edt(g: Float64Array, o: number, st: number, n: number, f: Float64Array, v: Uint16Array, z: Float64Array) {
  v[0] = 0; z[0] = -INF; z[1] = INF; f[0] = g[o]!;
  for (let q = 1, k = 0, s = 0; q < n; q++) { f[q] = g[o + q * st]!; const q2 = q * q; do { const r = v[k]!; s = (f[q]! - f[r]! + q2 - r * r) / (q - r) / 2; } while (s <= z[k]! && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
  for (let q = 0, k = 0; q < n; q++) { while (z[k + 1]! < q) k++; const r = v[k]!; g[o + q * st] = f[r]! + (q - r) * (q - r); }
}
function campo(a: Uint8ClampedArray, w: number, h: number): Float32Array {
  const fora = new Float64Array(w * h), den = new Float64Array(w * h), m = Math.max(w, h), f = new Float64Array(m), z = new Float64Array(m + 1), v = new Uint16Array(m), out = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) { const x = a[i * 4 + 3]! / 255; if (x <= 0) { fora[i] = INF; } else if (x >= 1) { den[i] = INF; } else { const d = 0.5 - x; fora[i] = d > 0 ? d * d : 0; den[i] = d < 0 ? d * d : 0; } }
  for (const g of [fora, den]) { for (let x = 0; x < w; x++) edt(g, x, w, h, f, v, z); for (let y = 0; y < h; y++) edt(g, y * w, 1, w, f, v, z); }
  for (let i = 0; i < w * h; i++) out[i] = Math.sqrt(fora[i]!) - Math.sqrt(den[i]!);
  // amacia: tira o serrilhado do campo, que apareceria como risco no reflexo
  const t = new Float32Array(w * h); for (let r = 0; r < 4; r++) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; t[i] = (out[y * w + Math.max(0, x - 1)]! + 2 * out[i]! + out[y * w + Math.min(w - 1, x + 1)]!) / 4; } for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; out[i] = (t[Math.max(0, y - 1) * w + x]! + 2 * t[i]! + t[Math.min(h - 1, y + 1) * w + x]!) / 4; } }
  return out;
}

/** `W`×`H` em px do palco; devolve o campo em resolução própria. */
export function moldar(W: number, H: number, leitura: Leitura | null, q: Quadro, foco: number | null, area: { topo: number; base: number; barras: number }): Molde {
  const e = Math.min(1.6, 900 / W), w = Math.round(W * e), h = Math.round(H * e), c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true })!; g.scale(w / W, h / H); g.fillStyle = "#000";
  const tem = q.itens.length > 0, y1 = tem ? area.base - area.barras - 30 : area.base; let nivel = area.base, cx = W / 2;
  if (leitura) {
    // o número ocupa a largura toda; se for curto, quem manda é a altura
    const maxW = Math.min(W - 62, 720), maxH = y1 - area.topo, medir = (t: number) => { g.font = `800 ${t}px ${FONTE}`; const pc = leitura.numero.endsWith("%"), n = pc ? leitura.numero.slice(0, -1) : leitura.numero; (g as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-t * 0.035}px`; const a = g.measureText(n), alt = a.actualBoundingBoxAscent + a.actualBoundingBoxDescent; let lp = 0; if (pc) { g.font = `800 ${t * 0.5}px ${FONTE}`; lp = g.measureText("%").width + t * 0.03; g.font = `800 ${t}px ${FONTE}`; } return { n, pc, l: a.width, alt, desce: a.actualBoundingBoxDescent, lp }; };
    let t = 400, m = medir(t); t *= Math.min(maxW / (m.l + m.lp), maxH / m.alt); m = medir(t); const x = (W - m.l - m.lp) / 2, yb = area.topo + (maxH + m.alt) / 2 - m.desce, topo = yb + m.desce - m.alt; g.fillText(m.n, x, yb);
    if (m.pc) { g.font = `800 ${t * 0.5}px ${FONTE}`; const p = g.measureText("%"); g.fillText("%", x + m.l + t * 0.03, topo + p.actualBoundingBoxAscent); }
    nivel = yb + m.desce - m.alt * nivelDe(leitura.certas, leitura.total); if (leitura.certas === leitura.total) nivel = topo - 40; if (!leitura.certas) nivel = yb + 60; cx = W / 2;
  }
  const b = tem ? barrasEm(W, q.itens.length, foco ?? 0) : null, max = Math.max(1, ...q.itens.map((i) => i.total)), niveis: number[] = [];
  if (b) for (let k = 0; k < b.n; k++) { const it = q.itens[b.de + k]!, a = alturaDe(it.total, max, q.porQuantidade) * area.barras, x = b.x + k * b.passo, r = Math.min(b.largura / 2, 13); if (a > 0) { const alt = Math.max(a, b.largura); g.beginPath(); g.roundRect(x, area.base - alt, b.largura, alt, r); g.fill(); niveis.push(it.certas === 0 ? area.base + 60 : it.certas === it.total ? area.base - alt - 40 : area.base - alt * nivelDe(it.certas, it.total)); } else niveis.push(area.base + 60); }
  const sd = campo(g.getImageData(0, 0, w, h).data, w, h), dados = new Float32Array(w * h * 4), corte = tem ? area.base - area.barras - 15 : H + 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, Y = (y + 0.5) * (H / h), X = (x + 0.5) * (W / w); let nv = nivel, c0 = cx, f = 1;
    if (b && Y > corte) { const k = Math.max(0, Math.min(b.n - 1, Math.floor((X - b.x + (b.passo - b.largura) / 2) / b.passo))); nv = niveis[k]!; c0 = b.x + k * b.passo + b.largura / 2; f = foco === null || foco === b.de + k ? 1 : 0; }
    dados[i * 4] = Math.max(-34, Math.min(34, sd[i]! * (W / w))); dados[i * 4 + 1] = nv; dados[i * 4 + 2] = c0; dados[i * 4 + 3] = f;
  }
  return { dados, w, h, barras: b, corte };
}
