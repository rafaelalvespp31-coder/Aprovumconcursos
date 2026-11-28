"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";

type Pt = { x: number; y: number };
type Raio = { pts: Pt[]; forks: Pt[][]; nasc: number; vida: number; forca: number; tipo: "superficie" | "radial" | "interno" };

const R = 0.57; // raio do aro da esfera em relação à metade da caixa
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** Deslocamento do ponto médio: o traço torto de um raio de verdade. */
function torto(a: Pt, b: Pt, desl: number, niveis: number): Pt[] {
  let pts = [a, b];
  let d = desl;
  for (let n = 0; n < niveis; n++) {
    const novo: Pt[] = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i]!, q = pts[i + 1]!;
      const dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy) || 1;
      const off = rnd(-d, d);
      novo.push(p, { x: (p.x + q.x) / 2 + (-dy / len) * off, y: (p.y + q.y) / 2 + (dx / len) * off });
    }
    novo.push(pts[pts.length - 1]!);
    pts = novo;
    d *= 0.55;
  }
  return pts;
}

const noAro = (ang: number, r = R): Pt => ({ x: Math.cos(ang) * r, y: Math.sin(ang) * r });

function novoRaio(tipo: Raio["tipo"], agora: number, energia: number): Raio {
  const forca = rnd(0.55, 1) * (0.8 + energia * 0.6);
  if (tipo === "superficie") {
    // corre rente à superfície da esfera, acompanhando a curvatura
    const a0 = rnd(0, Math.PI * 2), span = rnd(0.5, 1.3) * (Math.random() < 0.5 ? 1 : -1);
    const n = 14, base: Pt[] = [];
    for (let i = 0; i <= n; i++) base.push(noAro(a0 + (span * i) / n, R * (1 + rnd(-0.018, 0.03) + Math.sin((i / n) * Math.PI) * 0.02)));
    const forks: Pt[][] = [];
    for (let k = 0; k < 2; k++) {
      const i = Math.floor(rnd(3, n - 3)), p = base[i]!, ang = Math.atan2(p.y, p.x) + rnd(-0.5, 0.5);
      forks.push(torto(p, { x: p.x + Math.cos(ang) * rnd(0.1, 0.2), y: p.y + Math.sin(ang) * rnd(0.1, 0.2) }, 0.03, 3));
    }
    return { pts: base, forks, nasc: agora, vida: rnd(110, 260), forca, tipo };
  }
  if (tipo === "radial") {
    const ang = rnd(0, Math.PI * 2), a = noAro(ang, R * 0.99), b = noAro(ang + rnd(-0.25, 0.25), R + rnd(0.22, 0.5));
    const pts = torto(a, b, 0.07, 4);
    const forks: Pt[][] = [];
    const nf = Math.random() < 0.6 ? 2 : 1;
    for (let k = 0; k < nf; k++) {
      const p = pts[Math.floor(rnd(pts.length * 0.3, pts.length * 0.8))]!, d = Math.atan2(p.y, p.x) + rnd(-0.9, 0.9);
      forks.push(torto(p, { x: p.x + Math.cos(d) * rnd(0.08, 0.2), y: p.y + Math.sin(d) * rnd(0.08, 0.2) }, 0.04, 3));
    }
    return { pts, forks, nasc: agora, vida: rnd(120, 280), forca, tipo };
  }
  // interno: filamento de plasma do centro até a parede da esfera
  const ang = rnd(0, Math.PI * 2);
  return { pts: [], forks: [], nasc: agora, vida: rnd(500, 1100), forca: rnd(0.35, 0.6), tipo: "interno" as const, ...{ ang } } as Raio & { ang: number };
}

function traco(c: CanvasRenderingContext2D, pts: Pt[], cx: number, cy: number, S: number, largura: number, cor: string, alfa: number) {
  if (pts.length < 2) return;
  c.beginPath();
  pts.forEach((p, i) => (i ? c.lineTo(cx + p.x * S, cy + p.y * S) : c.moveTo(cx + p.x * S, cy + p.y * S)));
  c.lineWidth = largura; c.strokeStyle = cor; c.globalAlpha = alfa; c.stroke();
}

