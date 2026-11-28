"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { FaseMentor } from "./falar-mentor";

type Pt = { x: number; y: number };
type Raio = { pts: Pt[]; forks: Pt[][]; nasc: number; vida: number; forca: number; tipo: "superficie" | "radial" | "interno" };

const R = 0.57; // raio do aro da esfera grande em relação à metade da caixa
const RI = 0.255; // raio da esfera pequena (o núcleo de fogo): os raios nascem na parede grande e terminam na borda dela

/** Mantém qualquer ponto fora da esfera pequena (nenhum raio a atravessa). */
const fora = (p: Pt): Pt => { const d = Math.hypot(p.x, p.y); return d < RI * 1.04 ? { x: (p.x / (d || 1)) * RI * 1.04, y: (p.y / (d || 1)) * RI * 1.04 } : p; };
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
  const forca = rnd(0.7, 1) * (0.85 + energia * 0.5);
  if (tipo === "superficie") {
    // corre rente à superfície da esfera, acompanhando a curvatura
    const a0 = rnd(0, Math.PI * 2), span = rnd(0.5, 1.3) * (Math.random() < 0.5 ? 1 : -1);
    const n = 14, base: Pt[] = [];
    for (let i = 0; i <= n; i++) base.push(noAro(a0 + (span * i) / n, R * (0.93 + rnd(-0.03, 0.02) - Math.sin((i / n) * Math.PI) * 0.03)));
    const forks: Pt[][] = [];
    for (let k = 0; k < 2; k++) {
      const i = Math.floor(rnd(3, n - 3)), p = base[i]!, ang = Math.atan2(p.y, p.x) + rnd(-0.5, 0.5);
      forks.push(torto(p, { x: p.x + Math.cos(ang) * rnd(0.06, 0.13), y: p.y + Math.sin(ang) * rnd(0.06, 0.13) }, 0.03, 3).map(fora));
    }
    return { pts: base, forks, nasc: agora, vida: rnd(420, 700), forca, tipo };
  }
  if (tipo === "radial") {
    const ang = rnd(0, Math.PI * 2), a = noAro(ang, R * 0.92), b = noAro(ang + rnd(-0.35, 0.35), RI * 1.06);
    const pts = torto(a, b, 0.045, 4).map(fora);
    const forks: Pt[][] = [];
    const nf = Math.random() < 0.6 ? 2 : 1;
    for (let k = 0; k < nf; k++) {
      const p = pts[Math.floor(rnd(pts.length * 0.3, pts.length * 0.8))]!, d = Math.atan2(p.y, p.x) + rnd(-0.9, 0.9);
      forks.push(torto(p, { x: p.x + Math.cos(d) * rnd(0.05, 0.12), y: p.y + Math.sin(d) * rnd(0.05, 0.12) }, 0.03, 3).map(fora));
    }
    return { pts, forks, nasc: agora, vida: rnd(440, 720), forca, tipo };
  }
  // interno: filamento de plasma do centro até a parede da esfera
  const ang = rnd(0, Math.PI * 2);
  return { pts: [], forks: [], nasc: agora, vida: rnd(500, 1100), forca: rnd(0.35, 0.6), tipo: "interno" as const, ...{ ang } } as Raio & { ang: number };
}

function curva(c: CanvasRenderingContext2D, pts: Pt[], cx: number, cy: number, S: number) {
  const X = (p: Pt) => cx + p.x * S, Y = (p: Pt) => cy + p.y * S;
  c.moveTo(X(pts[0]!), Y(pts[0]!));
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!, q = pts[i + 1]!;
    c.quadraticCurveTo(X(p), Y(p), (X(p) + X(q)) / 2, (Y(p) + Y(q)) / 2);
  }
  const u = pts[pts.length - 1]!; c.lineTo(X(u), Y(u));
}

