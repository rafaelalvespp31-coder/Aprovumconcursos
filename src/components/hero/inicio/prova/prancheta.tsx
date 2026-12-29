"use client";

import Link from "next/link";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";
import { calmo, useArrasto, useAuto } from "./arrasto";
import { FOLHAS } from "./conteudo";
import "./prova.css";

/**
 * Card Concursos: uma prancheta com folhas de prova. Cada folha é um item de Certo ou Errado de uma carreira. Tocar numa bolha chama a caneta,
 * que preenche de verdade; a correção sai em vermelho, com o artigo. Arrastar puxa a folha para fora e mostra a próxima.
 */
type Letra = "C" | "E";
const N = FOLHAS.length, RABISCO = "M5.2 9.2 17.6 5.4 4.2 12.6 20 8.6 4.8 16 19.8 12.4 7 19.2 18 16.4 10.6 20.4";
const Seta = () => <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export { Seta };
/** onde a caneta repousa, com a ponta para dentro da folha */
const descanso = (w: number) => ({ x: w * 0.885, y: w * 0.90, rotation: 63 });

export function Prancheta() {
  const card = useRef<HTMLElement>(null), folha = useRef<HTMLDivElement>(null), caneta = useRef<HTMLSpanElement>(null), mexeu = useRef(false), ocupada = useRef(false), lado = useRef(1), [vez, setVez] = useState(0), [baixo, setBaixo] = useState(1), [marcadas, setMarcadas] = useState<Record<number, Letra>>({}), [corrigidas, setCorrigidas] = useState<Record<number, boolean>>({});
  const f = FOLHAS[vez]!, larg = () => card.current!.clientWidth;
  // a folha nova já estava embaixo: quando o React troca o conteúdo, a de cima volta para o lugar sem ninguém ver
  useLayoutEffect(() => { gsap.set(folha.current, { x: 0, y: 0, rotation: 0 }); }, [vez]);
  const trocar = useCallback((d: number, para?: number) => {
    if (ocupada.current) return; const alvo = para ?? (vez + d + N) % N; if (alvo === vez) return; setBaixo(alvo); if (calmo()) { setVez(alvo); return; } ocupada.current = true; const w = larg();
    gsap.to(folha.current, { x: -d * w * 1.3, y: -w * 0.10, rotation: -d * 13, duration: 0.42, ease: "power2.in", overwrite: true, onComplete: () => { ocupada.current = false; setVez(alvo); } });
  }, [vez]);
  useArrasto(card, {
    tocou: () => { mexeu.current = true; },
    mover: (dx) => { if (ocupada.current) return; const d = dx < 0 ? 1 : -1; if (lado.current !== d || baixo === vez) { lado.current = d; } setBaixo((vez + d + N) % N); gsap.set(folha.current, { x: dx, y: -Math.abs(dx) * 0.07, rotation: dx * 0.045 }); },
    soltar: (dx, v) => { if (ocupada.current) return; if (Math.abs(dx) > larg() * 0.22 || Math.abs(v) > 520) trocar(dx < 0 ? 1 : -1); else gsap.to(folha.current, { x: 0, y: 0, rotation: 0, duration: 0.6, ease: "elastic.out(1,.62)", overwrite: true }); },
  });
  const marcar = (l: Letra, b: HTMLButtonElement) => {
    if (ocupada.current || marcadas[vez]) return; mexeu.current = true; const i = vez, fim = () => setCorrigidas((c) => ({ ...c, [i]: true })); setMarcadas((m) => ({ ...m, [i]: l })); try { navigator.vibrate?.(8); } catch { /* sem resposta tátil */ }
    if (calmo()) { fim(); return; } ocupada.current = true; const c = card.current!.getBoundingClientRect(), o = b.querySelector("svg")!, r = o.getBoundingClientRect(), p = o.querySelector<SVGPathElement>(".pv-tinta")!, T = p.getTotalLength(), k = r.width / 24, q = { v: 0 }, em = (s: number) => { const z = p.getPointAtLength(T * s); return { x: r.left - c.left + z.x * k, y: r.top - c.top + z.y * k }; };
    gsap.set(p, { strokeDasharray: T, strokeDashoffset: T, opacity: 1 });
    gsap.timeline({ onComplete: () => { ocupada.current = false; } }).to(caneta.current, { ...em(0), rotation: 40, duration: 0.36, ease: "power3.inOut", overwrite: true })
      .to(q, { v: 1, duration: 0.62, ease: "none", onUpdate: () => { gsap.set(p, { strokeDashoffset: T * (1 - q.v) }); gsap.set(caneta.current, em(q.v)); } }).call(fim).to(caneta.current, { ...descanso(larg()), duration: 0.6, ease: "power3.inOut" }, "+=.08");
  };
  useLayoutEffect(() => { const por = () => gsap.set(caneta.current, descanso(card.current!.clientWidth)); por(); const ro = new ResizeObserver(por); ro.observe(card.current!); return () => ro.disconnect(); }, []);
  // enquanto ninguém responde, a caneta hesita entre as duas bolhas, como na prova
  useAuto(card, mexeu, 5200, () => { if (ocupada.current) return; const c = card.current!.getBoundingClientRect(), [a, b] = [...folha.current!.querySelectorAll(".pv-bolha svg")].map((x) => { const r = x.getBoundingClientRect(); return { x: r.left - c.left + r.width * 0.62, y: r.top - c.top + r.height * 0.7 }; }); if (!a || !b) return; gsap.timeline().to(caneta.current, { ...a, rotation: 42, duration: 0.7, ease: "power2.inOut", overwrite: true }).to(caneta.current, { ...b, rotation: 45, duration: 0.62, ease: "power2.inOut" }, "+=.25").to(caneta.current, { ...descanso(larg()), duration: 0.7, ease: "power2.inOut" }, "+=.3"); });
  const seta = (e: React.KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (d) { e.preventDefault(); mexeu.current = true; trocar(d); } };

  const conteudo = (i: number, viva: boolean) => {
    const x = FOLHAS[i]!, m = marcadas[i], ok = corrigidas[i], acertou = m === (x.certo ? "C" : "E");
    return (
      <>
        <header><b>{x.nome}</b><i className="pv-barras" aria-hidden="true" /></header>
        <div className="pv-item" aria-live={viva ? "polite" : undefined}>{ok ? <p key="r" className="pv-gab"><strong>{acertou ? "Acertou." : x.certo ? "O item está certo." : "O item está errado."}</strong> {x.porque}</p> : <p key="i">{x.item}</p>}</div>
        <div className="pv-bolhas" role="group" aria-label="Sua resposta">
          {(["C", "E"] as const).map((l) => {
            const certa = l === (x.certo ? "C" : "E");
            return (
              <button key={l} type="button" className="pv-bolha" disabled={!viva} tabIndex={viva ? 0 : -1} aria-pressed={m === l} data-marcada={m === l ? "" : undefined} data-ok={ok && m === l ? "" : undefined} onClick={(e) => marcar(l, e.currentTarget)}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.4" /><text x="12" y="16.1">{l}</text><path className="pv-tinta" d={RABISCO} />{ok && certa && <path className="pv-corr" d="M-3 11.5 7.5 23 28 -5" />}{ok && !certa && m === l && <path className="pv-corr" d="M-1 -1 25 25M25 -1 -1 25" />}</svg>
                <span>{l === "C" ? "Certo" : "Errado"}</span>
              </button>
            );
          })}
        </div>
      </>
    );
  };
  return (
    <article ref={card} className="in-cel in-q pv" data-cel="prancheta" onKeyDown={seta} onDragStart={(e) => e.preventDefault()}>
      <h3 className="in-t"><Link href="/concursos" className="in-link" draggable={false}>Concursos</Link></h3>
      <div className="pv-pilha">
        <span className="pv-folha pv-fundo" aria-hidden="true" />
        <div className="pv-folha" aria-hidden="true" key={`b${baixo}`} inert>{conteudo(baixo, false)}</div>
        <div ref={folha} className="pv-folha" data-topo="">{conteudo(vez, true)}</div>
      </div>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pv-clipe" src="/inicio/prova/clipe.webp" alt="" width={594} height={180} draggable={false} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span ref={caneta} className="pv-caneta" aria-hidden="true"><img src="/inicio/prova/caneta.webp" alt="" width={720} height={66} draggable={false} /></span>
      <Link href={f.href} className="pv-ir in-t" draggable={false} aria-label={`Ver editais: ${f.nome}`}><span key={vez}>Ver editais</span><Seta /></Link>
    </article>
  );
}
