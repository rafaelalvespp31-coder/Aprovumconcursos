"use client";

import { forwardRef, useCallback, useEffect, useId, useLayoutEffect, useRef, type MouseEventHandler, type MutableRefObject, type ReactNode } from "react";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import { iniciarVozRadio } from "./voz-radio";
import { gsap } from "@/motion/gsap";
import { GlassEffect, type ControleVidro } from "@/components/vidro/glass-effect";
import { RETRATO } from "@/components/mentor-experiencia/retrato";
import { abrirVaga } from "./estojo/vaga";
import { ligarGiro } from "./estojo/giro";
import { trechoAtual, voarLupa, voarMarcador, type Trecho } from "./estojo/voo";
import "./aula-topo.css";

/** cada ferramenta é um instrumento em 3D (public/estojo): marca-texto, lupa, prancheta e lousa */
type Ferr = {
  icone: "marcar" | "duvida" | "revisao" | "caneta";
  titulo: string;
  sub: string;
  ligado?: boolean;
  badge?: number;
  expandido?: boolean;
  aria: string;
  tip: string;
  testid: string;
  onClick: MouseEventHandler<HTMLButtonElement>;
};

export interface AulaFerramentasProps {
  /** sem cabeçalho fixo da página para acoplar: a barra fica presa ao topo da tela */
  solta?: boolean;
  postit: Ferr;
  explicar: Ferr;
  pdf: Ferr;
  lousas: Ferr;
  /** o cartão do Mentor: o orbe de voz (ou o botão de repouso) vai dentro dele */
  mentor: ReactNode;
  mentorAtivo: boolean;
  mentorFala: boolean;
  onMentor: () => void;
  level: MutableRefObject<(() => Bands) | null>;
}

function Cartao({ f, i, radio }: { f: Ferr; i: number; radio?: boolean }) {
  return (
    <button type="button" className={`at-cartao ${f.ligado ? "is-on" : ""}`} style={{ "--bi": `var(--b${i}, 0)` } as React.CSSProperties} onMouseDown={(e) => e.preventDefault()} onClick={f.onClick} aria-label={f.aria} aria-expanded={f.expandido} title={f.tip} data-testid={f.testid} data-ferr="">
      {radio ? <canvas className="at-radio" aria-hidden /> : null}
      <span className="at-gota" data-glass={f.ligado ? "" : undefined} aria-hidden /><i className="at-sol" aria-hidden />
      <span className="at-arte" aria-hidden><i className="at-obj" data-obj={f.icone} style={{ backgroundImage: `url(/estojo/${f.icone}.webp)` }} /></span>
      <b>{f.titulo}</b>
      <small className="at-so-leitor">{f.sub}</small>
      {f.badge ? <span className="at-badge" aria-hidden>{f.badge}</span> : null}
    </button>
  );
}

/**
 * Barra de ferramentas da aula, em vidro líquido (GlassEffect): post-it, explicar, PDF, lousas e Mentor. Debaixo do dedo (ou do ponteiro)
 * o vidro incha numa lente que corre pela barra; dá para tocar direto ou deslizar e soltar na ferramenta. A ferramenta em uso vira uma
 * gota vermelha. Aberta, a gota do Mentor está unida à barra; ao rolar, a barra encolhe e a gota se solta.
 */
