/**
 * Geometria do "palco" da esfera (em unidades de arte): a tela WebGL cobre a esfera, a plataforma e as órbitas.
 * Usada pelo HTML (posição da tela) e pelo WebGL (câmera), para os dois ficarem sempre alinhados.
 */
export const ELEV = (12 * Math.PI) / 180;
type Caixa = { x: number; y: number; w: number };

export function palco(e: Caixa, p: Caixa) {
  const r = e.w * 0.49;
  const cx = e.x + e.w / 2;
  const cy = e.y + (e.w * 436) / 444 / 2;
  const rp = p.w * 0.385;
  const queda = r * 1.48; // distância vertical (mundo) do centro da esfera ao topo da plataforma
  const cyP = cy + queda * Math.cos(ELEV);
  const meia = Math.max(rp, r * 1.6) * 1.06;
  const y0 = cy - r * 1.48;
  const y1 = cyP + rp * Math.sin(ELEV) + rp * 0.1 + 24;
  return { r, cx, cy, rp, queda, reg: { x: cx - meia, y: y0, w: meia * 2, h: y1 - y0 } };
}
export type Palco = ReturnType<typeof palco>;
