/**
 * Lente do vidro líquido: um mapa de deslocamento do tamanho da peça, usado em backdrop-filter, faz a borda
 * dobrar a imagem de trás como vidro grosso. Só o Chromium aceita filtro SVG em backdrop-filter; nos demais
 * (iPhone, Firefox) fica o vidro em CSS: desfoque, saturação e reflexos de borda. Fica ligada no modo leve: é uma peça só, pequena.
 */
const FAIXA = 20; // px de borda que refratam

export function ligarLente(el: HTMLElement, filtro: SVGFilterElement): (() => void) | undefined {
  const marcas = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands;
  if (!marcas?.some((b) => b.brand === "Chromium")) return undefined;
  const imagem = filtro.querySelector("feImage");
  const tela = document.createElement("canvas");
  const ctx = tela.getContext("2d");
  if (!imagem || !ctx) return undefined;
  let espera = 0;

  const montar = () => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (w < 40 || h < 20) return;
    const raio = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    const faixa = Math.min(FAIXA, h / 2.4);
    tela.width = w; tela.height = h;
    const px = ctx.createImageData(w, h);
    for (let y = 0, i = 0; y < h; y++) {
      for (let x = 0; x < w; x++, i += 4) {
        // distância até a borda do retângulo arredondado e direção para fora dela
        const cx = x + 0.5 - w / 2, cy = y + 0.5 - h / 2;
        const qx = Math.abs(cx) - (w / 2 - raio), qy = Math.abs(cy) - (h / 2 - raio);
        let nx = 0, ny = 0, d: number;
        if (qx > 0 && qy > 0) { const m = Math.hypot(qx, qy) || 1; d = raio - m; nx = qx / m; ny = qy / m; }
        else if (qx > qy) { d = raio - qx; nx = 1; }
        else { d = raio - qy; ny = 1; }
        const f = d < faixa ? (1 - Math.max(0, d) / faixa) ** 2 : 0;
        px.data[i] = 128 - Math.sign(cx) * nx * f * 127;
        px.data[i + 1] = 128 - Math.sign(cy) * ny * f * 127;
        px.data[i + 2] = 128;
        px.data[i + 3] = 255;
      }
    }
    ctx.putImageData(px, 0, 0);
    for (const alvo of [filtro, imagem]) {
      alvo.setAttribute("x", "0"); alvo.setAttribute("y", "0");
      alvo.setAttribute("width", String(w)); alvo.setAttribute("height", String(h));
    }
    imagem.setAttribute("href", tela.toDataURL());
    el.style.setProperty("--lente", `url(#${filtro.id})`);
  };
  // a barra muda de altura ao encolher: refaz a lente só quando o tamanho assenta
  const agendar = () => { window.clearTimeout(espera); espera = window.setTimeout(montar, 120); };
  const ro = new ResizeObserver(agendar);
  ro.observe(el);
  return () => { ro.disconnect(); window.clearTimeout(espera); el.style.removeProperty("--lente"); };
}

const COR = /rgba?\([^)]+\)/g;
const lum = (r: number, g: number, b: number) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

/** Luminosidade (0 a 1) do que está pintado atrás de um ponto da tela, ignorando a própria barra. */
function fundoEm(x: number, y: number, barra: HTMLElement): number {
  let falta = 1, soma = 0;
  for (const el of document.elementsFromPoint(x, y)) {
    if (barra.contains(el)) continue;
    const estilo = getComputedStyle(el);
    // degradê pinta por cima da cor de fundo: vale a média das cores dele
    const cores = estilo.backgroundImage.startsWith("linear-gradient") ? estilo.backgroundImage.match(COR) : null;
    for (const lista of [cores, estilo.backgroundColor.match(COR)]) {
      if (!lista?.length) continue;
      let l = 0, a = 0;
      for (const c of lista) {
        const [r = 0, g = 0, az = 0, alfa = 1] = c.match(/[\d.]+/g)!.map(Number);
        l += lum(r, g, az) * alfa; a += alfa;
      }
      if (!a) continue;
      const opaco = a / lista.length;
      soma += falta * opaco * (l / a);
      falta *= 1 - opaco;
    }
    if (falta < 0.05) return soma;
  }
  return soma + falta * (document.documentElement.dataset.tema === "escuro" ? 0.07 : 1);
}

/** Marca data-tom="escuro" na barra e em cada botão que está sobre fundo escuro (com folga, para não piscar na divisa). */
export function ligarTom(barra: HTMLElement): () => void {
  let espera = 0;
  const marcar = (el: HTMLElement, l: number) => {
    const escuro = el.dataset.tom === "escuro";
    if (escuro ? l > 0.56 : l < 0.42) { if (escuro) delete el.dataset.tom; else el.dataset.tom = "escuro"; }
  };
  const ler = () => {
    espera = 0;
    const botoes = [...barra.querySelectorAll<HTMLElement>(".at-cartao:not(.at-mentor)")];
    const luzes = botoes.map((b) => {
      const r = b.getBoundingClientRect();
      if (!r.width) return 1;
      let l = 0;
      for (const fx of [0.25, 0.75]) for (const fy of [0.28, 0.72]) l += fundoEm(r.left + r.width * fx, r.top + r.height * fy, barra);
      return l / 4;
    });
    botoes.forEach((b, i) => marcar(b, luzes[i]!));
    if (luzes.length) marcar(barra, luzes.reduce((s, l) => s + l, 0) / luzes.length);
  };
  const pedir = () => { if (!espera) espera = window.setTimeout(ler, 90); };
  pedir();
  window.addEventListener("scroll", pedir, { passive: true });
  window.addEventListener("resize", pedir);
  const mo = new MutationObserver(pedir);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema", "data-st-compacta"] });
  return () => { window.clearTimeout(espera); window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); mo.disconnect(); };
}
