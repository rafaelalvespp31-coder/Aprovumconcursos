type P = readonly [number, number];
const cruz = (a: P, b: P, c: P) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
/** Triangulação por orelhas, para contornos simples de poucos pontos (a marca). */
export const ShapeUtils = {
  area: (p: readonly P[]) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]!; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2,
  triangulos(p: readonly P[]): [number, number, number][] {
    const ix = p.map((_, i) => i), t: [number, number, number][] = []; let volta = 0;
    while (ix.length > 3 && volta < ix.length) {
      let achou = false;
      for (let i = 0; i < ix.length; i++) {
        const a = ix[(i + ix.length - 1) % ix.length]!, b = ix[i]!, c = ix[(i + 1) % ix.length]!; if (cruz(p[a]!, p[b]!, p[c]!) <= 1e-9) continue;
        if (ix.some((k) => k !== a && k !== b && k !== c && cruz(p[a]!, p[b]!, p[k]!) >= 0 && cruz(p[b]!, p[c]!, p[k]!) >= 0 && cruz(p[c]!, p[a]!, p[k]!) >= 0)) continue;
        t.push([a, b, c]); ix.splice(i, 1); achou = true; break;
      }
      if (!achou) { ix.push(ix.shift()!); volta++; } else volta = 0;
    }
    if (ix.length === 3) t.push([ix[0]!, ix[1]!, ix[2]!]); return t;
  },
};
