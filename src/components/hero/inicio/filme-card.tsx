"use client";

import { useEffect, useRef } from "react";

/**
 * O filme dentro de um card da página inicial: quadros renderizados em 3D, desenhados num canvas. Quem move é o aluno: a rolagem leva a cena, o dedo ou
 * o ponteiro mexem nela e o toque dispara (a sirene gira, a torre se abre, as folhas viram). Parado, nada anda nem gasta bateria.
 */
export interface Filme { pasta: string; quadros: number; w: number; h: number; /** a sirene dá voltas; os outros vão e voltam */ volta?: boolean; /** quadro do cartaz */ cartaz: number }
const url = (f: { pasta: string }, i: number) => `/inicio/filme/${f.pasta}/${String(i).padStart(2, "0")}.webp`;

export function FilmeCard({ filme }: { filme: Filme }) {
  const tela = useRef<HTMLCanvasElement>(null), { pasta, quadros: N, volta, w, h, cartaz } = filme;
  useEffect(() => {
    const cv = tela.current!, card = cv.closest<HTMLElement>(".in-cel")!, g = cv.getContext("2d"), html = document.documentElement; if (!g || matchMedia("(prefers-reduced-motion: reduce)").matches || html.hasAttribute("data-leve")) return;
    const f = { pasta }; let fotos: (HTMLImageElement | null)[] = [], perto = false, vivo = true, raf = 0, ant = 0, pos = 0, vel = 0, extra = 0, embalo = 0, dedo = 0, aperta = false, sobre = false, rolagem = 0, pintado = -1, pagina = -1, incX = 0, incY = 0, alvoX = 0, alvoY = 0;
    const carregar = () => { if (fotos.length) return; fotos = Array.from({ length: N }, () => null); for (let i = 0; i < N; i++) { const im = new Image(), lote = fotos; im.decoding = "async"; im.src = url(f, i); im.decode().then(() => { if (vivo && fotos === lote) { lote[i] = im; acordar(); } }, () => {}); } };
    const medir = () => { const b = card.getBoundingClientRect(), h = innerHeight; rolagem = Math.min(1, Math.max(0, (h - b.top) / (h + b.height))); const p = card.querySelector<HTMLElement>("[data-pagina]"); pagina = p ? Number(p.dataset.pagina) : -1; };
    const pintar = () => {
      const p = volta ? ((pos % N) + N) % N : Math.min(N - 1, Math.max(0, pos)); if (Math.abs(p - pintado) < 0.015) return; const a = Math.floor(p), b = volta ? (a + 1) % N : Math.min(N - 1, a + 1), x = fotos[a], y = fotos[b]; if (!x || !y) return;
      if (cv.width !== x.naturalWidth) { cv.width = x.naturalWidth; cv.height = x.naturalHeight; } g.globalAlpha = 1; g.drawImage(x, 0, 0); if (p - a > 0.02) { g.globalAlpha = p - a; g.drawImage(y, 0, 0); } pintado = p; cv.dataset.on = "";
      if (volta) card.style.setProperty("--luz", Math.pow(Math.abs(Math.cos((p / N) * Math.PI)), 5).toFixed(2)); // o feixe passa pelo título quando aponta para quem olha
    };
    const passo = (t: number) => {
      raf = 0; const dt = Math.min(0.05, ant ? (t - ant) / 1000 : 0.016); ant = t;
      if (volta) { const quer = aperta ? 26 : sobre ? 9 : 0; embalo += (quer - embalo) * (1 - Math.exp(-dt * (quer ? 6 : 1.7))); extra += embalo * dt; }
      // o livro da aula abre até a página em que o aluno parou; tocar folheia mais um pouco
      const alvo = pagina >= 0 ? Math.round(Math.min(N - 1, Math.max(0, pagina * (N - 1) * Math.min(1, rolagem * 2.1) + dedo * 2 + (aperta ? 7 : sobre ? 2 : 0)))) : volta ? 2 + rolagem * N * 1.5 + extra + dedo * 3 : aperta ? N - 1 : Math.round(Math.min(N - 1, Math.max(0, (rolagem - 0.16) * 1.75 * (N - 5) + dedo * 6 + (sobre ? 2 : 0)))); // os livros param num quadro inteiro: as lombadas ficam nítidas
      vel += ((alvo - pos) * (aperta && !volta ? 90 : 46) - vel * (volta ? 13.6 : 11)) * dt; pos += vel * dt; incX += (alvoX - incX) * (1 - Math.exp(-dt * 9)); incY += (alvoY - incY) * (1 - Math.exp(-dt * 9));
      pintar(); card.style.setProperty("--ry", `${incX.toFixed(2)}deg`); card.style.setProperty("--rx", `${incY.toFixed(2)}deg`);
      if (perto && !document.hidden && (Math.abs(alvo - pos) > 0.01 || Math.abs(vel) > 0.02 || embalo > 0.05 || Math.abs(alvoX - incX) + Math.abs(alvoY - incY) > 0.02)) raf = requestAnimationFrame(passo); else ant = 0;
    };
    const acordar = () => { if (vivo && perto && !raf) raf = requestAnimationFrame(passo); };
    const io = new IntersectionObserver((es) => { perto = es[es.length - 1]!.isIntersecting; if (perto) { carregar(); medir(); acordar(); } else { fotos = []; pintado = -1; } }, { rootMargin: "60% 0px" }); io.observe(card); // longe da tela, os quadros saem da memória
    const rolar = () => { if (perto) { medir(); acordar(); } };
    const mover = (e: PointerEvent) => { const b = card.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5; dedo = x * 2; if (e.pointerType !== "touch") { sobre = true; alvoX = x * 9; alvoY = -y * 6; } acordar(); };
    const baixo = (e: PointerEvent) => { if (e.button) return; aperta = true; mover(e); }, solta = () => { if (!aperta) return; aperta = false; acordar(); }, sai = () => { aperta = sobre = false; dedo = alvoX = alvoY = 0; acordar(); };
    const foca = () => { sobre = card.matches(":focus-within") && !!card.querySelector(":focus-visible"); acordar(); };
    addEventListener("scroll", rolar, { passive: true }); addEventListener("resize", rolar); addEventListener("pointerup", solta); card.addEventListener("pointermove", mover); card.addEventListener("pointerdown", baixo); card.addEventListener("pointerleave", sai); card.addEventListener("pointercancel", sai); card.addEventListener("focusin", foca); card.addEventListener("focusout", foca);
    return () => { vivo = false; cancelAnimationFrame(raf); io.disconnect(); removeEventListener("scroll", rolar); removeEventListener("resize", rolar); removeEventListener("pointerup", solta); card.removeEventListener("pointermove", mover); card.removeEventListener("pointerdown", baixo); card.removeEventListener("pointerleave", sai); card.removeEventListener("pointercancel", sai); card.removeEventListener("focusin", foca); card.removeEventListener("focusout", foca); fotos = []; };
  }, [pasta, N, volta]);
  return (
    <span className="in-cena in-filme" aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element -- o cartaz do filme, no tamanho de uso */}
      <img src={url(filme, cartaz)} alt="" width={w} height={h} loading="lazy" decoding="async" draggable={false} />
      <canvas ref={tela} /><i />
    </span>
  );
}