export const AulaFerramentas = forwardRef<HTMLDivElement, AulaFerramentasProps>(function AulaFerramentas({ solta, postit, explicar, pdf, lousas, mentor, mentorAtivo, mentorFala, onMentor, level }, ref) {
  const raiz = useRef<HTMLDivElement | null>(null);
  const esfera = useRef<HTMLImageElement>(null), pecas = useRef<HTMLDivElement>(null), lupa = useRef<HTMLSpanElement>(null), vidro = useRef<ControleVidro>(null);
  const turb = useRef<SVGFETurbulenceElement>(null);
  const desloc = useRef<SVGFEDisplacementMapElement>(null);
  const filtroId = `atdef${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const juntar = useCallback((el: HTMLDivElement | null) => {
    raiz.current = el;
    if (typeof ref === "function") ref(el); else if (ref) ref.current = el;
  }, [ref]);

  // os instrumentos giram com o dedo, a rolagem e a inclinação do aparelho
  useEffect(() => { const p = pecas.current; return p ? ligarGiro(p, [...p.querySelectorAll<HTMLElement>(".at-obj")]) : undefined; }, []);
  // e saem da barra para trabalhar no texto: o marca-texto passa pelo trecho, a lupa o percorre
  useEffect(() => {
    const obj = (n: string) => pecas.current?.querySelector<HTMLElement>(`[data-obj="${n}"]`) ?? null, marcou = (e: Event) => voarMarcador(obj("marcar"), (e as CustomEvent<Trecho | null>).detail), explica = (e: Event) => voarLupa(obj("duvida"), (e as CustomEvent<Trecho | null>).detail);
    window.addEventListener("aprovum:marcou", marcou); window.addEventListener("aprovum:explicando", explica); return () => { window.removeEventListener("aprovum:marcou", marcou); window.removeEventListener("aprovum:explicando", explica); };
  }, []);
  // com um trecho selecionado, o marca-texto e a lupa se levantam: são eles que trabalham com trecho
  useEffect(() => {
    let t = 0; const ver = () => { clearTimeout(t); t = window.setTimeout(() => { const s = getSelection(), e = s && !s.isCollapsed && s.toString().trim().length > 1 ? s.anchorNode?.parentElement : null; raiz.current?.toggleAttribute("data-trecho", !!e?.closest(".ap-md, .ap-secao") && !!trechoAtual()); }, 160); };
    document.addEventListener("selectionchange", ver); return () => { clearTimeout(t); document.removeEventListener("selectionchange", ver); };
  }, []);

  // com o Mentor em conversa: a esfera, o sinal de rádio e os cartões seguem a voz (energia real do áudio)
  useEffect(() => {
    if (!mentorAtivo || !raiz.current) return;
    return iniciarVozRadio({ raiz: raiz.current, esfera: esfera.current, turbulencia: turb.current, deslocamento: desloc.current, filtroId, level });
  }, [mentorAtivo, level, filtroId]);

  // a entrada: a barra escorre para fora da gota do Mentor, uma vez, quando a aula abre
  useLayoutEffect(() => {
    const p = pecas.current; if (!p || matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.hasAttribute("data-leve")) return;
    const ctx = gsap.context(() => {
      gsap.timeline({ delay: 0.25, onUpdate: () => vidro.current?.acompanhar(90), onComplete: () => vidro.current?.acompanhar(400) })
        .fromTo(p, { marginLeft: "66%" }, { marginLeft: "0%", duration: 0.95, ease: "power3.inOut", clearProps: "marginLeft" }, 0)
        .fromTo(".at-arte", { opacity: 0, y: -54, rotate: -26 }, { opacity: 1, y: 0, rotate: 0, duration: 0.85, stagger: { each: 0.09, from: "end" }, ease: "bounce.out", clearProps: "opacity,transform" }, 0.4)
        .fromTo(".at-cartao b", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, stagger: { each: 0.06, from: "end" }, ease: "power2.out", clearProps: "opacity,transform" }, 0.5);
    }, p);
    return () => ctx.revert();
  }, []);
  // a gota da ferramenta em uso nasce e some com o vidro acompanhando
  const uso = [postit, explicar, pdf, lousas].map((f) => (f.ligado ? 1 : 0)).join("");
  useEffect(() => { vidro.current?.acompanhar(520); }, [uso]);

  // ---------- a lente: segue o dedo, aumenta o que está perto e, ao soltar, escolhe ----------
  useEffect(() => {
    const p = pecas.current, l = lupa.current; if (!p || !l) return; const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, botoes = [...p.querySelectorAll<HTMLButtonElement>("[data-ferr]")];
    let caixa: DOMRect | null = null, meios: number[] = [], de: HTMLButtonElement | null = null, x0 = 0, andou = false, dentro = false, engole = false, moveFora: ((e: PointerEvent) => void) | null = null; const vaiX = gsap.quickTo(l, "x", { duration: 0.28, ease: "power3" }), vaiG = gsap.quickTo(l, "--g", { duration: 0.34, ease: "back.out(1.8)" });
    const perto = (x: number) => botoes.reduce((m, b, i) => (Math.abs(meios[i]! - x) < Math.abs(meios[botoes.indexOf(m)]! - x) ? b : m), botoes[0]!);
    const seguir = (x: number, g: number) => {
      if (calmo || !caixa) return; const px = Math.min(caixa.width - 30, Math.max(30, x - caixa.left)); if (dentro) vaiX(px); else { vaiX(px, px); dentro = true; } vaiG(g); vidro.current?.acompanhar(420);
      botoes.forEach((b, i) => { const q = Math.max(0, 1 - Math.abs(meios[i]! - caixa!.left - px) / 78); b.style.setProperty("--q", (q * q * (3 - 2 * q) * g).toFixed(3)); });
    };
    const medir = () => { caixa = p.getBoundingClientRect(); meios = botoes.map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; }); };
    const largar = () => { de = null; dentro = false; delete p.dataset.lupa; vaiG(0); vidro.current?.acompanhar(620); botoes.forEach((b) => { b.style.setProperty("--q", "0"); delete b.dataset.alvo; }); };
    const baixo = (e: PointerEvent) => { if (e.button) return; medir(); de = perto(e.clientX); x0 = e.clientX; andou = false; engole = false; p.dataset.lupa = ""; seguir(e.clientX, 1); if (e.pointerType === "touch") try { navigator.vibrate?.(6); } catch { /* sem resposta tátil */ } };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "touch" && !de) { if (!caixa || !dentro) medir(); seguir(e.clientX, 0.62); return; } // ponteiro passando
      if (!de) return; if (Math.abs(e.clientX - x0) > 12) andou = true; seguir(e.clientX, 1); const a = perto(e.clientX); if (andou) botoes.forEach((b) => { if (b === a) b.dataset.alvo = ""; else delete b.dataset.alvo; });
    };
    const sobe = (e: PointerEvent) => {
      const saiu = de, a = saiu && andou ? perto(e.clientX) : null, valeu = !!a && !!caixa && Math.abs(e.clientY - caixa.top - caixa.height / 2) < 70; if (!saiu) return; largar();
      // deslizou até outra ferramenta: o clique vai para ela, e o clique natural da primeira não conta
      if (a) { engole = true; setTimeout(() => { engole = false; }, 60); if (valeu) { engole = false; a.click(); engole = true; } }
    };
    const clique = (e: MouseEvent) => { if (engole) { e.preventDefault(); e.stopPropagation(); engole = false; } }, sai = () => { if (!de) largar(); };
    p.addEventListener("pointerdown", baixo); p.addEventListener("pointermove", move); window.addEventListener("pointermove", (moveFora = (e: PointerEvent) => { if (de && !p.contains(e.target as Node)) move(e); }), { passive: true }); window.addEventListener("pointerup", sobe); window.addEventListener("pointercancel", largar); p.addEventListener("pointerleave", sai); p.addEventListener("click", clique, true);
    return () => { p.removeEventListener("pointerdown", baixo); p.removeEventListener("pointermove", move); window.removeEventListener("pointermove", moveFora!); window.removeEventListener("pointerup", sobe); window.removeEventListener("pointercancel", largar); p.removeEventListener("pointerleave", sai); p.removeEventListener("click", clique, true); gsap.killTweensOf(l); };
  }, []);

  return (
    <div ref={juntar} className={`at-ferr ${solta ? "is-solta" : ""} ${mentorAtivo ? "is-ativo" : ""} ${mentorAtivo && mentorFala ? "is-fala" : ""}`} data-st data-testid="st-dock">
      <svg className="at-so-leitor" width="0" height="0" aria-hidden focusable="false">
        <filter id={filtroId} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
          <feTurbulence ref={turb} type="fractalNoise" baseFrequency="0.03 0.034" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap ref={desloc} in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      <GlassEffect ref={vidro} spacing={13} />
      <h2 className="at-so-leitor">Barra de ferramentas</h2>
      <div className="at-grade" role="toolbar" aria-label="Barra de ferramentas de estudo">
        <div ref={pecas} className="at-pecas" data-glass="">
          <span ref={lupa} className="at-lupa" data-glass="" aria-hidden />
          <Cartao f={postit} i={0} radio={mentorAtivo} />
          <Cartao f={explicar} i={1} radio={mentorAtivo} />
          <Cartao f={pdf} i={2} radio={mentorAtivo} />
          <Cartao f={lousas} i={3} radio={mentorAtivo} />
          {/* ao rolar, abre-se aqui o lugar do anel de progresso da leitura */}
          <span className="at-vaga" ref={abrirVaga} />
        </div>
        {/* o mesmo cristal da página inicial; com o Mentor falando ele pulsa e se deforma com a voz */}
        <div className="at-mentor" data-glass="" data-glass-toque="">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <span className="at-globo"><img ref={esfera} className="at-esfera" src={RETRATO} alt="" width={1000} height={1000} decoding="async" draggable={false} /></span>
          <div className="at-mentor-orbe">{mentor}</div>
          <button type="button" className="at-mentor-b" onClick={onMentor} aria-label={mentorAtivo ? "Encerrar conversa com o Mentor" : "Falar com o Mentor"}><b>{mentorAtivo ? "Encerrar" : "Mentor"}</b></button>
        </div>
      </div>
    </div>
  );
});
