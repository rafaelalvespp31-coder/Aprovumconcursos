/**
 * Refração da borda (só Chromium: é o único que aceita filtro SVG dentro do backdrop-filter; Safari e Firefox usam o anel em CSS).
 * Mapa de deslocamento de um retângulo arredondado: perto da quina o raio de luz entorta para dentro, no centro passa reto.
 */
export const aceitaLente = () => /Chrome\/|Edg\//.test(navigator.userAgent) && CSS.supports("backdrop-filter", "url(#a)");
const cache = new Map<string, { mapa: string; mascara: string }>();

export function mapaLente(w: number, h: number, r: number, borda: number) {
  const chave = `${w}|${h}|${r}`, pronto = cache.get(chave);
  if (pronto) return pronto;
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const cx = cv.getContext("2d");
  if (!cx) return null;
  const im = cx.createImageData(w, h), ma = cx.createImageData(w, h);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2;
    const qx = Math.max(0, Math.abs(px) - (w / 2 - r)), qy = Math.max(0, Math.abs(py) - (h / 2 - r));
    const l = Math.hypot(qx, qy), dentro = r - l; // distância até a borda
    const t = Math.max(0, Math.min(1, 1 - dentro / borda)), f = 1 - Math.sqrt(1 - t * t); // perfil de quarto de círculo (Snell simplificado)
    const nx = l ? (Math.sign(px) * qx) / l : 0, ny = l ? (Math.sign(py) * qy) / l : 0;
    im.data[i] = 128 - nx * f * 127; im.data[i + 1] = 128 - ny * f * 127; im.data[i + 2] = 128; im.data[i + 3] = 255;
    ma.data[i + 3] = 255 * Math.min(1, t * t * 2.2); // a lente se dissolve para o centro, sem degrau
  }
  cx.putImageData(im, 0, 0);
  const mapa = cv.toDataURL("image/png");
  cx.putImageData(ma, 0, 0);
  const par = { mapa, mascara: cv.toDataURL("image/png") };
  cache.set(chave, par);
  return par;
}
