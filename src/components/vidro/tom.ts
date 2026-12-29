const COR = /rgba?\([^)]+\)/g;
const lum = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const N = 12, grades = new WeakMap<Element, { t: number; v: Float32Array | null }>();

/** Luminosidade de uma imagem (ou canvas) da própria página, numa grade pequena; imagens de fora não podem ser lidas. */
function grade(el: HTMLImageElement | HTMLCanvasElement): Float32Array | null {
  const g = grades.get(el), agora = performance.now(); if (g && (el instanceof HTMLImageElement || agora - g.t < 1500)) return g.v;
  let v: Float32Array | null = null;
  try {
    if (el instanceof HTMLImageElement && !el.complete) return null;
    const c = document.createElement("canvas"); c.width = c.height = N; const x = c.getContext("2d", { willReadFrequently: true })!; x.drawImage(el, 0, 0, N, N); const d = x.getImageData(0, 0, N, N).data; v = new Float32Array(N * N * 2);
    for (let i = 0; i < N * N; i++) { v[i * 2] = lum(d[i * 4]!, d[i * 4 + 1]!, d[i * 4 + 2]!); v[i * 2 + 1] = d[i * 4 + 3]! / 255; }
  } catch { v = null; }
  grades.set(el, { t: agora, v }); return v;
}

/** Luminosidade (0 a 1) do que está pintado atrás de um ponto da tela, ignorando a própria barra. */
function fundoEm(x: number, y: number, barra: HTMLElement): number {
  let falta = 1, soma = 0;
  for (const el of document.elementsFromPoint(x, y)) {
    if (barra.contains(el) || el.closest(".mentor-flut")) continue;
    if (el instanceof HTMLImageElement || el instanceof HTMLCanvasElement) {
      const g = grade(el), r = el.getBoundingClientRect(), i = (Math.min(N - 1, Math.max(0, Math.floor(((y - r.top) / r.height) * N))) * N + Math.min(N - 1, Math.max(0, Math.floor(((x - r.left) / r.width) * N)))) * 2;
      if (g) { soma += falta * g[i + 1]! * g[i]!; falta *= 1 - g[i + 1]!; }
    }
    const estilo = getComputedStyle(el);
    // degradê pinta por cima da cor de fundo: vale a média das cores dele
    const cores = estilo.backgroundImage.startsWith("linear-gradient") ? estilo.backgroundImage.match(COR) : null;
    for (const lista of [cores, estilo.backgroundColor.match(COR)]) {
      if (!lista?.length) continue;
      let l = 0, a = 0;
      for (const c of lista) { const [r = 0, g = 0, az = 0, alfa = 1] = c.match(/[\d.]+/g)!.map(Number); l += lum(r, g, az) * alfa; a += alfa; }
      if (!a) continue;
      const opaco = a / lista.length; soma += falta * opaco * (l / a); falta *= 1 - opaco;
    }
    if (falta < 0.05) return soma;
  }
  return soma + falta * (document.documentElement.dataset.tema === "escuro" ? 0.07 : 1);
}

/** Marca data-tom="escuro" no contêiner do vidro quando o fundo atrás dele é escuro (com folga, para não piscar na divisa). */
export function ligarTom(barra: HTMLElement): () => void {
  let espera = 0;
  const ler = () => {
    espera = 0; const r = barra.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    let l = 0, n = 0; for (const fx of [0.06, 0.2, 0.36, 0.64, 0.8, 0.94]) for (const fy of [0.25, 0.75]) { l += fundoEm(r.left + r.width * fx, Math.min(innerHeight - 1, r.top + r.height * fy), barra); n++; }
    const escuro = barra.dataset.tom === "escuro"; l /= n; if (escuro ? l > 0.6 : l < 0.5) { if (escuro) delete barra.dataset.tom; else barra.dataset.tom = "escuro"; }
  };
  const pedir = () => { if (!espera) espera = window.setTimeout(ler, 110); };
  pedir(); const depois = [600, 1800].map((t) => window.setTimeout(pedir, t));
  window.addEventListener("scroll", pedir, { passive: true }); window.addEventListener("resize", pedir);
  const mo = new MutationObserver(pedir); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-st-compacta"] });
  return () => { clearTimeout(espera); depois.forEach(clearTimeout); window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); mo.disconnect(); };
}
