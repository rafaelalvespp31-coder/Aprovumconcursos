"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { formatarDuracao } from "@/domain/missao/materias";
import { Capa, Lombada } from "./capa";
import { plural, type Volume } from "./dados";

/**
 * A estante em 3D (CSS 3D, a mesma técnica de sempre): livros de verdade, com lombada, capa e miolo, em pé numa prateleira de laca. O livro da
 * vez sai da fila e vira a capa para o aluno; arrastar percorre a fila; tocar em qualquer livro traz e abre. A grossura de cada um vem do número de aulas.
 */
const macio = (x: number) => x * x * (3 - 2 * x), calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function Estante({ vols, inicial, fora, aoAbrir }: { vols: Volume[]; /** índice do livro que começa de frente */ inicial: number; /** livro que está aberto agora: sai da prateleira */ fora: string | null; aoAbrir: (v: Volume, capa: DOMRect) => void }) {
  const palco = useRef<HTMLDivElement>(null), els = useRef<(HTMLButtonElement | null)[]>([]), n = vols.length, e = useRef({ s: inicial - 1.4, T: inicial, arr: false, x0: 0, T0: 0, andou: 0, v: 0, ux: 0, ut: 0, px: 0, py: 0, cx: 0, cy: 0, raf: 0, ant: 0, abre: -1 }), [vez, setVez] = useState(Math.min(inicial, Math.max(0, n - 1))), v = vols[vez] ?? vols[0]!;
  const desenhar = useCallback((dt: number) => {
    const c = palco.current, q = e.current; if (!c) return false; const H = Math.min(c.clientHeight * 0.86, c.clientWidth * 0.86, 460), D = H * 0.655, vao = H * 0.012; c.style.setProperty("--H", `${H}px`); c.style.setProperty("--D", `${D}px`);
    const k = q.arr ? 22 : 7.5; q.s += (q.T - q.s) * (1 - Math.exp(-k * dt)); q.cx += (q.px - q.cx) * (1 - Math.exp(-8 * dt)); q.cy += (q.py - q.cy) * (1 - Math.exp(-8 * dt)); if (calmo()) q.s = q.T;
    const larg = vols.map((x) => H * (0.115 + 0.105 * x.grossura)), o = vols.map((_, i) => macio(Math.max(0, 1 - Math.abs(i - q.s)))), slot = larg.map((w, i) => w + vao + (D * 1.0 + H * 0.11 - w) * o[i]!); let ac = 0; const cs = slot.map((w) => { const m = ac + w / 2; ac += w; return m; });
    const s = Math.min(n - 1, Math.max(0, q.s)), a = Math.floor(s), b = Math.min(n - 1, a + 1), centro = (ac < c.clientWidth - 48 ? ac / 2 : cs[a]! + (cs[b]! - cs[a]!) * (s - a)) + (q.s - s) * H * 0.5; // a fila inteira cabe na tela: fica parada no meio
    for (let i = 0; i < n; i++) {
      const el = els.current[i]; if (!el) continue; const x = cs[i]! - centro, w = larg[i]!, p = o[i]!, longe = Math.abs(x) > c.clientWidth * 0.62 + D; el.style.visibility = longe ? "hidden" : ""; if (longe) continue;
      el.style.width = `${w}px`; el.style.height = `${H * vols[i]!.altura}px`; el.style.marginLeft = `${-w / 2}px`; el.style.setProperty("--w", `${w}px`); el.style.zIndex = String(200 - Math.round(Math.abs(i - q.s) * 8)); el.style.setProperty("--o", p.toFixed(3));
      const dobra = -84 * p + q.cx * 10 * p + (1 - p) * Math.max(-9, Math.min(9, x / c.clientWidth * 16)); el.style.transform = `translate3d(${x.toFixed(2)}px,${(-p * H * 0.030).toFixed(2)}px,${(p * H * 0.26).toFixed(2)}px) rotateX(${(q.cy * -5 * p).toFixed(2)}deg) rotateY(${dobra.toFixed(2)}deg)`;
    }
    const i = Math.min(n - 1, Math.max(0, Math.round(q.arr ? q.s : q.T))); setVez((y) => (y === i ? y : i)); return q.arr || Math.abs(q.T - q.s) > 0.0008 || Math.abs(q.px - q.cx) + Math.abs(q.py - q.cy) > 0.002;
  }, [vols, n]);
  const abrirJa = useRef<(i: number) => void>(() => {});
  const acordar = useCallback(() => { const q = e.current; if (q.raf) return; q.ant = 0; const passo = (t: number) => { q.raf = 0; if (q.abre >= 0 && Math.abs(q.s - q.abre) < 0.03) { const k = q.abre; q.abre = -1; abrirJa.current(k); } const dt = q.ant ? Math.min(0.05, (t - q.ant) / 1000) : 0.016; q.ant = t; if (desenhar(dt)) q.raf = requestAnimationFrame(passo); }; q.raf = requestAnimationFrame(passo); }, [desenhar]);
  useLayoutEffect(() => { desenhar(0); acordar(); const ro = new ResizeObserver(() => { desenhar(0); acordar(); }); ro.observe(palco.current!); const q = e.current; return () => { ro.disconnect(); cancelAnimationFrame(q.raf); q.raf = 0; }; }, [desenhar, acordar]);
  const ir = useCallback((i: number) => { e.current.abre = -1; e.current.T = Math.min(n - 1, Math.max(0, i)); acordar(); }, [n, acordar]);
  const abrir = (i: number) => { const c = els.current[i]?.querySelector(".bb-frente"); if (c) aoAbrir(vols[i]!, c.getBoundingClientRect()); };
  const trazer = (i: number) => { if (Math.abs(e.current.s - i) < 0.08) abrir(i); else { ir(i); e.current.abre = i; } };
  useEffect(() => { abrirJa.current = abrir; });
  useEffect(() => {
    const c = palco.current!, q = e.current, passo = () => c.clientWidth / (c.clientWidth > 700 ? 7.5 : 4.2);
    const baixo = (ev: PointerEvent) => { if (ev.button) return; q.arr = true; q.abre = -1; q.x0 = q.ux = ev.clientX; q.T0 = q.T; q.andou = 0; q.v = 0; q.ut = performance.now(); };
    const move = (ev: PointerEvent) => { const b = c.getBoundingClientRect(); if (ev.pointerType !== "touch" && ev.clientY > b.top && ev.clientY < b.bottom) { q.px = ((ev.clientX - b.left) / b.width - 0.5) * 2; q.py = ((ev.clientY - b.top) / b.height - 0.5) * 2; acordar(); } if (!q.arr) return; const dx = ev.clientX - q.x0; q.andou = Math.max(q.andou, Math.abs(dx)); const n0 = performance.now(); if (n0 - q.ut > 8) { q.v = (ev.clientX - q.ux) / (n0 - q.ut); q.ux = ev.clientX; q.ut = n0; } let T = q.T0 - dx / passo(); if (T < 0) T *= 0.35; if (T > n - 1) T = n - 1 + (T - n + 1) * 0.35; q.T = T; acordar(); };
    const solta = () => { if (!q.arr) return; q.arr = false; if (q.andou > 6) q.T = Math.min(n - 1, Math.max(0, Math.round(q.T - (q.v * 190) / passo()))); acordar(); }, sai = () => { q.px = q.py = 0; acordar(); };
    const roda = (ev: WheelEvent) => { if (Math.abs(ev.deltaX) <= Math.abs(ev.deltaY)) return; ev.preventDefault(); q.T = Math.min(n - 1, Math.max(0, q.T + ev.deltaX / 240)); acordar(); clearTimeout(tr); tr = window.setTimeout(() => ir(Math.round(q.T)), 140); }; let tr = 0;
    c.addEventListener("pointerdown", baixo); addEventListener("pointermove", move, { passive: true }); addEventListener("pointerup", solta); addEventListener("pointercancel", solta); c.addEventListener("pointerleave", sai); c.addEventListener("wheel", roda, { passive: false });
    return () => { clearTimeout(tr); c.removeEventListener("pointerdown", baixo); removeEventListener("pointermove", move); removeEventListener("pointerup", solta); removeEventListener("pointercancel", solta); c.removeEventListener("pointerleave", sai); c.removeEventListener("wheel", roda); };
  }, [n, acordar, ir]);
  const tecla = (ev: React.KeyboardEvent) => { const d = ev.key === "ArrowRight" ? 1 : ev.key === "ArrowLeft" ? -1 : 0; if (!d) return; ev.preventDefault(); ir(Math.round(e.current.T) + d); }, pct = Math.round(v.m.progresso ?? 0);
  return (
    <section className="bb-estante" aria-label="Estante de matérias" onKeyDown={tecla}>
      <div ref={palco} className="bb-palco" onDragStart={(ev) => ev.preventDefault()}>
        <div className="bb-prat" aria-hidden="true" />
        <div className="bb-fila">
          {vols.map((x, i) => (
            <button key={x.m.slug} ref={(el) => { els.current[i] = el; }} type="button" className="bb-livro" data-couro={x.couro} data-fora={fora === x.m.slug ? "" : undefined} data-vez={i === vez ? "" : undefined} tabIndex={i === vez ? 0 : -1} aria-label={`Abrir o livro de ${x.m.nome}`} onClick={() => { if (e.current.andou > 6) return; trazer(i); }}>
              <span className="bb-f bb-dorso"><Lombada v={x} i={i} /></span><span className="bb-f bb-frente"><Capa v={x} />{(x.m.progresso ?? 0) >= 0.5 && <i className="bb-fita" style={{ "--p": (x.m.progresso ?? 0) / 100 } as React.CSSProperties} />}</span><span className="bb-f bb-verso" data-couro={x.couro} /><span className="bb-f bb-corte" /><span className="bb-f bb-topo" /><span className="bb-f bb-sombra" />
            </button>
          ))}
        </div>
      </div>
      <div className="bb-leg">
        <div className="bb-txt" key={v.m.slug} aria-live="polite">
          <h2>{v.m.nome}</h2>
          <p>{plural(v.m.assuntos.length, "assunto", "assuntos")}, {plural(v.m.aulas, "aula", "aulas")}{v.m.minutos > 0 && `, ${formatarDuracao(v.m.minutos)}`}</p>
          {v.m.progresso !== null && <div className="bb-lido"><span><i style={{ width: `${pct}%` }} /></span>{pct ? `${pct}% concluído` : "Ainda não começou"}</div>}
        </div>
        <div className="bb-acoes">
          <button type="button" className="bb-seta" disabled={vez === 0} onClick={() => ir(vez - 1)} aria-label="Matéria anterior"><ChevronLeft aria-hidden /></button>
          <button type="button" className="bb-abrir" onClick={() => trazer(vez)} data-testid="abrir-livro">Abrir o livro</button>
          <button type="button" className="bb-seta" disabled={vez === n - 1} onClick={() => ir(vez + 1)} aria-label="Próxima matéria"><ChevronRight aria-hidden /></button>
        </div>
      </div>
    </section>
  );
}
