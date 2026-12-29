"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { gsap } from "@/motion/gsap";
import { calmo, useArrasto, useAuto } from "./arrasto";
import { PAGINAS, trechos } from "./conteudo";
import { Seta } from "./prancheta";
import "./prova.css";

/**
 * Card Matérias: um código de capa de couro, aberto. Cada página é uma disciplina com um ponto que cai. A página vira junto com o dedo, as
 * fitas da lateral pulam direto para a matéria e o marca-texto grifa o trecho quando a página assenta.
 */
const N = PAGINAS.length;
/** onde o marca-texto repousa */
const descanso = (w: number) => ({ x: w * 0.76, y: w * 1.50, rotation: 30 });

export function Codigo() {
  const card = useRef<HTMLElement>(null), topo = useRef<HTMLDivElement>(null), marca = useRef<HTMLSpanElement>(null), ang = useRef({ a: 0 }), mexeu = useRef(false), ocupada = useRef(false), sentido = useRef<0 | 1 | -1>(0), grifo = useRef<gsap.core.Timeline | null>(null), [par, setPar] = useState({ topo: 0, baixo: 1 }), [vez, setVez] = useState(0);
  const p = PAGINAS[vez]!, larg = () => card.current!.clientWidth;
  const girar = useCallback(() => { const e = topo.current!, a = ang.current.a, s = Math.sin((-a * Math.PI) / 180); e.style.transform = `rotateY(${a.toFixed(2)}deg) skewY(${(-s * 5).toFixed(2)}deg)`; e.style.setProperty("--s", s.toFixed(3)); e.style.visibility = a < -172 ? "hidden" : ""; e.toggleAttribute("data-verso", a < -90); }, []);
  /** o marca-texto corre pelos trechos grifados da página de cima */
  const grifar = useCallback(() => {
    const e = topo.current!, ms = [...e.querySelectorAll<HTMLElement>("mark")]; grifo.current?.kill(); if (calmo()) { ms.forEach((m) => m.style.setProperty("--g", "1")); return; }
    const c = card.current!.getBoundingClientRect(), tl = gsap.timeline(); grifo.current = tl;
    ms.forEach((m, i) => { const rs = [...m.getClientRects()], T = rs.reduce((s, r) => s + r.width, 0), em = (v: number) => { let d = T * v; for (const r of rs) { if (d <= r.width || r === rs[rs.length - 1]) return { x: r.left - c.left + Math.min(d, r.width), y: r.top - c.top + r.height * 0.62 }; d -= r.width; } return { x: 0, y: 0 }; }, o = { v: 0 }; if (!rs.length) return;
      tl.to(marca.current, { ...em(0), rotation: 36, duration: i ? 0.3 : 0.45, ease: "power2.inOut" }).to(o, { v: 1, duration: 0.28 + T / 260, ease: "sine.inOut", onUpdate: () => { m.style.setProperty("--g", String(o.v)); gsap.set(marca.current, em(o.v)); } }); });
    tl.to(marca.current, { ...descanso(card.current!.clientWidth), duration: 0.55, ease: "power2.inOut" }, "+=.1");
  }, []);
  const recuar = useCallback(() => { grifo.current?.kill(); if (!calmo()) gsap.to(marca.current, { ...descanso(card.current!.clientWidth), duration: 0.35, ease: "power2.out", overwrite: true }); }, []);
  // a página assentou: a de baixo vira a de cima, sem ninguém ver a troca
  const assentar = useCallback((i: number) => { ocupada.current = false; sentido.current = 0; ang.current.a = 0; flushSync(() => { setPar({ topo: i, baixo: (i + 1) % N }); setVez(i); }); girar(); topo.current!.querySelectorAll<HTMLElement>("mark").forEach((m) => m.style.setProperty("--g", "0")); grifar(); }, [girar, grifar]);
  const preparar = useCallback((d: 1 | -1, alvo: number) => { if (sentido.current === d) return; sentido.current = d; flushSync(() => setPar(d === 1 ? { topo: vez, baixo: alvo } : { topo: alvo, baixo: vez })); ang.current.a = d === 1 ? 0 : -180; girar(); }, [vez, girar]);
  const terminar = useCallback((d: 1 | -1, alvo: number, vai: boolean, dur = 0.55) => { ocupada.current = true; const fim = d === 1 ? (vai ? -180 : 0) : vai ? 0 : -180; gsap.to(ang.current, { a: fim, duration: dur, ease: vai ? "power2.out" : "power2.inOut", overwrite: true, onUpdate: girar, onComplete: () => assentar(vai ? alvo : vez) }); }, [vez, girar, assentar]);
  const abrir = useCallback((alvo: number, d?: 1 | -1) => { if (ocupada.current || alvo === vez) return; recuar(); const s = d ?? (alvo > vez ? 1 : -1); if (calmo()) { assentar(alvo); return; } sentido.current = 0; preparar(s, alvo); terminar(s, alvo, true, 0.85); }, [vez, preparar, terminar, assentar, recuar]);
  useArrasto(card, {
    tocou: () => { mexeu.current = true; },
    mover: (dx) => { if (ocupada.current || calmo()) return; if (!sentido.current) recuar(); const d = dx < 0 ? 1 : -1; preparar(d, (vez + d + N) % N); const k = Math.min(1, Math.abs(dx) / (larg() * 0.85)); ang.current.a = d === 1 ? -180 * k : -180 + 180 * k; girar(); },
    soltar: (dx, v) => { const d = dx < 0 ? 1 : -1, alvo = (vez + d + N) % N; if (ocupada.current) return; if (calmo()) { if (Math.abs(dx) > 30) assentar(alvo); return; } if (sentido.current) terminar(sentido.current, (vez + sentido.current + N) % N, Math.abs(dx) > larg() * 0.24 || Math.abs(v) > 480); },
  });
  useLayoutEffect(() => { const por = () => gsap.set(marca.current, descanso(card.current!.clientWidth)); por(); const ro = new ResizeObserver(por); ro.observe(card.current!); return () => { ro.disconnect(); grifo.current?.kill(); }; }, []);
  useAuto(card, mexeu, 6200, () => abrir((vez + 1) % N, 1), () => setTimeout(grifar, 500));
  const seta = (e: React.KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); mexeu.current = true; abrir((vez + d + N) % N, d as 1 | -1); } };
  const pagina = (i: number) => { const x = PAGINAS[i]!; return <div className="cg-texto"><h4>{x.nome}</h4><small>{x.fonte}</small><p>{trechos(x.texto).map((t, k) => (t.grifo ? <mark key={k}>{t.s}</mark> : <span key={k}>{t.s}</span>))}</p><i aria-hidden="true">{12 + i * 74}</i></div>; };
  return (
    <article ref={card} className="in-cel in-q cg" data-cel="codigo" onKeyDown={seta} onDragStart={(e) => e.preventDefault()}>
      <h3 className="in-t"><Link href="/materias" className="in-link" draggable={false}>Matérias</Link></h3>
      <div className="cg-fitas" role="group" aria-label="Ir para a matéria">{PAGINAS.map((x, i) => <button key={x.nome} type="button" aria-label={x.nome} aria-pressed={i === vez} style={{ "--i": i } as React.CSSProperties} onClick={() => { mexeu.current = true; abrir(i); }} />)}</div>
      <div className="cg-livro">
        <div className="cg-pag" aria-hidden="true">{pagina(par.baixo)}</div>
        <div ref={topo} className="cg-pag" data-topo="">{pagina(par.topo)}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span ref={marca} className="cg-marca" aria-hidden="true"><img src="/inicio/prova/marca.webp" alt="" width={720} height={90} draggable={false} /></span>
      <Link href={p.href} className="pv-ir in-t" draggable={false} aria-label={`Estudar ${p.nome}`}><span key={vez}>Estudar</span><Seta /></Link>
    </article>
  );
}
