/** Câmera orbital do mundo 3D em CSS: alvo (t), escala em log (s = perspectiva ÷ distância), ângulos (r) e deslocamento de lente (o, fração da tela). */
export type Camera = { ls: number; rx: number; ry: number; rz: number; tx: number; ty: number; tz: number; ox: number; oy: number };
export type Ponto = { x: number; y: number; z: number };
const RAD = Math.PI / 180;

export function aplicar(lente: HTMLElement, mundo: HTMLElement, c: Camera, P: number, W: number, H: number) {
  const s = Math.exp(c.ls);
  lente.style.transform = `translate3d(${(c.ox * W).toFixed(2)}px,${(c.oy * H).toFixed(2)}px,0)`;
  mundo.style.transform = `translateZ(${(P - P / s).toFixed(2)}px) rotateX(${c.rx.toFixed(3)}deg) rotateY(${c.ry.toFixed(3)}deg) rotateZ(${c.rz.toFixed(3)}deg) translate3d(${(-c.tx).toFixed(2)}px,${(-c.ty).toFixed(2)}px,${(-c.tz).toFixed(2)}px)`;
}

/** Projeta um ponto do mundo na tela (mesma conta do CSS), para a esfera andar presa à cena sem fazer parte dela. */
export function projetar(p: Ponto, c: Camera, P: number, W: number, H: number) {
  let x = p.x - c.tx, y = p.y - c.ty, z = p.z - c.tz;
  const a = c.rz * RAD, b = c.ry * RAD, g = c.rx * RAD;
  [x, y] = [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
  [y, z] = [y * Math.cos(g) - z * Math.sin(g), y * Math.sin(g) + z * Math.cos(g)];
  z += P - P / Math.exp(c.ls);
  const k = P / Math.max(P - z, 1);
  return { x: W / 2 + c.ox * W + x * k, y: H / 2 + c.oy * H + y * k, k };
}