/** Raios elétricos suaves, em vermelho neon, que correm pela superfície da esfera e escapam dela (canvas, leve). */
export function RaiosEsfera({ fonte, fase }: { fonte: RefObject<(() => Bands) | null>; fase: FaseMentor }) {
  const cv = useRef<HTMLCanvasElement | null>(null);
  const faseRef = useRef(fase);
  useEffect(() => { faseRef.current = fase; }, [fase]);

  useEffect(() => {
    const canvas = cv.current; if (!canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = canvas.getContext("2d"); if (!ctx) return;
    let w = 0, raf = 0, visivel = true, proximo = 0, ultimoInterno = 0, ultimoQuadro = 0;
    const raios: Raio[] = [];
    const filamentos: { ang: number; seed: number; pts: Pt[]; tj: number }[] = [];
    const medir = () => { const r = canvas.getBoundingClientRect(); const dpr = Math.min(2, window.devicePixelRatio || 1); w = Math.round(r.width); canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    medir();
    const ro = new ResizeObserver(medir); ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visivel = !!e?.isIntersecting; }); io.observe(canvas);
    for (let i = 0; i < 3; i++) filamentos.push({ ang: rnd(0, 6.28), seed: Math.random() * 10, pts: [], tj: 0 });

    const quadro = (agora: number) => {
      raf = requestAnimationFrame(quadro);
      if (!visivel || document.hidden || agora - ultimoQuadro < 33) return; // ~30 quadros/s
      ultimoQuadro = agora;
      const f = faseRef.current;
      const b = fonte.current?.();
      const energia = f === "respondendo" ? Math.min(1, (b?.me ?? b?.vol ?? 0.4) * 1.8 + 0.2) : f === "escutando" ? 0.25 : f === "processando" ? 0.4 : 0;
      // nascimento de raios: de vez em quando em repouso, mais seguido quando o Mentor fala
      if (agora >= proximo) {
        const t = Math.random();
        raios.push(novoRaio(t < 0.55 ? "superficie" : "radial", agora, energia));
        if (Math.random() < 0.18 + energia * 0.3) raios.push(novoRaio("radial", agora + 40, energia));
        proximo = agora + rnd(380, 1250) * (1 - energia * 0.65);
      }
      ctx.clearRect(0, 0, w, w);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      const cx = w / 2, cy = w / 2, S = w / 2;
      // filamentos de plasma por dentro: finos, o centro até a parede, tremulando
      for (const fl of filamentos) {
        if (agora - fl.tj > 70) {
          fl.tj = agora; fl.ang += rnd(-0.12, 0.12);
          const alvo = noAro(fl.ang, R * 0.97);
          fl.pts = torto({ x: rnd(-0.04, 0.04), y: rnd(-0.04, 0.04) }, alvo, 0.09, 4);
        }
        const pulso = 0.5 + 0.5 * Math.sin(agora / 420 + fl.seed);
        const a = (0.12 + 0.2 * pulso) * (0.8 + energia * 0.8);
        traco(ctx, fl.pts, cx, cy, S, 6, "rgb(255 30 60)", a * 0.25);
        traco(ctx, fl.pts, cx, cy, S, 2.4, "rgb(255 70 95)", a * 0.7);
        traco(ctx, fl.pts, cx, cy, S, 0.9, "rgb(255 150 165)", a);
      }
      for (let i = raios.length - 1; i >= 0; i--) {
        const r = raios[i]!;
        const t = (agora - r.nasc) / r.vida;
        if (t < 0) continue;
        if (t > 1) { raios.splice(i, 1); continue; }
        // surge rápido, some em escada com cintilação (como um arco de verdade)
        const env = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.4);
        const cint = 0.7 + 0.3 * Math.sin(agora / 18 + i * 3) * Math.random();
        const a = Math.max(0, env * cint * r.forca);
        const todos = [r.pts, ...r.forks];
        for (let k = 0; k < todos.length; k++) {
          const ramo = k === 0 ? 1 : 0.6;
          traco(ctx, todos[k]!, cx, cy, S, 9 * ramo, "rgb(255 20 55)", a * 0.12);
          traco(ctx, todos[k]!, cx, cy, S, 3.6 * ramo, "rgb(255 55 85)", a * 0.4);
          traco(ctx, todos[k]!, cx, cy, S, 1.3 * ramo, "rgb(255 140 160)", a * 0.9);
        }
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [fonte]);

  return <canvas ref={cv} className="hm-raios" aria-hidden />;
}
