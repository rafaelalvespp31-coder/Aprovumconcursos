/** Molas físicas independentes, interrompíveis a qualquer instante (mantêm a velocidade ao trocar de alvo). */
export type Mola = { x: number; v: number; alvo: number; k: number; c: number };
export const mola = (x: number, k = 230, c = 23): Mola => ({ x, v: 0, alvo: x, k, c });

export function motor<T extends Record<string, Mola>>(molas: T, pinta: (m: T) => void) {
  let raf = 0, antes = 0, sobra = 0;
  const lista = Object.values(molas);
  const H = 1 / 240;
  const passo = (agora: number) => {
    sobra += Math.min(0.05, (agora - antes) / 1000); antes = agora;
    while (sobra >= H) { sobra -= H; for (const m of lista) { m.v += (m.k * (m.alvo - m.x) - m.c * m.v) * H; m.x += m.v * H; } }
    // alvo 0..1 repousa em 0,001; medidas em pixels repousam em 0,05
    const viva = lista.some((m) => { const e = Math.abs(m.alvo) > 4 || Math.abs(m.x) > 4 ? 0.05 : 0.001; return Math.abs(m.alvo - m.x) > e || Math.abs(m.v) > e * 12; });
    if (!viva) for (const m of lista) { m.x = m.alvo; m.v = 0; }
    pinta(molas);
    raf = viva ? requestAnimationFrame(passo) : 0;
  };
  return {
    acorda() { if (!raf) { antes = performance.now(); sobra = 0; raf = requestAnimationFrame(passo); } },
    pousa() { cancelAnimationFrame(raf); raf = 0; for (const m of lista) { m.x = m.alvo; m.v = 0; } pinta(molas); },
    para() { cancelAnimationFrame(raf); raf = 0; },
  };
}
