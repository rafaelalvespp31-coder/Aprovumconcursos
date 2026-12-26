"use client";
/* eslint-disable @next/next/no-img-element -- quadro próprio, já no tamanho de uso */
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { gsap } from "@/motion/gsap";
import type { Bands } from "./voz-orbe";

/**
 * O lugar do Mentor: um cenário só, com quatro estações (plano, prioridades, voz, chat), filmado por uma câmera que viaja de uma à outra sem
 * corte. São 46 quadros; a estação i está no quadro 15·i. Um número comanda tudo, então o dedo pode arrastar a câmera e soltar onde quiser.
 */
const POR = 15, FIM = 45;
const arq = (i: number) => `/mentor/mundo/${String(i).padStart(2, "0")}.webp`;
export type ControleMundo = { arrasta: (pos: number) => void; vai: (pos: number) => void };
const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Mundo({ estacao, ref }: { estacao: number; ref?: Ref<ControleMundo> }) {
  const [inicial] = useState(estacao), tela = useRef<HTMLCanvasElement>(null), f = useRef({ v: estacao * POR }), pintar = useRef(() => {}), tw = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    const c = tela.current, g = c?.getContext("2d"); if (!c || !g) return;
    let vivo = true, atual = -1; const q = Array<HTMLImageElement | undefined>(FIM + 1);
    const busca = (i: number) => new Promise<void>((ok) => { const m = new Image(); m.decoding = "async"; m.onload = () => { void m.decode().catch(() => undefined).then(() => { if (vivo) { q[i] = m; if (Math.abs(f.current.v - i) < 1.5) { atual = -1; pintar.current(); } } ok(); }); }; m.onerror = () => ok(); m.src = arq(i); });
    pintar.current = () => {
      const alvo = Math.max(0, Math.min(FIM, Math.round(f.current.v))); let i = alvo;
      // quadro ainda não chegou: usa o mais próximo que já existe
      for (let d = 0; d <= FIM; d++) { if (q[alvo - d]) { i = alvo - d; break; } if (q[alvo + d]) { i = alvo + d; break; } }
      const m = q[i]; if (!m || i === atual) return; atual = i; g.drawImage(m, 0, 0, c.width, c.height); c.dataset.on = "1";
    };
    void (async () => {
      await busca(inicial * POR);
      const paradas = [0, 15, 30, 45].filter((i) => i !== inicial * POR); await Promise.all(paradas.map(busca));
      if (calmo()) return;
      // primeiro as passagens vizinhas da estação atual
      const resto = Array.from({ length: FIM + 1 }, (_, i) => i).filter((i) => i % POR).sort((a, b) => Math.abs(a - inicial * POR) - Math.abs(b - inicial * POR));
      for (let i = 0; i < resto.length && vivo; i += 4) await Promise.all(resto.slice(i, i + 4).map(busca));
    })();
    return () => { vivo = false; tw.current?.kill(); };
  }, [inicial]);

  const vai = (pos: number) => {
    const alvo = pos * POR; tw.current?.kill(); const d = Math.abs(alvo - f.current.v); if (d < 0.01) return;
    if (calmo()) { f.current.v = alvo; pintar.current(); return; }
    tw.current = gsap.to(f.current, { v: alvo, duration: 0.5 + d * 0.024, ease: "power2.out", onUpdate: () => pintar.current() });
  };
  useImperativeHandle(ref, () => ({ vai, arrasta: (pos) => { tw.current?.kill(); f.current.v = Math.max(0, Math.min(3, pos)) * POR; pintar.current(); } }), []);
  useEffect(() => { vai(estacao); }, [estacao]);

  return (
    <div className="mw-palco" aria-hidden="true">
      <div className="mw-filme"><img src={arq(inicial * POR)} alt="" width={780} height={860} /><canvas ref={tela} width={780} height={860} /></div>
    </div>
  );
}

const N = 11;
/** A voz em pé no pedestal: onze peças que respiram no silêncio e sobem com o som real da conversa. */
export function VozOnda({ level, apagada }: { level: () => Bands; apagada: boolean }) {
  const ref = useRef<HTMLDivElement>(null), nivel = useRef(level);
  useEffect(() => { nivel.current = level; });
  useEffect(() => {
    const cx = ref.current; if (!cx) return; const ps = [...cx.children] as HTMLElement[], h = Array<number>(N).fill(0.2), parado = calmo();
    const passo = (t: number) => {
      const b = nivel.current(), som = Math.min(1, Math.max(b.vol, b.me ?? 0, b.mic ?? 0));
      ps.forEach((p, i) => {
        const x = (i - (N - 1) / 2) / ((N - 1) / 2), env = 1 - 0.72 * x * x, faixa = Math.abs(x) < 0.34 ? b.low : Math.abs(x) < 0.7 ? b.mid : b.high;
        const repouso = 0.2 + 0.22 * env * (0.5 + 0.5 * Math.sin(t * 1.7 + i * 0.75)) + 0.12 * env, vivo = env * (0.3 * som + 0.75 * Math.min(1, faixa * 1.25) * (0.7 + 0.3 * Math.sin(t * 9 + i * 1.9)));
        const alvo = Math.min(1, repouso + vivo); h[i] = h[i]! + (alvo - h[i]!) * (alvo > h[i]! ? 0.34 : 0.13); p.style.height = `${(h[i]! * 100).toFixed(1)}%`;
      });
    };
    passo(0); if (parado) return; const loop = () => passo(gsap.ticker.time); gsap.ticker.add(loop); return () => gsap.ticker.remove(loop);
  }, []);
  return <div ref={ref} className="mw-onda" data-apagada={apagada ? "" : undefined} aria-hidden="true">{Array.from({ length: N }, (_, i) => <i key={i} data-c={i === 5 ? "" : undefined} />)}</div>;
}
