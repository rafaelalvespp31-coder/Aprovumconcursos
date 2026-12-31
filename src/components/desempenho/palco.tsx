"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { VISTAS, type Barras, type Modo, type Quadro, type Vista } from "@/domain/progress/painel";
import { useTema } from "@/components/tema/tema-toggle";
import { Chave, type Vidro } from "./chave";
import { Letras } from "./letras";
import { moldar } from "./molde";
import { criarCena, type Cena, type Peca } from "./vidro-3d";

/** O palco: números e barras de vidro que enchem até o resultado real; as chaves trocam a leitura e o dedo percorre as barras. */
export function Palco({ vista, modo, quadro, foco, prefixo, aoVista, aoModo, aoFoco }: { vista: Vista; modo: Modo; quadro: Quadro; foco: number | null; prefixo: string; aoVista: (v: Vista) => void; aoModo: (m: Modo) => void; aoFoco: (i: number | null) => void }) {
  const palco = useRef<HTMLDivElement>(null), tela = useRef<HTMLDivElement>(null), cena = useRef<Cena | null>(null), pecas = useRef(new Map<string, Peca[]>()), lado = useRef(1), cols = useRef<Barras | null>(null), estreou = useRef(false);
  const [medida, setMedida] = useState<{ w: number; h: number } | null>(null), [gl, setGl] = useState<boolean | null>(null), escuro = useTema() === "escuro";
  const leitura = foco === null ? quadro.geral : (quadro.itens[foco] ?? null), modos = VISTAS.find((v) => v.id === vista)!.modos;
  const vidro = useCallback<Vidro>((id, ps) => { pecas.current.set(id, ps); cena.current?.vidros([...(pecas.current.get("modo") ?? []), ...(pecas.current.get("vista") ?? [])]); }, []);

  useEffect(() => {
    const cx = tela.current!, pl = palco.current!, cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true"); cx.append(cv);
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, p = criarCena(cv, { calmo, nivel: document.documentElement.hasAttribute("data-leve") ? "performance" : (document.documentElement.dataset.nivel ?? "equilibrado"), meio: () => pl.offsetHeight * 0.42, aoPintar: () => setGl(true) }); cena.current = p;
    const medir = () => { const w = pl.offsetWidth, h = pl.offsetHeight; if (!w) return; p?.medir(w, h); setMedida((m) => (m?.w === w && m.h === h ? m : { w, h })); };
    const ro = new ResizeObserver(medir); ro.observe(pl); medir(); if (!p) { queueMicrotask(() => setGl(false)); return () => { ro.disconnect(); cv.remove(); }; }
    const io = new IntersectionObserver(([e]) => p.ver(!!e?.isIntersecting), { rootMargin: "60px" }); io.observe(pl);
    const rolar = () => { const r = pl.getBoundingClientRect(); p.rolar(Math.max(0, Math.min(1, (r.top < 0 ? -r.top : 0) / (r.height || 1)))); }; addEventListener("scroll", rolar, { passive: true });
    return () => { ro.disconnect(); io.disconnect(); removeEventListener("scroll", rolar); p.fim(); cena.current = null; cv.remove(); estreou.current = false; };
  }, []);
  useEffect(() => { cena.current?.tema(escuro); }, [escuro, medida]);

  // cada troca de leitura vira um molde novo; o vidro de antes se funde nele
  useEffect(() => {
    if (!medida) return; let morto = false; const { w, h } = medida, larga = w >= 900;
    void document.fonts.load('800 100px "Mona Sans Variable"', "0123456789%").catch(() => []).then(() => {
      if (morto) return; const m = moldar(w, h, leitura, quadro, foco, { topo: larga ? 100 : 92, base: h - (larga ? 138 : 124), barras: larga ? 140 : 104 }); cols.current = m.barras; const p = cena.current;
      if (!p) { desenhar(tela.current!.querySelector("canvas"), m, w, h, escuro); return; } p.moldar(m, lado.current, !estreou.current && medida.w === 0); estreou.current = true;
    });
    return () => { morto = true; };
  }, [medida, quadro, foco, leitura, escuro]);

  const ponto = (e: PointerEvent) => { const el = palco.current!, r = el.getBoundingClientRect(), k = el.offsetWidth / (r.width || 1); return [(e.clientX - r.left) * k, (e.clientY - r.top) * k] as const; };
  const coluna = (x: number) => { const c = cols.current; if (!c) return null; const i = Math.floor((x - c.x + (c.passo - c.largura) / 2) / c.passo); return c.de + Math.max(0, Math.min(c.n - 1, i)); };
  const gesto = useRef<{ x: number; y: number; anda: boolean } | null>(null);
  const focar = (i: number | null) => { if (i === foco) return; lado.current = (i ?? 0) >= (foco ?? 0) ? 1 : -1; navigator.vibrate?.(5); aoFoco(i); };
  const desce = (e: PointerEvent) => { const [x, y] = ponto(e); gesto.current = { x, y, anda: false }; cena.current?.dedo(x, y, true); };
  const move = (e: PointerEvent) => { const [x, y] = ponto(e); if (e.pointerType === "mouse" || gesto.current) cena.current?.dedo(x, y, true); const g = gesto.current; if (!g) return; if (!g.anda && Math.abs(x - g.x) > 8) { g.anda = true; e.currentTarget.setPointerCapture(e.pointerId); } if (g.anda) { const i = coluna(x); if (i !== null) focar(i); } };
  const sobe = (e: PointerEvent) => { const g = gesto.current; gesto.current = null; if (e.pointerType !== "mouse" || e.type === "pointerleave") cena.current?.dedo(0, 0, false); if (!g || g.anda || e.type !== "pointerup") return; const [x, y] = ponto(e), i = coluna(x), alto = palco.current!.offsetHeight; if (i === null) return; if (y > alto - 240 && y < alto - 104) focar(i); else if (quadro.geral) focar(null); };
  const n = quadro.itens.length, andar = (d: number) => { if (!n) return; const i = foco === null ? (d > 0 ? 0 : n - 1) : (foco + d + n) % n; lado.current = d; aoFoco(i); };
  const teclas = (e: KeyboardEvent) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); andar(e.key === "ArrowRight" ? 1 : -1); } else if (e.key === "Escape" && quadro.geral) aoFoco(null); };

  return (
    <section className="dp-topo" aria-label="Painel de desempenho">
      <div ref={palco} className="dp-palco" data-gl={gl === null ? undefined : gl ? "sim" : "nao"} data-testid="dp-palco">
        <div ref={tela} className="dp-tela" />
        <div className="dp-toque" onPointerDown={desce} onPointerMove={move} onPointerUp={sobe} onPointerCancel={sobe} onPointerLeave={sobe} />
        <p className="sr-only" data-testid="dp-numero">{leitura ? `${leitura.numero}: ${leitura.titulo}` : quadro.vazio}</p>
        <Chave id="modo" rotulo="Recorte" className="dc-modo" opcoes={modos as ReadonlyArray<{ id: Modo; nome: string }>} valor={modo} vidro={vidro} palco={palco} aoMudar={(m) => { lado.current = modos.findIndex((x) => x.id === m) ? 1 : -1; aoModo(m); }} />
        <Chave id="vista" rotulo="O que ver" className="dc-vista" opcoes={VISTAS} valor={vista} vidro={vidro} palco={palco} aoMudar={(v) => { const k = (y: Vista) => VISTAS.findIndex((x) => x.id === y); lado.current = k(v) > k(vista) ? 1 : -1; aoVista(v); }} />
      </div>
      <div className="dp-fala" onKeyDown={teclas}>
        {n > 1 && <button type="button" className="dp-seta" onClick={() => andar(-1)} aria-label="Anterior"><ChevronLeft aria-hidden /></button>}
        <div aria-live="polite">
          <h2 className="dp-frase" data-longa={(leitura?.titulo.length ?? 0) > 34 ? "" : undefined}><Letras>{leitura ? leitura.titulo : "Ainda sem dados"}</Letras></h2>
          <p className="dp-apoio">{leitura ? leitura.apoio : quadro.vazio}</p>
        </div>
        {n > 1 && <button type="button" className="dp-seta" onClick={() => andar(1)} aria-label="Próximo"><ChevronRight aria-hidden /></button>}
      </div>
      {leitura?.href && <div className="dp-pe"><Link href={`${prefixo}${leitura.href}`} className="dp-ir">Praticar<ArrowRight aria-hidden /></Link></div>}
    </section>
  );
}

/** Sem WebGL: o mesmo desenho, plano. */
function desenhar(cv: HTMLCanvasElement | null, m: { dados: Float32Array; w: number; h: number }, W: number, H: number, escuro: boolean) {
  const x = cv?.getContext("2d"); if (!cv || !x) return; cv.width = m.w; cv.height = m.h; const im = x.createImageData(m.w, m.h), vazio = escuro ? 70 : 205; void W;
  for (let i = 0; i < m.w * m.h; i++) { const a = Math.max(0, Math.min(1, 0.5 - m.dados[i * 4]!)), y = (((i / m.w) | 0) + 0.5) * (H / m.h), cheio = y > m.dados[i * 4 + 1]!, f = m.dados[i * 4 + 3]!; im.data[i * 4] = cheio ? 205 : vazio; im.data[i * 4 + 1] = cheio ? 10 : vazio; im.data[i * 4 + 2] = cheio ? 5 : vazio + 4; im.data[i * 4 + 3] = a * 255 * (0.4 + 0.6 * f); }
  x.putImageData(im, 0, 0);
}
