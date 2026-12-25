/**
 * Os objetos da estante viram uns nos outros. Cada passagem tem 11 formas intermediárias de volume real (campo de distância das duas peças,
 * com a frente de transformação subindo da prateleira), então a posição da lente escolhe a forma: parar o dedo no meio para a peça no meio.
 */
const FORMAS = 11, L = 720, A = 734;
export interface Morfo { pinta: (p: number) => void; carrega: (perto: number) => void }

export function montarMorfo(tela: HTMLCanvasElement, ids: string[]): Morfo {
  const g = tela.getContext("2d"), fotos = new Map<string, HTMLImageElement>(); let ultimo = "", p = 0, pedido = false;
  tela.width = L; tela.height = A;
  const busca = (src: string, leve = false) => {
    let i = fotos.get(src); if (i) return i;
    i = new Image(); i.decoding = "async"; if (leve) i.fetchPriority = "low"; i.src = src; fotos.set(src, i); i.onload = () => { ultimo = ""; pinta(p); }; return i;
  };
  const peca = (k: number) => `/menu/estante/${ids[k]}.webp`, forma = (k: number, i: number) => `/menu/morfo/${ids[k]}-${ids[k + 1]}-${i}.webp`;
  const serve = (src: string) => { const i = fotos.get(src); return i?.complete && i.naturalWidth ? i : null; };
  function pinta(q: number) {
    p = Math.max(0, Math.min(ids.length - 1, q)); if (!g) return;
    const k = Math.min(ids.length - 2, Math.floor(p)), f = p - k, i = Math.round(f * (FORMAS + 1));
    const src = f < 0.03 || i === 0 ? peca(k) : f > 0.97 || i > FORMAS ? peca(k + 1) : forma(k, i); if (src === ultimo) return;
    const im = serve(src) ?? serve(f < 0.5 ? peca(k) : peca(k + 1)); if (!im) return; if (im === fotos.get(src)) ultimo = src;
    g.clearRect(0, 0, L, A); g.drawImage(im, 0, 0, L, A);
  }
  return {
    pinta,
    /** Primeiro a peça da página, depois as outras e as passagens, das mais próximas às mais distantes. */
    carrega: (perto) => {
      busca(peca(perto)); if (pedido) return; pedido = true;
      const ordem = ids.map((_, k) => k).sort((a, b) => Math.abs(a - perto) - Math.abs(b - perto)); for (const k of ordem) busca(peca(k), true);
      let n = 0; const passagens = ids.slice(1).map((_, k) => k).sort((a, b) => Math.abs(a + 0.5 - perto) - Math.abs(b + 0.5 - perto)), leva = () => { const k = passagens[n++]; if (k === undefined) return; const l = Array.from({ length: FORMAS }, (_, i) => busca(forma(k, i + 1), n > 2)); void Promise.allSettled(l.map((i) => i.decode())).then(leva); }; leva();
    },
  };
}
