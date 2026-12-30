"use client";
/* eslint-disable @next/next/no-img-element -- cenário e ícones próprios, já no tamanho de uso */
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { Caixa, Cena, PastaCena } from "./cena";
import { ALTURA, curto, LARGURA, naPagina, vaga } from "./camera";

export const BASE = "/estudo/acervo";
export interface ControlePalco { abrir: (id: string, sim: boolean, pronto?: () => void) => void }
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * O acervo: a sala (imagem renderizada) e as pastas em 3D sobre as bases. Arrastar percorre as matérias; tocar em qualquer pasta abre.
 * Cada pasta tem um botão HTML por cima, que segue a posição dela: é ele que recebe toque, teclado e leitor de tela. Sem WebGL, o próprio botão desenha a pasta.
 */
export function Palco({ pastas, inicial, aberta, onEscolher, onAbrir, ref }: { pastas: PastaCena[]; inicial: number; aberta: string | null; onEscolher: (i: number) => void; onAbrir: (id: string) => void; ref?: Ref<ControlePalco> }) {
  const raiz = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), sala = useRef<HTMLSpanElement>(null), cena = useRef<Cena | null>(null), bots = useRef(new Map<string, HTMLButtonElement>()), [modo, setModo] = useState<"espera" | "gl" | "css">("espera"), [i, setI] = useState(inicial), n = pastas.length;
  const vivo = useRef({ pastas, i, onEscolher, onAbrir, aberta }); useEffect(() => { vivo.current = { pastas, i, onEscolher, onAbrir, aberta }; });
  const medida = useCallback(() => { const r = raiz.current!, g = innerWidth >= 1000, k = sala.current!.offsetWidth / 941; return { k, cx: r.clientWidth / 2, largura: r.clientWidth, altura: tela.current!.clientHeight || r.clientHeight, grande: g }; }, []);
  const pintar = useCallback((cx: Map<string, Caixa>) => { for (const [id, b] of bots.current) { const c = cx.get(id); if (!c || !c.visivel) { b.style.visibility = "hidden"; continue; } b.style.visibility = ""; b.style.width = `${c.w}px`; b.style.height = `${c.h}px`; b.style.transform = `translate3d(${c.x.toFixed(1)}px,${c.y.toFixed(1)}px,0)`; b.style.zIndex = String(c.z); } }, []);
  // sem WebGL (ou enquanto ele não chega) as mesmas contas posicionam os botões
  const porCss = useCallback((s: number) => { const m = medida(), ps = vivo.current.pastas; pintar(new Map(ps.map((p, j) => { const v = vaga(j - s, ps.length, m.grande), a = naPagina(v.x - (LARGURA / 2) * 0.93, v.b + ALTURA, v.d), b = naPagina(v.x + (LARGURA / 2) * 0.93, v.b, v.d); return [p.id, { x: m.cx + a.x * m.k, y: a.y * m.k, w: (b.x - a.x) * m.k, h: (b.y - a.y) * m.k, z: Math.round(400 - v.d * 10), visivel: v.e > 0.6 }]; }))); }, [medida, pintar]);
  const ordem = pastas.map((p) => `${p.id}|${p.nome}|${p.cor}|${p.icone}|${p.pct}|${p.info}`).join("~");
  useLayoutEffect(() => { if (!cena.current) porCss(vivo.current.i); }, [ordem, porCss]);
  useEffect(() => {
    let fora = false; const ro = new ResizeObserver(() => { if (cena.current) cena.current.medir(medida()); else porCss(vivo.current.i); }); ro.observe(raiz.current!);
    void (async () => {
      try {
        const c = document.createElement("canvas"); if (!c.getContext("webgl2")) throw new Error("sem webgl");
        const [{ criarCena }] = await Promise.all([import("./cena"), document.fonts?.load('700 100px "Mona Sans Variable"').catch(() => {})]); if (fora) return;
        const x = await criarCena(tela.current!, { base: BASE, leve: document.documentElement.hasAttribute("data-leve"), aoPintar: pintar, aoMudar: (k) => { setI(k); vivo.current.onEscolher(k); } }); if (fora) return x.fim();
        cena.current = x; x.medir(medida()); x.pastas(vivo.current.pastas, vivo.current.i, !calmo() && !vivo.current.aberta); if (vivo.current.aberta) { const k = vivo.current.pastas.findIndex((p) => p.id === vivo.current.aberta); if (k >= 0) x.abrir(k, true, undefined, true); } setModo("gl");
      } catch { if (!fora) { setModo("css"); porCss(vivo.current.i); } }
    })();
    return () => { fora = true; ro.disconnect(); cena.current?.fim(); cena.current = null; };
  }, [medida, porCss, pintar]);
  const posto = useRef(ordem); useEffect(() => { if (posto.current === ordem) return; posto.current = ordem; const k = Math.min(vivo.current.i, vivo.current.pastas.length - 1); cena.current?.pastas(vivo.current.pastas, Math.max(0, k)); }, [ordem]);
  const ir = useCallback((k: number, dur?: number) => { const t = vivo.current.pastas.length; if (!t) return; const j = ((k % t) + t) % t; if (cena.current) cena.current.irPara(j, calmo() ? 0 : dur); else { setI(j); vivo.current.onEscolher(j); porCss(j); } }, [porCss]);
  useImperativeHandle(ref, () => ({ abrir: (id, sim, pronto) => { const k = vivo.current.pastas.findIndex((p) => p.id === id), c = cena.current; if (!c || k < 0) return pronto?.(); if (sim && Math.abs(curto(k - c.onde(), vivo.current.pastas.length)) > 0.01) c.irPara(k, 0.7); c.abrir(k, sim, pronto); } }), []);
  // arrastar para os lados percorre; a página continua rolando para cima e para baixo
  useEffect(() => {
    const el = raiz.current!; let vai = false, andou = false, x0 = 0, y0 = 0, s0 = 0, ux = 0, ut = 0, v = 0;
    const passo = () => Math.min(420, el.clientWidth * 0.42), baixo = (e: PointerEvent) => { if (e.button || vivo.current.aberta || vivo.current.pastas.length < 2) return; vai = true; andou = false; x0 = ux = e.clientX; y0 = e.clientY; ut = performance.now(); v = 0; s0 = cena.current?.onde() ?? vivo.current.i; };
    const move = (e: PointerEvent) => { if (e.pointerType !== "touch") { const b = el.getBoundingClientRect(); cena.current?.olhar(((e.clientX - b.left) / b.width - 0.5) * 2, ((e.clientY - b.top) / b.height - 0.5) * 2); } if (!vai) return; const dx = e.clientX - x0; if (!andou) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - y0)) return; andou = true; try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } } const t = performance.now(); if (t - ut > 8) { v = (e.clientX - ux) / (t - ut); ux = e.clientX; ut = t; } cena.current?.girar(s0 - dx / passo()); };
    const fim = (e: PointerEvent) => { if (!vai) return; vai = false; if (!andou) return; const dx = e.type === "pointercancel" ? 0 : e.clientX - x0; ir(Math.round(s0 - dx / passo() - v * 0.45), 0.6); setTimeout(() => { andou = false; }, 70); }, clique = (e: MouseEvent) => { if (andou) { e.preventDefault(); e.stopPropagation(); } }, sai = () => cena.current?.olhar(0, 0);
    el.addEventListener("pointerdown", baixo); el.addEventListener("pointermove", move); addEventListener("pointerup", fim); el.addEventListener("pointercancel", fim); el.addEventListener("click", clique, true); el.addEventListener("pointerleave", sai);
    return () => { el.removeEventListener("pointerdown", baixo); el.removeEventListener("pointermove", move); removeEventListener("pointerup", fim); el.removeEventListener("pointercancel", fim); el.removeEventListener("click", clique, true); el.removeEventListener("pointerleave", sai); };
  }, [ir]);
  const tecla = (e: React.KeyboardEvent) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d || aberta) return; e.preventDefault(); const k = (((vivo.current.i + d) % n) + n) % n; ir(k); bots.current.get(pastas[k]!.id)?.focus({ preventScroll: true }); };
  return (
    <>
      <div className="ac-sala" aria-hidden="true"><picture><source media="(min-width:600px)" srcSet={`${BASE}/sala-g.webp`} /><img src={`${BASE}/sala-p.webp`} alt="" width={1176} height={3375} fetchPriority="high" /></picture><span ref={sala} className="ac-regua" /></div>
      <div ref={raiz} className="ac-palco" data-modo={modo} role="group" aria-label="Pastas das matérias" onKeyDown={tecla} onDragStart={(e) => e.preventDefault()} inert={!!aberta}>
        <canvas ref={tela} aria-hidden="true" />
        {pastas.map((p, k) => (
          <button key={p.id} ref={(el) => { if (el) bots.current.set(p.id, el); else bots.current.delete(p.id); }} type="button" className="ac-pasta" data-cor={p.cor} data-testid="card-pasta" tabIndex={k === i ? 0 : -1} data-frente={k === i ? "" : undefined} aria-label={`Abrir a pasta ${p.nome}, ${p.info.replace("\n", ", ")}${p.pct === null ? "" : `, ${p.pct}% concluído`}`} onClick={() => onAbrir(p.id)}>
            {modo === "css" && <span className="ac-css"><b>{p.nome}</b><img src={`${BASE}/i-${p.icone}.webp`} alt="" width={320} height={320} /><em>{p.pct === null ? "Vazia" : `${p.pct}%`}</em></span>}
          </button>
        ))}
      </div>
      {n > 1 && !aberta && <div className="ac-vez"><button type="button" onClick={() => ir(i - 1)} aria-label="Matéria anterior"><ChevronLeft aria-hidden /></button><span aria-live="polite"><b>{pastas[i]?.nome}</b> {i + 1} de {n}</span><button type="button" onClick={() => ir(i + 1)} aria-label="Próxima matéria"><ChevronRight aria-hidden /></button></div>}
    </>
  );
}
