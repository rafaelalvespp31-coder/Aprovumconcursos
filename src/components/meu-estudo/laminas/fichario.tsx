"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";
import { corGL, densidade, desenhar, projetar, semMovimento, temMotor, type Camera, type Lamina, type V3 } from "./motor";
import type { Parte } from "./partes";

interface Props {
  partes: Parte[];
  /** lâmina escolhida ao abrir */
  inicial: number;
  /** cor da luz de cada lâmina */
  cor: (p: Parte) => string;
  onEscolher: (i: number) => void;
  rotulo: string;
  /** cada lâmina vale mais de uma parte: não há número para gravar */
  proporcional: boolean;
  texto: (p: Parte) => string;
}

const suave = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/**
 * O fichário: todas as lâminas em pé, em fila, como fichas numa gaveta. Arrastar para o lado folheia; a escolhida se levanta e vira de
 * frente. Pelo teclado, é um controle deslizante comum.
 */
export function Fichario({ partes, inicial, cor, onEscolher, rotulo, texto, proporcional }: Props) {
  const caixa = useRef<HTMLDivElement>(null), tela = useRef<HTMLCanvasElement>(null), marca = useRef<HTMLSpanElement>(null);
  const ir = useRef<(i: number, ms?: number) => void>(() => {});
  const [i, setI] = useState(inicial);
  const [pronto, setPronto] = useState<"nao" | "sim" | "sem">("nao");
  const dados = useRef({ partes, cor, onEscolher });
  useEffect(() => { dados.current = { partes, cor, onEscolher }; });

  useEffect(() => {
    const cx = caixa.current, cv = tela.current;
    if (!cx || !cv) return;
    if (!temMotor()) { const r = requestAnimationFrame(() => setPronto("sem")); return () => cancelAnimationFrame(r); }
    const calmo = semMovimento();
    const e = { foco: inicial, ergue: calmo ? 1 : 0, onda: calmo ? 1 : 0, luz: 0, olho: 0 };
    let raf = 0, W = 0, H = 0, escolhida = inicial, visivel = true;
    const N = () => dados.current.partes.length;

    const quadro = () => {
      raf = 0;
      if (!W || !H || !visivel) return;
      const ps = dados.current.partes, n = ps.length, asp = W / H, largo = asp > 1.35;
      // quantas lâminas cabem para cada lado antes de sumir no escuro
      const alc = largo ? 26 : 15, passo = 0.158, lam: Lamina[] = [];
      const ini = Math.max(0, Math.floor(e.foco - alc)), fim = Math.min(n - 1, Math.ceil(e.foco + alc));
      let vaos = 0; const vaoDe = new Map<number, number>();
      for (let k = ini; k <= fim; k++) { if (k > ini && ps[k]!.trail.id !== ps[k - 1]!.trail.id) vaos += 0.15; vaoDe.set(k, vaos); }
      const a = Math.floor(e.foco), fr = e.foco - a, vA = vaoDe.get(Math.max(ini, a)) ?? 0, vB = vaoDe.get(Math.min(fim, a + 1)) ?? vA, vF = vA + (vB - vA) * fr;
      for (let k = ini; k <= fim; k++) {
        const p = ps[k]!, d = k - e.foco, ad = Math.abs(d), perto = Math.exp(-((d / 0.62) ** 2));
        // abre espaço em volta da escolhida
        const abre = Math.sign(d) * suave(ad / 1.1) * 0.40;
        const x = d * passo + (vaoDe.get(k)! - vF) + abre;
        // chegada: as lâminas se levantam em onda, da esquerda para a direita
        const atraso = (k - ini) / Math.max(1, fim - ini), sobe = suave((e.ergue * 1.7 - atraso * 0.7));
        const acende = p.feita ? suave((e.onda * 1.6 - atraso * 0.6)) : 0;
        const longe = suave((alc - ad) / 7);
        lam.push({
          p: [x * 0.90, 0.5 * sobe + perto * 0.13 + (1 - sobe) * 0.02, -x * 0.52 + perto * 0.34], w: 0.76, h: 1, esp: 0.034, raio: 0.075,
          ry: -1.02 + perto * 0.86 + e.luz * 0.03, rx: (1 - sobe) * -1.45 - perto * 0.03,
          cor: corGL(dados.current.cor(p)), luz: acende, viva: p.feita ? 0 : perto * 0.9 * suave(e.onda * 2 - 1), opaca: longe * suave(sobe * 4),
        });
      }
      const de: V3 = largo ? [-0.42 + e.olho * 0.1, 1.18, 3.72] : [-0.30, 1.22, 4.55];
      const cam: Camera = { de, para: largo ? [0.02, 0.47, 0] : [0.02, 0.50, 0], fov: largo ? 0.44 : 0.46 };
      desenhar(cv, { laminas: lam, piso: -0.012, brilho: e.foco * 0.12 + e.olho * 0.3, cam });
      // o número só aparece com a lâmina assentada; no caminho, ele some
      const g = marca.current;
      if (g) { const [gx, gy] = projetar([0, 0.63, 0.36], cam, asp); g.style.left = `${gx * 100}%`; g.style.top = `${gy * 100}%`; }
      cx.toggleAttribute("data-anda", Math.abs(e.foco - Math.round(e.foco)) > 0.12 || e.onda < 0.9);
    };
    const pedir = () => { raf ||= requestAnimationFrame(quadro); };
    const marcar = () => { const k = Math.max(0, Math.min(N() - 1, Math.round(e.foco))); if (k !== escolhida) { escolhida = k; setI(k); dados.current.onEscolher(k); } };
    const medir = () => {
      const dpr = densidade(); if (!cv.clientWidth) return;
      W = cv.clientWidth; H = cv.clientHeight; const w = Math.round(W * dpr), h = Math.round(H * dpr);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      quadro();
    };
    ir.current = (k, ms = 0.6) => { gsap.to(e, { foco: Math.max(0, Math.min(N() - 1, k)), duration: calmo ? 0 : ms, ease: "power3.out", overwrite: "auto", onUpdate: () => { marcar(); pedir(); } }); };

    const ro = new ResizeObserver(medir); ro.observe(cx);
    medir();
    const pr = requestAnimationFrame(() => setPronto("sim"));
    const io = new IntersectionObserver(([x]) => { visivel = !!x?.isIntersecting; if (visivel) pedir(); }); io.observe(cx);
    const tl = calmo ? null : gsap.timeline({ onUpdate: pedir }).to(e, { ergue: 1, duration: 1.15, ease: "power2.out" }, 0.1).to(e, { onda: 1, duration: 1.2, ease: "power1.inOut" }, 0.55).from(e, { foco: Math.max(0, inicial - 5), duration: 1.5, ease: "power3.out" }, 0.1);

    // folhear: o dedo leva a fila; ao soltar, ela segue no embalo e para numa lâmina
    let x0 = 0, f0 = 0, vx = 0, xu = 0, tu = 0, id = -1, andou = 0;
    const porPx = () => Math.max(13, W / 26);
    const desce = (ev: PointerEvent) => { if (ev.button) return; tl?.progress(1); gsap.killTweensOf(e, "foco"); id = ev.pointerId; x0 = xu = ev.clientX; f0 = e.foco; vx = 0; andou = 0; tu = ev.timeStamp; };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== id) {
        if (ev.pointerType === "mouse" && !calmo) { const r = cx.getBoundingClientRect(); gsap.to(e, { olho: ((ev.clientX - r.left) / r.width - 0.5) * 2, duration: 0.8, ease: "power2.out", overwrite: "auto", onUpdate: pedir }); }
        return;
      }
      const dx = ev.clientX - x0; andou = Math.max(andou, Math.abs(dx));
      if (andou > 6 && !cx.hasPointerCapture(id)) { try { cx.setPointerCapture(id); } catch { /* ponteiro já solto */ } cx.dataset.arrasta = ""; }
      if (andou <= 6) return;
      const dt = Math.max(1, ev.timeStamp - tu); vx = vx * 0.6 + ((ev.clientX - xu) / dt) * 0.4; xu = ev.clientX; tu = ev.timeStamp;
      let f = f0 - dx / porPx(); const m = N() - 1; if (f < 0) f *= 0.25; if (f > m) f = m + (f - m) * 0.25;
      e.foco = f; marcar(); pedir();
    };
    const solta = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return; id = -1; delete cx.dataset.arrasta;
      if (ev.type === "pointercancel") return ir.current(Math.round(e.foco));
      if (andou <= 6) { // toque: a lâmina tocada vem para a frente
        const r = cv.getBoundingClientRect(), dx = ev.clientX - r.left - r.width / 2;
        return ir.current(Math.round(e.foco + (Math.abs(dx) < 34 ? 0 : (dx - Math.sign(dx) * 26) / porPx() * 0.8)));
      }
      const resto = ev.timeStamp - tu > 80 ? 0 : vx * 190;
      ir.current(Math.round(e.foco - resto / porPx()), 0.55 + Math.min(0.5, Math.abs(vx) * 0.3));
    };
    cx.addEventListener("pointerdown", desce); cx.addEventListener("pointermove", move); cx.addEventListener("pointerup", solta); cx.addEventListener("pointercancel", solta);
    return () => {
      cancelAnimationFrame(raf); cancelAnimationFrame(pr); ro.disconnect(); io.disconnect(); tl?.kill(); gsap.killTweensOf(e);
      cx.removeEventListener("pointerdown", desce); cx.removeEventListener("pointermove", move); cx.removeEventListener("pointerup", solta); cx.removeEventListener("pointercancel", solta);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a cena nasce uma vez; os dados vêm por ref
  }, [partes.length]);

  const atual = partes[i] ?? partes[0];
  return (
    <div ref={caixa} className="lm-fichario" data-gl={pronto}>
      <canvas ref={tela} aria-hidden />
      {atual && atual.trail.progress.total > 0 && !proporcional && <span className="lm-palco-marca" aria-hidden><span ref={marca} className="lm-gravado" data-ok={atual.feita ? "" : undefined}><b>{atual.i + 1}</b><span>de {atual.trail.progress.total}</span></span></span>}
      {pronto !== "sim" && <span className="lm-reserva" aria-hidden>{partes.slice(0, 60).map((p, k) => <i key={k} data-ok={p.feita ? "" : undefined} style={{ "--c": cor(p) } as React.CSSProperties} />)}</span>}
      <input type="range" min={0} max={Math.max(0, partes.length - 1)} step={1} value={i} disabled={partes.length < 2} aria-label={rotulo} aria-valuetext={atual ? texto(atual) : undefined} onChange={(e) => ir.current(Number(e.target.value), 0.4)} />
    </div>
  );
}
