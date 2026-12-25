"use client";

import { useEffect, useRef } from "react";

/** A evolução escrita à tinta: um traço só, que se desenha quando entra na tela. `pontos` em %, do mais antigo para o mais novo. */
export function Tinta({ pontos }: { pontos: number[] }) {
  const ref = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e?.isIntersecting) { el.dataset.vis = ""; io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, []);
  const W = 320, H = 92, px = 8, py = 12, lo = Math.min(...pontos), hi = Math.max(...pontos), faixa = Math.max(12, hi - lo);
  const xy = pontos.map((p, i) => [px + (pontos.length > 1 ? (i / (pontos.length - 1)) * (W - px * 2) : (W - px * 2) / 2), H - py - ((p - lo) / faixa) * (H - py * 2)] as const);
  const d = xy.map(([x, y], i) => { if (!i) return `M${x},${y}`; const [a, b] = xy[i - 1]!, m = (a + x) / 2; return `C${m},${b} ${m},${y} ${x},${y}`; }).join(" ");
  const fim = xy[xy.length - 1]!;
  return (
    <svg ref={ref} className="rd-tinta" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Últimas notas: ${pontos.map((p) => Math.round(p)).join(", ")}%`}>
      <path d={d} pathLength={1} />
      <circle cx={fim[0]} cy={fim[1]} r="5" />
    </svg>
  );
}
