"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";
import { corGL, densidade, desenhar, semMovimento, temMotor, type Lamina, type V3 } from "./motor";

export type EstadoPasta = "repouso" | "perto" | "toque" | "abrindo";
const ALVO: Record<EstadoPasta, number> = { repouso: 0, perto: 0.42, toque: 0.6, abrindo: 1 };
const MAX = 11;

/** Quantas lâminas mostrar e quantas acesas, sem nunca parecer concluída antes da hora. */
export function resumo(feitas: number, total: number) {
  const n = Math.min(MAX, Math.max(0, total));
  let a = total ? Math.round((feitas / total) * n) : 0;
  if (feitas < total) a = Math.min(a, n - 1);
  if (feitas > 0 && n > 1) a = Math.max(1, a);
  return { n, acesas: Math.max(0, a) };
}

/**
 * A pasta: contracapa de grafite com orelha, as lâminas em pé e, na frente, o bolso de vidro fosco. As acesas ficam na frente e tingem o
 * bolso por trás: quanto mais o aluno estuda, mais a pasta brilha.
 */
export function PastaVidro({ feitas, total, cor, estado, soltas }: { feitas: number; total: number; cor: string; estado: EstadoPasta; soltas?: boolean }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const [gl, setGl] = useState(false);
  const mudar = useRef<(e: EstadoPasta) => void>(() => {});
  const { n, acesas } = resumo(feitas, total);

  useEffect(() => {
    const c = cv.current;
    if (!c || !temMotor()) return;
    const calmo = semMovimento(), rgb = corGL(cor), e = { abre: 0, chega: calmo ? 1 : 0, acende: calmo ? 1 : 0 };
    let raf = 0, W = 0, H = 0, visto = false, tl: gsap.core.Timeline | null = null;
    const quadro = () => {
      raf = 0; if (!W || !H) return;
      const asp = W / H, larg = 1.0 * asp * 1.02, L: Lamina[] = [], a = e.abre;
      if (!soltas) L.push({ p: [0, 0.455, -0.62], w: larg, h: 0.86, esp: 0.02, raio: 0.07, ry: 0, rx: -0.04 - a * 0.05, cor: rgb, luz: 0, viva: 0, opaca: 1, aba: 1 });
      for (let i = 0; i < n; i++) {
        // i = 0 é a da frente
        const k = n > 1 ? i / (n - 1) : 0, ok = i < acesas, prox = i === acesas && !soltas;
        const t = Math.min(1, Math.max(0, e.chega * 1.9 - k * 0.9)), cai = 1 - (1 - t) ** 3;
        const luz = ok ? Math.min(1, Math.max(0, e.acende * 1.8 - (acesas > 1 ? i / (acesas - 1) : 0) * 0.8)) : 0;
        const z = -0.06 - k * 0.50, sobe = a * (0.05 + (1 - k) * 0.05) + (prox ? 0.035 + a * 0.12 : 0);
        const g = soltas ? Math.sin(i * 2.4) * 0.5 : 0;
        L.push({ p: [soltas ? Math.sin(i * 4.1) * larg * 0.1 : (prox ? larg * 0.03 * a : 0), 0.40 + k * 0.19 + sobe + (1 - cai) * 0.34, z], w: soltas ? larg * 0.62 : larg * (0.94 - k * 0.02), h: 0.70, esp: 0.016, raio: 0.055, ry: g * 0.25, rx: -0.05 - a * (0.02 + k * 0.05), cor: rgb, luz, viva: prox ? 0.72 * Math.min(1, e.acende * 1.4) : 0, opaca: Math.min(1, t * 3) });
      }
      const inc = a * 0.30; // o bolso tomba para a frente, preso pela base
      L.push({ p: [0, 0.30 * Math.cos(inc) + 0.0, 0.03 + 0.30 * Math.sin(inc)], w: larg * 1.0, h: 0.60, esp: 0.03, raio: 0.085, ry: 0, rx: inc, cor: rgb, luz: n ? (acesas / n) * e.acende : 0, viva: 0, opaca: 1, bolso: 1 });
      const de: V3 = [0, 0.98 + a * 0.05, 3.3];
      desenhar(c, { laminas: L, brilho: a * 0.35, cam: { de, para: [0, 0.478, 0], fov: 0.322 } });
    };
    const pedir = () => { raf ||= requestAnimationFrame(quadro); };
    const medir = () => { const r = c.getBoundingClientRect(), d = densidade(); if (!r.width) return; W = c.offsetWidth; H = c.offsetHeight; const w = Math.round(W * d), h = Math.round(H * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } quadro(); };
    mudar.current = (s) => { gsap.to(e, { abre: ALVO[s], duration: calmo ? 0 : s === "abrindo" ? 0.34 : s === "repouso" ? 0.5 : 0.42, ease: s === "abrindo" ? "power2.in" : "power3.out", overwrite: "auto", onUpdate: pedir, onComplete: pedir }); };
    const ro = new ResizeObserver(medir); ro.observe(c); medir();
    const pr = requestAnimationFrame(() => setGl(true));
    const io = new IntersectionObserver(([x]) => {
      if (!x?.isIntersecting || visto) return;
      visto = true; io.disconnect(); if (calmo) return;
      tl = gsap.timeline({ onUpdate: pedir }).to(e, { chega: 1, duration: 0.95, ease: "power2.out" }, 0).to(e, { acende: 1, duration: 0.9, ease: "power1.inOut" }, 0.4);
    }, { threshold: 0.25 });
    io.observe(c);
    return () => { cancelAnimationFrame(raf); cancelAnimationFrame(pr); ro.disconnect(); io.disconnect(); tl?.kill(); gsap.killTweensOf(e); };
  }, [cor, n, acesas, soltas]);
  useEffect(() => { mudar.current(estado); }, [estado]);

  return (
    <span className="lm-pasta-cena" data-gl={gl ? "sim" : "nao"} style={{ "--c": cor } as React.CSSProperties} aria-hidden>
      <span className="lm-pasta-reserva">{Array.from({ length: n }, (_, i) => <i key={i} data-ok={n - 1 - i < acesas ? "" : undefined} />)}</span>
      <canvas ref={cv} />
    </span>
  );
}

/** Régua de lâminas: o andamento de uma aula, parte por parte. */
export function Regua({ feitas, total }: { feitas: number; total: number }) {
  const n = Math.min(20, Math.max(1, total)), a = total ? Math.min(Math.round((feitas / total) * n), feitas < total ? n - 1 : n) : 0;
  return <span className="lm-regua" aria-hidden>{Array.from({ length: n }, (_, i) => <i key={i} data-ok={i < Math.max(a, feitas > 0 && n > 1 ? 1 : 0) ? "" : undefined} />)}</span>;
}
