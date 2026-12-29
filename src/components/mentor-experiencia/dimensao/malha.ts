/** Uma fita da trama: (posição ao longo da volta 0..1, x e y da seção). A curva, o trançado e o giro em 4D nascem no shader. */
export function malhaFita(passos: number, lados: number) {
  const v: number[] = [], ix: number[] = [];
  for (let i = 0; i <= passos; i++) for (let k = 0; k < lados; k++) { const a = ((k + 0.5) / lados) * Math.PI * 2, q = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 0.62); v.push(i / passos, q(Math.cos(a)), q(Math.sin(a))); }
  for (let i = 0; i < passos; i++) for (let k = 0; k < lados; k++) { const a = i * lados + k, b = i * lados + ((k + 1) % lados); ix.push(a, a + lados, b, b, a + lados, b + lados); }
  return { v: new Float32Array(v), ix: new Uint32Array(ix) };
}

/** Onde cada material do prato começa, em raios da esfera. */
export const PRATO = { espelho: 0.985, friso: 1.02, escala: 1.15, filete: 1.162, borda: 1.25 } as const;
/** Perfil torneado do prato (raio, altura), do centro para fora: espelho de laca, friso cromado, escala gravada, filete vermelho, chanfro e lateral serrilhada. */
const PERFIL: [number, number][] = [[0, 0], [0.5, 0], [0.985, 0], [0.988, 0.010], [0.996, 0.017], [1.008, 0.017], [1.016, 0.010], [1.02, 0], [1.022, -0.006], [1.15, -0.006], [1.152, -0.013], [1.160, -0.013], [1.162, -0.004], [1.198, -0.004], [1.222, -0.012], [1.232, -0.026], [1.234, -0.040], [1.222, -0.047], [1.222, -0.056], [1.240, -0.062], [1.248, -0.072], [1.248, -0.118], [1.240, -0.128], [1.19, -0.134]];
export function malhaPrato(gomos: number) {
  const v: number[] = [], ix: number[] = [];
  // cada trecho do perfil tem a própria normal: as quinas ficam vivas, como peça usinada
  for (let i = 0; i < PERFIL.length - 1; i++) {
    const [r0, y0] = PERFIL[i]!, [r1, y1] = PERFIL[i + 1]!, l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = -(y1 - y0) / l, ny = (r1 - r0) / l, o = v.length / 5;
    for (let k = 0; k <= gomos; k++) { const a = (k / gomos) * Math.PI * 2; v.push(r0, y0, a, nr, ny, r1, y1, a, nr, ny); }
    for (let k = 0; k < gomos; k++) { const a = o + k * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
  return { v: new Float32Array(v), ix: new Uint32Array(ix) };
}
/** O núcleo: um toro liso por dentro da trama. */
export function malhaNucleo(voltas: number, lados: number) {
  const v: number[] = [], ix: number[] = []; for (let i = 0; i <= voltas; i++) for (let k = 0; k <= lados; k++) v.push((i / voltas) * Math.PI * 2, (k / lados) * Math.PI * 2);
  for (let i = 0; i < voltas; i++) for (let k = 0; k < lados; k++) { const a = i * (lados + 1) + k, b = a + lados + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  return { v: new Float32Array(v), ix: new Uint32Array(ix) };
}
