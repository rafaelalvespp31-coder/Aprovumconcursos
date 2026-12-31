"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { Peca } from "./vidro-3d";

export type Vidro = (id: string, ps: Peca[]) => void;
/** Posição do elemento dentro do palco em px de layout (o app usa zoom no computador; a posição na tela não serviria). */
const noPalco = (el: HTMLElement, palco: HTMLElement) => { let x = 0, y = 0, e: HTMLElement | null = el; while (e && e !== palco) { x += e.offsetLeft; y += e.offsetTop; e = e.offsetParent as HTMLElement | null; } return { x, y }; };

/**
 * Chave de vidro: a cápsula desliza com mola, estica na direção do movimento e pode ser arrastada. Dentro do palco quem desenha o vidro é a
 * cena (refração sobre a cena); fora dele, ou sem WebGL, o mesmo formato em CSS.
 */
export function Chave<T extends string>({ id, rotulo, opcoes, valor, aoMudar, vidro, palco, className = "" }: { id: string; rotulo: string; opcoes: ReadonlyArray<{ id: T; nome: string; n?: number }>; valor: T; aoMudar: (v: T, x: number) => void; vidro?: Vidro; palco?: React.RefObject<HTMLElement | null>; className?: string }) {
  const caixa = useRef<HTMLDivElement>(null), polegar = useRef<HTMLElement>(null), m = useRef({ x: -1, v: 0, w: 0, aperto: 0, raf: 0, t: 0, arrasto: null as null | { x0: number; de: number; andou: boolean } }), solta = useRef(false);
  const atual = Math.max(0, opcoes.findIndex((o) => o.id === valor)), alvo = useRef(atual); useEffect(() => { alvo.current = atual; });
  const botao = (i: number) => caixa.current?.querySelectorAll<HTMLElement>("[role=radio]")[i];

  const pintar = useCallback(() => {
    const c = caixa.current, p = polegar.current; if (!c || !p) return; const s = m.current, est = Math.min(16, Math.abs(s.v) * 0.011), ap = s.aperto * 3, x = s.x - est / 2 - ap, w = s.w + est + ap * 2, y = 5 - ap, h = c.offsetHeight - 10 + ap * 2 - est * 0.22;
    p.style.width = `${w}px`; p.style.height = `${h}px`; p.style.transform = `translate(${x}px, ${y + est * 0.11}px)`;
    const pl = palco?.current; if (vidro && pl) { const o = noPalco(c, pl); vidro(id, [{ x: o.x, y: o.y, w: c.offsetWidth, h: c.offsetHeight, tom: 0 }, { x: o.x + x, y: o.y + y + est * 0.11, w, h, tom: 1 }]); }
  }, [id, palco, vidro]);
  const passo = useCallback(function passo(agora: number) {
    const s = m.current, b = botao(alvo.current); s.raf = 0; if (!b) return; const dt = Math.min(0.032, (agora - s.t) / 1000 || 0.016); s.t = agora; const tx = s.arrasto?.andou ? s.x : b.offsetLeft;
    for (let k = 0; k < 2; k++) { const h = dt / 2; if (!s.arrasto?.andou) { s.v += ((tx - s.x) * 420 - s.v * 31) * h; s.x += s.v * h; } s.w += (b.offsetWidth - s.w) * (1 - Math.exp(-h * 16)); s.aperto += ((s.arrasto ? 1 : 0) - s.aperto) * (1 - Math.exp(-h * 18)); }
    pintar(); if (s.arrasto || Math.abs(tx - s.x) > 0.2 || Math.abs(s.v) > 3 || Math.abs(b.offsetWidth - s.w) > 0.3 || s.aperto > 0.02) s.raf = requestAnimationFrame(passo); else { s.x = tx; s.v = 0; s.w = b.offsetWidth; s.aperto = 0; pintar(); }
  }, [pintar]);
  const andar = useCallback(() => { const s = m.current; if (!s.raf) { s.t = performance.now(); s.raf = requestAnimationFrame(passo); } }, [passo]);
  const assentar = useCallback(() => { const b = botao(alvo.current), s = m.current; if (!b) return; s.x = b.offsetLeft; s.w = b.offsetWidth; s.v = 0; pintar(); }, [pintar]);

  useLayoutEffect(() => { const s = m.current; alvo.current = atual; if (s.x < 0 || matchMedia("(prefers-reduced-motion: reduce)").matches) assentar(); else andar(); }, [atual, opcoes, andar, assentar]);
  useEffect(() => { const s = m.current, ro = new ResizeObserver(assentar); if (caixa.current) ro.observe(caixa.current); if (palco?.current) ro.observe(palco.current); void document.fonts?.ready.then(assentar); return () => { ro.disconnect(); cancelAnimationFrame(s.raf); s.raf = 0; }; }, [assentar, palco]);

  const escolher = (i: number) => { const o = opcoes[i], b = botao(i); if (!o || !b || o.id === valor) return; navigator.vibrate?.(9); const p = palco?.current; aoMudar(o.id, p ? noPalco(b, p).x + b.offsetWidth / 2 : 0); };
  const teclas = (e: KeyboardEvent) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return; e.preventDefault(); const i = (atual + d + opcoes.length) % opcoes.length; escolher(i); botao(i)?.focus(); };
  const largura = () => { const c = caixa.current!; return c.offsetWidth / (c.getBoundingClientRect().width || 1); };
  const pega = (e: PointerEvent) => { if (e.button) return; m.current.arrasto = { x0: e.clientX, de: m.current.x, andou: false }; solta.current = false; andar(); };
  const leva = (e: PointerEvent) => {
    const s = m.current, a = s.arrasto; if (!a) return; const dx = (e.clientX - a.x0) * largura(); if (!a.andou) { if (Math.abs(dx) < 7) return; a.andou = true; a.x0 = e.clientX; caixa.current!.setPointerCapture(e.pointerId); return; }
    const x = Math.max(3, Math.min(caixa.current!.offsetWidth - s.w - 3, a.de + dx)); s.v = (x - s.x) * 40; s.x = x; const meio = x + s.w / 2; let perto = 0, d = Infinity; opcoes.forEach((_, i) => { const b = botao(i)!; const k = Math.abs(b.offsetLeft + b.offsetWidth / 2 - meio); if (k < d) { d = k; perto = i; } }); alvo.current = perto; andar();
  };
  const larga = () => { const s = m.current, a = s.arrasto; s.arrasto = null; if (a?.andou) { solta.current = true; setTimeout(() => { solta.current = false; }, 60); escolher(alvo.current); } andar(); };

  return (
    <div ref={caixa} role="radiogroup" aria-label={rotulo} className={`dc ${className}`} data-testid={`chave-${id}`} onKeyDown={teclas} onPointerDown={pega} onPointerMove={leva} onPointerUp={larga} onPointerCancel={larga}>
      <i ref={polegar} className="dc-polegar" aria-hidden />
      {opcoes.map((o, i) => <button key={o.id} type="button" role="radio" aria-checked={i === atual} tabIndex={i === atual ? 0 : -1} onClick={() => { if (!solta.current) escolher(i); }}>{o.nome}{o.n !== undefined && <b>{o.n}</b>}</button>)}
    </div>
  );
}
