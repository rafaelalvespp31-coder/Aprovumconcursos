/**
 * A borda do cristal dobrando a página de verdade: um mapa de deslocamento do formato da peça entra no backdrop-filter. Só o Chromium aceita
 * filtro SVG ali; no iPhone a peça fica com o desfoque e a luz da aresta (dock-gl).
 */
const marcas = () => (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands?.some((b) => b.brand === "Chromium") ?? false;
const NS = "http://www.w3.org/2000/svg"; let defs: SVGSVGElement | null = null, serie = 0; const feitas = new WeakMap<HTMLElement, { f: SVGFilterElement; im: SVGElement; chave: string }>();

/** `banda`: quantos px, a partir da borda, a peça dobra o que está atrás (numa peça redonda com banda igual ao raio, vira uma lente inteira). */
export function dobrar(el: HTMLElement, banda: number) {
  if (typeof document === "undefined" || !marcas() || document.documentElement.hasAttribute("data-leve")) return; const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 40 || h < 40 || w * h > 320000) return; const r = Math.min(w / 2, h / 2, parseFloat(el.style.borderRadius) || h / 2), chave = `${w}x${h}x${Math.round(r)}`;
  let m = feitas.get(el); if (m?.chave === chave) { el.style.setProperty("--dobra", `url(#${m.f.id})`); return; }
  if (!defs) { defs = document.createElementNS(NS, "svg"); defs.setAttribute("aria-hidden", "true"); Object.assign(defs.style, { position: "absolute", width: "0", height: "0" }); document.body.append(defs); }
  if (!m) { const f = document.createElementNS(NS, "filter") as SVGFilterElement, im = document.createElementNS(NS, "feImage"), dm = document.createElementNS(NS, "feDisplacementMap"); f.id = `dobra${serie++}`; for (const [k, v] of [["filterUnits", "userSpaceOnUse"], ["primitiveUnits", "userSpaceOnUse"], ["color-interpolation-filters", "sRGB"]]) f.setAttribute(k!, v!); im.setAttribute("result", "m"); im.setAttribute("preserveAspectRatio", "none"); for (const [k, v] of [["in", "SourceGraphic"], ["in2", "m"], ["scale", "70"], ["xChannelSelector", "R"], ["yChannelSelector", "G"]]) dm.setAttribute(k!, v!); f.append(im, dm); defs.append(f); m = { f, im, chave: "" }; feitas.set(el, m); }
  const W = Math.ceil(w / 2), H = Math.ceil(h / 2), c = document.createElement("canvas"), g = c.getContext("2d"); if (!g) return; c.width = W; c.height = H; const px = g.createImageData(W, H), sd = (x: number, y: number) => { const a = Math.abs(x - w / 2) - w / 2 + r, b = Math.abs(y - h / 2) - h / 2 + r; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r; };
  for (let j = 0, i = 0; j < H; j++) for (let k = 0; k < W; k++, i += 4) { const x = k * 2 + 1, y = j * 2 + 1, d = sd(x, y); let dx = 0, dy = 0; if (d < 1 && d > -banda) { const t = 1 + Math.min(0, d) / banda, q = (1 - Math.sqrt(1 - Math.min(0.999, t * t))) * 127; dx = (sd(x + 1, y) - sd(x - 1, y)) / 2 * q; dy = (sd(x, y + 1) - sd(x, y - 1)) / 2 * q; } px.data[i] = 128 - dx; px.data[i + 1] = 128 - dy; px.data[i + 2] = 128; px.data[i + 3] = 255; }
  g.putImageData(px, 0, 0); for (const n of [m.f, m.im]) { n.setAttribute("x", "0"); n.setAttribute("y", "0"); n.setAttribute("width", String(w)); n.setAttribute("height", String(h)); } m.im.setAttribute("href", c.toDataURL()); m.chave = chave; el.style.setProperty("--dobra", `url(#${m.f.id})`);
}
