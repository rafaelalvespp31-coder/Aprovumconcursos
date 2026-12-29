"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { pegarMotor, type Forma, type Pose } from "./motor";
import "./card-4d.css";

/**
 * Um card vertical com um sólido de quatro dimensões vivo dentro. Arrastar para os lados gira na quarta dimensão: o que estava fora passa por
 * dentro e o próximo item toma o centro. O título abre a página inteira; o nome embaixo abre direto o item que está no centro.
 */
export interface Item4D { nome: string; href: string }
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Card4D({ forma, titulo, href, itens, cartaz }: { forma: Forma; titulo: string; href: string; itens: readonly Item4D[]; cartaz: string }) {
  const card = useRef<HTMLElement>(null), tela = useRef<HTMLCanvasElement>(null), passar = useRef<(d: number) => void>(() => {}), n = itens.length, [vez, setVez] = useState(0), it = itens[vez]!;
  useEffect(() => {
    const el = card.current!, cv = tela.current!, html = document.documentElement, parado = calmo();
    let motor: ReturnType<typeof pegarMotor> = null, perto = false, vivo = true, raf = 0, ant = 0, alvo = 0, vel = 0, arrasta = false, x0 = 0, y0 = 0, base = 0, andou = false, tocou = false, espera = 2.6, quem = 0, px = 0, py = 0, conta = 0, lento = 0;
    const p: Pose = { idx: parado ? 0 : -1.6, n, guinada: 0.5, arfagem: 0.34, deriva: 0, brasa: 0.6, abre: parado ? 1 : 0 };
    const avisar = () => { const i = ((Math.round(p.idx) % n) + n) % n; if (i !== quem) { quem = i; setVez(i); if (arrasta) try { navigator.vibrate?.(6); } catch { /* sem resposta tátil */ } } };
    const medir = () => { const d = Math.min(2, devicePixelRatio || 1) * (lento ? 0.75 : 1), W = Math.round(cv.clientWidth * d), H = Math.round(cv.clientHeight * d); if (W && (cv.width !== W || cv.height !== H)) { cv.width = W; cv.height = H; } };
    const pintar = () => { if (motor?.desenhar(cv, forma, p)) el.dataset.vivo = ""; };
    const passo = (t: number) => {
      raf = 0; if (!vivo || !perto || document.hidden) { ant = 0; return; } raf = requestAnimationFrame(passo); if (ant && t - ant < 24 && !arrasta && Math.abs(vel) < 0.05) return; // parado, 30 quadros bastam
      const bruto = ant ? t - ant : 16, dt = Math.min(0.05, bruto / 1000); ant = t; if (bruto < 400 && !lento && ++conta > 8) { if (bruto > 70) conta += 6; if (conta > 90 && bruto > 70) { lento = 1; medir(); } }
      p.abre += (1 - p.abre) * (1 - Math.exp(-dt * 3.2)); p.deriva += dt * 0.5;
      if (!arrasta) { if (!tocou && (espera -= dt) < 0) { espera = 4.2; alvo += 1; } vel += ((alvo - p.idx) * 34 - vel * 9.4) * dt; p.idx += vel * dt; }
      const g = 0.5 + Math.sin(p.deriva * 0.6) * 0.10 + px * 0.5, a = 0.34 + Math.sin(p.deriva * 0.45) * 0.05 + py * 0.35, k = 1 - Math.exp(-dt * 6); p.guinada += (g - p.guinada) * k; p.arfagem += (a - p.arfagem) * k;
      const longe = Math.abs(p.idx - Math.round(p.idx)); p.brasa += (1 - longe * 1.5 - p.brasa) * k; avisar(); pintar();
    };
    const acordar = () => { if (vivo && perto && motor && !raf && !parado) { ant = 0; raf = requestAnimationFrame(passo); } };
    const chegar = () => { if (motor || html.hasAttribute("data-leve")) return; motor = pegarMotor(); if (!motor) return; medir(); if (parado) { setTimeout(() => { if (vivo) { p.brasa = 1; pintar(); } }, 400); } acordar(); };
    const io = new IntersectionObserver((es) => { perto = es[es.length - 1]!.isIntersecting; if (perto) { chegar(); acordar(); } }, { rootMargin: "12% 0px" }); io.observe(el); const ro = new ResizeObserver(() => { medir(); if (motor) pintar(); }); ro.observe(cv);
    // o dedo: para os lados gira o sólido; para cima e para baixo a página rola normalmente
    const baixo = (e: PointerEvent) => { if (e.button) return; arrasta = true; andou = false; x0 = e.clientX; y0 = e.clientY; base = p.idx; vel = 0; }, giro = (dx: number) => -dx / (el.clientWidth * 0.62);
    let ux = 0, ut = 0;
    const move = (e: PointerEvent) => { const b = el.getBoundingClientRect(); if (e.pointerType !== "touch") { px = (e.clientX - b.left) / b.width - 0.5; py = (e.clientY - b.top) / b.height - 0.5; } if (!arrasta) return; const dx = e.clientX - x0; if (!andou && Math.hypot(dx, e.clientY - y0) > 7) { andou = true; tocou = true; if (e.pointerType !== "touch" || Math.abs(dx) > Math.abs(e.clientY - y0)) try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } } if (andou && !parado) { const agora = performance.now(), i = base + giro(dx); if (agora - ut > 4) { vel = (i - ux) / Math.max(0.008, (agora - ut) / 1000); ux = i; ut = agora; } p.idx = i; } };
    const solta = () => { if (!arrasta) return; arrasta = false; if (andou) { const v = Math.max(-5, Math.min(5, vel)); vel = v; alvo = Math.round(p.idx + v * 0.16); setTimeout(() => { andou = false; }, 60); } }, sai = () => { px = py = 0; solta(); };
    const clique = (e: MouseEvent) => { if (andou) { e.preventDefault(); e.stopPropagation(); } }; // terminou de girar: não é um toque no link
    const ir = (d: number) => { tocou = true; alvo = Math.round(alvo) + d; if (parado || !motor) { p.idx = alvo; vel = 0; avisar(); pintar(); } }; passar.current = ir;
    el.addEventListener("pointerdown", baixo); el.addEventListener("pointermove", move); addEventListener("pointerup", solta); el.addEventListener("pointercancel", sai); el.addEventListener("pointerleave", sai); el.addEventListener("click", clique, true); const vis = () => acordar(); document.addEventListener("visibilitychange", vis);
    return () => { vivo = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); el.removeEventListener("pointerdown", baixo); el.removeEventListener("pointermove", move); removeEventListener("pointerup", solta); el.removeEventListener("pointercancel", sai); el.removeEventListener("pointerleave", sai); el.removeEventListener("click", clique, true); document.removeEventListener("visibilitychange", vis); motor?.soltar(); };
  }, [forma, n]);
  const seta = (e: React.KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); passar.current(d); } };
  return (
    <article ref={card} className="in-cel in-q q4" data-forma={forma} data-cel={forma} onKeyDown={seta} onDragStart={(e) => e.preventDefault()}>
      <span className="q4-cena" aria-hidden="true">
        {/* eslint-disable-next-line @next/next/no-img-element -- o sólido parado: aparece antes do vivo e onde ele não pode rodar */}
        <img src={cartaz} alt="" width={528} height={912} loading="lazy" decoding="async" draggable={false} />
        <canvas ref={tela} />
      </span>
      <h3 className="in-t"><Link href={href} className="in-link" draggable={false}>{titulo}</Link></h3>
      <div className="q4-pe in-t">
        <Link href={it.href} className="q4-nome" draggable={false} aria-label={`Abrir ${it.nome}`}><span key={vez}>{it.nome}</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg></Link>
        <span className="q4-passos" aria-hidden="true">{itens.map((x, i) => <i key={x.nome} data-vez={i === vez ? "" : undefined} />)}</span>
      </div>
    </article>
  );
}