/** Traço suavizado e afilado: três trechos, cada um mais fino que o anterior (a ponta do raio some em fio). */
function traco(c: CanvasRenderingContext2D, pts: Pt[], cx: number, cy: number, S: number, largura: number, cor: string, alfa: number) {
  if (pts.length < 4) return;
  const n = pts.length - 1, partes = 3;
  c.strokeStyle = cor; c.globalAlpha = alfa;
  for (let k = 0; k < partes; k++) {
    const i0 = Math.floor((n * k) / partes), i1 = Math.min(n, Math.ceil((n * (k + 1)) / partes) + 1);
    const sub = pts.slice(i0, i1 + 1);
    if (sub.length < 3) continue;
    c.beginPath(); curva(c, sub, cx, cy, S);
    c.lineWidth = largura * (1 - 0.32 * k); c.stroke();
  }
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
        if (Math.random() < 0.06 + energia * 0.25) raios.push(novoRaio("radial", agora + 40, energia));
        proximo = agora + rnd(1500, 3800) * (1 - energia * 0.6);
      }
      ctx.clearRect(0, 0, w, w);
      ctx.save(); ctx.beginPath(); ctx.arc(w / 2, w / 2, (w / 2) * R * 0.97, 0, Math.PI * 2); ctx.arc(w / 2, w / 2, (w / 2) * RI, 0, Math.PI * 2, true); ctx.clip("evenodd");
      ctx.globalCompositeOperation = "lighter";
      ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.shadowColor = "rgb(255 0 50)"; ctx.shadowBlur = 5;
      const cx = w / 2, cy = w / 2, S = w / 2;
      // filamentos de plasma por dentro: finos, o centro até a parede, tremulando
      for (const fl of filamentos) {
        if (agora - fl.tj > 70) {
          fl.tj = agora; fl.ang += rnd(-0.12, 0.12);
          const alvo = noAro(fl.ang, R * 0.97);
          fl.pts = torto(noAro(fl.ang + rnd(-0.1, 0.1), RI * 1.06), alvo, 0.05, 4).map(fora);
        }
        // só de vez em quando: uma onda lenta que acende o filamento e o apaga
        const onda = Math.sin(agora / 2300 + fl.seed * 2.1);
        const pulso = Math.max(0, onda - 0.62) / 0.38;
        const a = pulso * pulso * (0.55 + energia * 0.5);
        if (a < 0.02) continue;
        traco(ctx, fl.pts, cx, cy, S, 3, "rgb(255 0 40)", a * 0.14);
        traco(ctx, fl.pts, cx, cy, S, 1.1, "rgb(255 20 60)", a * 0.4);
        traco(ctx, fl.pts, cx, cy, S, 0.4, "rgb(255 190 200)", a * 0.55);
      }
      let flash = 0;
      for (let i = raios.length - 1; i >= 0; i--) {
        const r = raios[i]!;
        const t = (agora - r.nasc) / r.vida;
        if (t < 0) continue;
        if (t > 1) { raios.splice(i, 1); continue; }
        // surge rápido, some em escada com cintilação (como um arco de verdade)
        const env = t < 0.12 ? t / 0.12 : Math.pow(1 - (t - 0.12) / 0.88, 1.4);
        const cint = 0.7 + 0.3 * Math.sin(agora / 18 + i * 3) * Math.random();
        const a = Math.max(0, env * cint * r.forca);
        // estrondo natural: subida rápida, queda longa e suave, e dois ecos irregulares (como um relâmpago de verdade)
        const eco = (c: number, k: number, amp: number) => (t < c ? 0 : amp * Math.exp(-(t - c) * k) * Math.min(1, (t - c) / 0.035));
        const estrondo = Math.min(1, Math.max(eco(0.05, 5.5, 1), eco(0.27, 8, 0.5), eco(0.43, 10, 0.28)) * r.forca * (0.8 + energia * 0.4));
        flash = Math.max(flash, estrondo);
        const o = r.pts[0]!, f = r.pts[Math.floor(r.pts.length / 2)]!;
        for (const q of [o, f]) {
          const g = ctx.createRadialGradient(cx + q.x * S, cy + q.y * S, 0, cx + q.x * S, cy + q.y * S, S * 0.34);
          g.addColorStop(0, "rgba(255,30,70,0.5)"); g.addColorStop(0.45, "rgba(255,0,45,0.14)"); g.addColorStop(1, "rgba(255,0,45,0)");
          ctx.globalAlpha = a * 0.55; ctx.fillStyle = g; ctx.fillRect(cx - S, cy - S, S * 2, S * 2);
        }
        const todos = [r.pts, ...r.forks];
        for (let k = 0; k < todos.length; k++) {
          const ramo = k === 0 ? 1 : 0.6;
          traco(ctx, todos[k]!, cx, cy, S, 4.5 * ramo, "rgb(255 0 40)", a * 0.12);
          traco(ctx, todos[k]!, cx, cy, S, 1.6 * ramo, "rgb(255 20 60)", a * 0.38);
          traco(ctx, todos[k]!, cx, cy, S, 0.7 * ramo, "rgb(255 120 135)", a * 0.5);
          traco(ctx, todos[k]!, cx, cy, S, 0.35 * ramo, "rgb(255 244 244)", Math.min(1, a * 0.6));
        }
      }
      ctx.restore();
      // o estrondo ilumina a esfera inteira (inclusive o núcleo), sem passar da parede
      if (flash > 0.01) {
        ctx.save(); ctx.beginPath(); ctx.arc(w / 2, w / 2, (w / 2) * R * 0.97, 0, Math.PI * 2); ctx.clip();
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, S * R);
        g.addColorStop(0, `rgba(255,232,234,${0.74 * flash})`);
        g.addColorStop(0.35, `rgba(255,150,165,${0.56 * flash})`);
        g.addColorStop(0.75, `rgba(255,70,95,${0.4 * flash})`);
        g.addColorStop(1, `rgba(255,30,60,${0.3 * flash})`);
        ctx.shadowBlur = 0; ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(cx - S, cy - S, S * 2, S * 2);
        ctx.restore();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [fonte]);

  return <canvas ref={cv} className="hm-raios" aria-hidden />;
}
