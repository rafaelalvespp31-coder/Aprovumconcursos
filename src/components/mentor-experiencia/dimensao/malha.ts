/** A folha: uma grade polar (raio, ângulo) com mais anéis onde ela se dobra. A forma nasce no shader; aqui só existe a trama. */
export function malhaFolha(aneis: number, gomos: number) {
  const v = new Float32Array((aneis + 1) * gomos * 2), ix = new Uint32Array(aneis * gomos * 6);
  for (let i = 0, n = 0; i <= aneis; i++) for (let j = 0; j < gomos; j++) { v[n++] = Math.pow(i / aneis, 0.85); v[n++] = (j / gomos) * Math.PI * 2; }
  for (let i = 0, n = 0; i < aneis; i++) for (let j = 0; j < gomos; j++) { const k = (j + 1) % gomos, a = i * gomos + j, b = i * gomos + k, c = a + gomos, d = b + gomos; ix.set([a, c, b, b, c, d], n); n += 6; }
  return { vertices: v, indices: ix };
}
