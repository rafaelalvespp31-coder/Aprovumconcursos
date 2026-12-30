"use client";

import { useEffect, useId, useImperativeHandle, useRef, type Ref } from "react";
import { contorno, distancia, type Peca } from "./contorno";
import { ligarTom } from "./tom";
import "./glass-effect.css";

/**
 * O efeito do expo-glass-effect (Liquid Glass) refeito para a web. A biblioteca é nativa do iOS e não roda em página; aqui estão as
 * mesmas ideias: material "regular" que se adapta ao que passa atrás, peças que reagem ao toque (isInteractive) e um contêiner que
 * funde peças próximas (GlassContainer, `spacing`).
 *
 * Uso: `<GlassEffect spacing={14} />` como primeiro filho de um contêiner posicionado; cada peça de vidro é um descendente com
 * `data-glass` (e `data-glass-toque` se reage ao dedo). `data-glass-furo` faz o contrário: o vidro se abre em volta do elemento. O contêiner recebe `data-tom="escuro"` quando o fundo atrás é escuro.
 */
export interface ControleVidro {
  /** Aperta uma peça como se o dedo estivesse nela (para toques que caem em outro elemento por cima). */
  apertar: (peca: HTMLElement | null, sim: boolean) => void;
  /** Redesenha a cada quadro por `ms`, enquanto uma peça ou um encaixe anda por animação própria. */
  acompanhar: (ms: number) => void;
  /** Peças como estão neste instante (com as molas), em px a partir do canto da camada, que começa `folga` px fora do contêiner. */
  pecas: () => { pecas: Peca[]; folga: number };
}
interface Mola { e: number; ve: number; te: number; x: number; vx: number; tx: number; y: number; vy: number; ty: number }
/** raio do canto em px; porcentagem é da largura da peça */
const raioDe = (r: string, w: number) => (parseFloat(r) || 0) * (r.includes("%") ? w / 100 : 1);
const FOLGA = 30; // px em volta do contêiner para a peça poder crescer e a sombra cair

