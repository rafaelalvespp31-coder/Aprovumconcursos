/**
 * Lente para Liquid Glass: gera um mapa de deslocamento do tamanho do elemento e o aplica
 * com backdrop-filter: url(). É uma aproximação 2D de refração, não traçado de raios.
 * Validado em Chromium. Nos demais navegadores não faz nada e o CSS mantém o vidro fosco.
 */
const SVG_NS = "http://www.w3.org/2000/svg";
const GLASS_IOR = 1.5;
let nextId = 0;

/** @supports não basta: um navegador pode aceitar url() em backdrop-filter e não desenhá-lo. */
export function supportsLens() {
  const brands = navigator.userAgentData?.brands ?? [];
  return brands.some((b) => b.brand === "Chromium") && CSS.supports("backdrop-filter", "url(#a)");
}

/** Desvio (0–1) a uma fração t do chanfro: 0 = borda externa, 1 = início do centro plano. */
function bend(t) {
  const height = (x) => (1 - (1 - x) ** 4) ** 0.25;
  const x = Math.min(0.999, Math.max(0.02, t));
  const slope = (height(x + 0.001) - height(x - 0.001)) / 0.002;
  const incident = Math.atan(slope);
  const refracted = Math.asin(Math.sin(incident) / GLASS_IOR);
  return Math.tan(incident - refracted) * height(x);
}

/**
 * Mapa RGBA: R desloca em x, G em y, 128 é neutro. O fundo é amostrado mais para dentro na borda.
 * @returns {Uint8ClampedArray<ArrayBuffer>}
 */
export function createLensMap(width, height, radius, bezel) {
  const data = new Uint8ClampedArray(width * height * 4);
  const r = Math.min(radius, width / 2, height / 2);
  const depth = Math.max(1, Math.min(bezel, width / 2, height / 2));
  const table = Array.from({ length: 128 }, (_, i) => bend(i / 127));
  const peak = Math.max(...table);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      // Distância com sinal até a borda do retângulo arredondado e sua normal externa.
      const px = x + 0.5 - width / 2;
      const py = y + 0.5 - height / 2;
      const qx = Math.abs(px) - (width / 2 - r);
      const qy = Math.abs(py) - (height / 2 - r);
      const corner = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const inside = r - corner - Math.min(Math.max(qx, qy), 0);

      let nx = 0;
      let ny = 0;
      if (corner > 0) {
        nx = (Math.max(qx, 0) / corner) * Math.sign(px);
        ny = (Math.max(qy, 0) / corner) * Math.sign(py);
      } else if (qx > qy) nx = Math.sign(px);
      else ny = Math.sign(py);

      const t = Math.max(0, inside) / depth;
      const amount = t >= 1 ? 0 : table[Math.round(t * 127)] / peak;
      const i = (y * width + x) * 4;
      data[i] = 128 - nx * amount * 127;
      data[i + 1] = 128 - ny * amount * 127;
      data[i + 2] = 128;
      data[i + 3] = 255;
    }
  }
  return data;
}

function svg(name, attributes) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/**
 * Liga a lente num elemento .m-glass.m-liquid e acompanha mudanças de tamanho.
 * @param {HTMLElement} element
 * @param {{ bezel?: number, strength?: number, blur?: number }} [options]
 *   bezel: largura do anel que refrata (px); strength: deslocamento, em que o máximo é metade do valor (px) e deve ficar abaixo de bezel; blur: px.
 * @returns {() => void} desfaz tudo; chame no cleanup.
 */
export function attachLens(element, { bezel = 26, strength = 44, blur = 1 } = {}) {
  if (!supportsLens()) return () => {};

  const id = `m-lens-${++nextId}`;
  const root = svg("svg", { width: 0, height: 0, "aria-hidden": "true", focusable: "false" });
  root.style.position = "absolute";
  document.body.append(root);

  let lastKey = "";
  let frame = 0;
  let version = 0;

  const render = () => {
    const width = Math.round(element.offsetWidth);
    const height = Math.round(element.offsetHeight);
    const radius = Number.parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
    const key = `${width}:${height}:${radius}`;
    if (!width || !height || key === lastKey) return;
    lastKey = key;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.putImageData(new ImageData(createLensMap(width, height, radius, bezel), width, height), 0, 0);

    // Id novo a cada mapa: garante que o navegador não reaproveite o filtro anterior.
    const filterId = `${id}-${++version}`;
    const box = { x: 0, y: 0, width, height };
    const filter = svg("filter", {
      id: filterId, ...box, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB",
    });
    filter.append(
      svg("feImage", { href: canvas.toDataURL(), ...box, preserveAspectRatio: "none", result: "map" }),
      svg("feDisplacementMap", { in: "SourceGraphic", in2: "map", scale: strength, xChannelSelector: "R", yChannelSelector: "G" }),
    );
    root.replaceChildren(filter);
    element.style.setProperty("--m-lens", `url(#${filterId})`);
    element.style.setProperty("--m-lens-blur", `${blur}px`);
    element.dataset.lens = "";
  };

  render();
  const observer = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  });
  observer.observe(element);

  return () => {
    observer.disconnect();
    cancelAnimationFrame(frame);
    root.remove();
    delete element.dataset.lens;
    element.style.removeProperty("--m-lens");
    element.style.removeProperty("--m-lens-blur");
  };
}
