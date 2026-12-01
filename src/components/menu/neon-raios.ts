/** Raios elétricos do botão central do menu: caminhos SVG gerados uma vez (semente fixa), sem custo em tempo de execução. viewBox 200×200, centro (100,100). */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

/** Raio que corre pela borda do anel, de a0 a a1 (graus), oscilando em torno do raio rm. */
function arco(r: () => number, a0: number, a1: number, rm: number, amp: number, passos: number): string {
  let d = "";
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const a = ((a0 + (a1 - a0) * t) * Math.PI) / 180;
    const rr = rm + (i === 0 || i === passos ? 0 : (r() - 0.5) * 2 * amp);
    d += `${i === 0 ? "M" : "L"}${(100 + Math.cos(a) * rr).toFixed(1)} ${(100 + Math.sin(a) * rr).toFixed(1)} `;
  }
  return d.trim();
}

/** Raio que sai do anel em direção ao centro (ramificação), em zigue-zague. */
function ramo(r: () => number, ang: number, r0: number, r1: number, passos: number): string {
  const a = (ang * Math.PI) / 180;
  let d = "";
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const rr = r0 + (r1 - r0) * t;
    const lado = i === 0 ? 0 : (r() - 0.5) * 9 * (1 - t * 0.4);
    const x = 100 + Math.cos(a) * rr - Math.sin(a) * lado;
    const y = 100 + Math.sin(a) * rr + Math.cos(a) * lado;
    d += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
  }
  return d.trim();
}

export const RAIOS: string[] = (() => {
  const r = rng(20260601);
  const out: string[] = [];
  const bases = [8, 62, 118, 176, 232, 290];
  bases.forEach((b, i) => {
    out.push(arco(r, b, b + 46 + r() * 22, 76, 3.6, 11 + (i % 3)));
    out.push(ramo(r, b + 20 + r() * 18, 83, 71.5 + r() * 2, 4));
  });
  return out;
})();