export function GlassEffect({ spacing = 14, nascer, ref }: { spacing?: number; /** seletor da peça que brota do vidro na entrada */ nascer?: string; ref?: Ref<ControleVidro> }) {
  const camada = useRef<HTMLDivElement>(null), fundo = useRef<HTMLDivElement>(null), filtro = useRef<SVGFilterElement>(null), id = `gx${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const controle = useRef<ControleVidro>({ apertar: () => {}, acompanhar: () => {}, pecas: () => ({ pecas: [], folga: FOLGA }) });
  useImperativeHandle(ref, () => ({ apertar: (p, s) => controle.current.apertar(p, s), acompanhar: (ms) => controle.current.acompanhar(ms), pecas: () => controle.current.pecas() }), []);

  useEffect(() => {
    const cx = camada.current!, vidro = fundo.current!, pai = cx.parentElement!, calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tracos = [...cx.querySelectorAll<SVGPathElement>("[data-traco]")], molas = new Map<HTMLElement, Mola>();
    let raf = 0, antes = 0, ate = 0, W = 0, H = 0, ultimo = "", tm = 0, vivo = true, estreia = !!nascer && !calmo;
    const mola = (el: HTMLElement) => { let m = molas.get(el); if (!m) { m = { e: 0, ve: 0, te: 0, x: 0, vx: 0, tx: 0, y: 0, vy: 0, ty: 0 }; if (estreia && el.matches(nascer!)) { m.e = -26; m.y = 22; estreia = false; } molas.set(el, m); } return m; };
    const pecas = () => {
      const o = cx.getBoundingClientRect(), z = o.width / (cx.offsetWidth || 1) || 1; W = cx.offsetWidth; H = cx.offsetHeight; const ps: Peca[] = [];
      for (const el of pai.querySelectorAll<HTMLElement>("[data-glass]")) {
        const b = el.getBoundingClientRect(); if (!b.width) continue; const m = mola(el), w = b.width / z + m.e * 2, h = b.height / z + m.e * 2; if (w < 4 || h < 4) continue;
        ps.push({ x: (b.left - o.left) / z - m.e + m.x, y: (b.top - o.top) / z - m.e + m.y, w, h, r: Math.min(w / 2, h / 2, raioDe(getComputedStyle(el).borderTopLeftRadius, b.width / z) + m.e) });
      }
      for (const el of pai.querySelectorAll<HTMLElement>("[data-glass-furo]")) {
        const b = el.getBoundingClientRect(), op = Number(getComputedStyle(el).opacity); if (!b.width || op < 0.02) continue; const f = (Number(el.dataset.glassFuro) || 5) * op - (1 - op) * (b.width / z / 2), w = b.width / z + f * 2; if (w < 4) continue;
        ps.push({ x: (b.left - o.left) / z - f, y: (b.top - o.top) / z - f, w, h: b.height / z + f * 2, r: w / 2, furo: true });
      }
      return ps;
    };
    // borda que dobra a imagem de trás (só o Chromium aceita filtro SVG no backdrop-filter; no iPhone fica o vidro em CSS)
    const marcas = (navigator as Navigator & { userAgentData?: { brands?: { brand: string }[] } }).userAgentData?.brands, refrata = !!marcas?.some((b) => b.brand === "Chromium");
    const lente = () => {
      const ps = pecas(), f = filtro.current, img = f?.querySelector("feImage"); if (!vivo || !f || !img || !ps.length) return;
      const w = Math.ceil(W / 2), h = Math.ceil(H / 2), c = document.createElement("canvas"), g = c.getContext("2d"); if (!g) return; c.width = w; c.height = h; const px = g.createImageData(w, h), faixa = 17, k = spacing * 2;
      for (let j = 0, i = 0; j < h; j++) for (let a = 0; a < w; a++, i += 4) {
        const x = a * 2 + 1, y = j * 2 + 1, d = distancia(ps, k, x, y); let r = 128, v = 128;
        if (d < 2 && d > -faixa) { const gx = distancia(ps, k, x + 1, y) - d, gy = distancia(ps, k, x, y + 1) - d, q = (1 + Math.min(0, d) / faixa) ** 2 * 127; r = 128 - gx * q; v = 128 - gy * q; }
        px.data[i] = r; px.data[i + 1] = v; px.data[i + 2] = 128; px.data[i + 3] = 255;
      }
      g.putImageData(px, 0, 0); for (const n of [f, img]) { n.setAttribute("x", "0"); n.setAttribute("y", "0"); n.setAttribute("width", String(W)); n.setAttribute("height", String(H)); } img.setAttribute("href", c.toDataURL()); vidro.style.setProperty("--lente", `url(#${id})`);
    };
    const desenhar = () => { const d = contorno(pecas(), spacing * 2, W, H); if (!d || d === ultimo) return; ultimo = d; vidro.style.clipPath = `path("${d}")`; tracos.forEach((t) => t.setAttribute("d", d)); cx.dataset.on = ""; if (refrata) { clearTimeout(tm); tm = window.setTimeout(lente, 140); } };
    const passo = (t: number) => {
      const dt = Math.min(0.032, (t - (antes || t - 16)) / 1000); antes = t; let mexe = false;
      for (const m of molas.values()) for (const [p, v, a] of [["e", "ve", "te"], ["x", "vx", "tx"], ["y", "vy", "ty"]] as const) { const f = (m[a] - m[p]) * 420 - m[v] * 21; m[v] += f * dt; m[p] += m[v] * dt; if (Math.abs(m[a] - m[p]) < 0.05 && Math.abs(m[v]) < 1) { m[p] = m[a]; m[v] = 0; } else mexe = true; }
      desenhar(); if (mexe || t < ate) raf = requestAnimationFrame(passo); else raf = antes = 0;
    };
    /** acorda o desenho; `ms` cobre transições de CSS em andamento */
    const acordar = (ms = 0) => { ate = Math.max(ate, performance.now() + ms); if (!raf && !document.hidden) raf = requestAnimationFrame(passo); };

    const solta = () => { for (const m of molas.values()) m.te = m.tx = m.ty = 0; acordar(); };
    const segue = (el: HTMLElement, x: number, y: number) => { const b = el.getBoundingClientRect(), m = mola(el), l = (v: number) => 5 * Math.tanh(v / 60); m.te = b.width > 140 ? 1.6 : 3; m.tx = l(x - b.left - b.width / 2) * (b.width > 140 ? 0.45 : 1); m.ty = l(y - b.top - b.height / 2); acordar(); };
    let com: HTMLElement | null = null;
    const baixo = (e: PointerEvent) => { com = (e.target as Element).closest?.<HTMLElement>("[data-glass-toque]") ?? null; if (com && !calmo) segue(com, e.clientX, e.clientY); };
    const move = (e: PointerEvent) => { if (com && !calmo) segue(com, e.clientX, e.clientY); }, sobe = () => { if (com) { com = null; solta(); } };
    pai.addEventListener("pointerdown", baixo); window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("pointerup", sobe); window.addEventListener("pointercancel", sobe);
    controle.current = { apertar: (p, sim) => { if (!p || calmo) return; mola(p).te = sim ? -3.5 : 0; acordar(); }, acompanhar: acordar, pecas: () => ({ pecas: pecas(), folga: FOLGA }) };

    const ro = new ResizeObserver(() => acordar(60)); ro.observe(pai); pai.querySelectorAll("[data-glass]").forEach((e) => ro.observe(e));
    const mo = new MutationObserver(() => acordar(520)); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-st-compacta", "data-tema"] });
    desenhar(); acordar(700); const tom = ligarTom(pai);
    return () => { vivo = false; cancelAnimationFrame(raf); clearTimeout(tm); ro.disconnect(); mo.disconnect(); tom(); pai.removeEventListener("pointerdown", baixo); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", sobe); window.removeEventListener("pointercancel", sobe); };
  }, [spacing, nascer, id]);

  return (
    <div ref={camada} className="gx" style={{ inset: -FOLGA }} aria-hidden="true">
      <svg className="gx-sombra"><defs><mask id={`${id}m`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%"><rect width="100%" height="100%" fill="#fff" /><path data-traco="" fill="#000" /></mask></defs><g mask={`url(#${id}m)`}><path data-traco="" className="gx-cai" /></g></svg>
      <div ref={fundo} className="gx-vidro">
        <svg>
          <defs>
            <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".3" stopColor="#fff" stopOpacity=".28" /><stop offset=".68" stopColor="#fff" stopOpacity=".2" /><stop offset="1" stopColor="#fff" stopOpacity=".95" /></linearGradient>
            <filter ref={filtro} id={id} filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" colorInterpolationFilters="sRGB"><feImage result="mapa" preserveAspectRatio="none" /><feDisplacementMap in="SourceGraphic" in2="mapa" scale="44" xChannelSelector="R" yChannelSelector="G" /></filter>
          </defs>
          <path data-traco="" className="gx-corpo" /><path data-traco="" className="gx-fio" stroke={`url(#${id}f)`} />
        </svg>
      </div>
    </div>
  );
}
