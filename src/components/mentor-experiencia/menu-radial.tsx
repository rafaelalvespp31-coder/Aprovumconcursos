"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type CSSProperties, type Ref } from "react";
import { CalendarDays, ChartNoAxesColumn, Lightbulb, ListChecks, MessageCircle, RefreshCw, Route, Target, type LucideIcon } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { GlassEffect, type ControleVidro } from "@/components/vidro/glass-effect";
import type { MentorData } from "@/components/mentor/types";
import { linhaDaAcao } from "./leitura";
import { RETRATO } from "./retrato";
import { itensDaRoda, medirRoda, placa, RECURSOS, vencidas, type RecursoId } from "./recursos";

/**
 * O menu da esfera, em dois vidros. Oito placas foscas (glassmorphism) formam um anel em volta do cristal e desfocam os nervos ampliados que
 * passam atrás delas; em volta de tudo corre uma moldura de vidro líquido (GlassEffect). Uma gota dá a volta na moldura acendendo as placas
 * e depois segue o dedo: dá para tocar direto ou girar em volta da esfera e soltar. Quem abre cada recurso é a experiência.
 */
const ICONE: Record<RecursoId, LucideIcon> = { conversar: MessageCircle, plano: Route, questoes: ListChecks, revisao: RefreshCw, desempenho: ChartNoAxesColumn, planejamento: CalendarDays, objetivos: Target, dicas: Lightbulb };
const calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches, N = RECURSOS.length, PASSO = 360 / N;
export interface ControleMenu { /** recolhe a roda para dentro da esfera */ recolher: (dur?: number) => void }

export function MenuRadial({ centro, dados, atraso, aoEscolher, ref }: {
  /** a esfera: a roda se forma em volta dela */ centro: React.RefObject<HTMLElement | null>;
  dados: MentorData | null; /** segundos até o vidro sair */ atraso: number;
  aoEscolher: (id: RecursoId, rotulo: DOMRect, x: number, y: number) => void; ref?: Ref<ControleMenu>;
}) {
  const raiz = useRef<HTMLElement>(null), roda = useRef<HTMLDivElement>(null), lente = useRef<HTMLSpanElement>(null), vidro = useRef<ControleVidro>(null), escolheu = useRef(false), atrasoIni = useRef(atraso), aberta = useRef(false), [foco, setFoco] = useState<number | null>(null), ultimo = useRef<number | null>(null);
  const placas = () => [...roda.current!.querySelectorAll<SVGGElement>(".mr-placa")];
  const botoes = () => [...roda.current!.querySelectorAll<HTMLButtonElement>(".mr-no")];
  /** a lente está em `ang` graus (0 = alto, horário) com força `g`; os itens perto dela crescem */
  const lupa = useRef({ ang: 0, g: 0 });
  const pintar = useCallback(() => {
    const l = lente.current, r = roda.current; if (!l || !r) return; const { ang, g } = lupa.current; l.style.setProperty("--g", String(Math.max(0, g))); l.style.rotate = `${ang}deg`; vidro.current?.acompanhar(80); const pl = placas();
    botoes().forEach((b, i) => { const d = Math.abs(((((ang - i * PASSO) % 360) + 540) % 360) - 180), q = Math.max(0, 1 - d / 40), v = (q * q * (3 - 2 * q) * Math.min(1, g)).toFixed(3); b.style.setProperty("--q", v); pl[i]!.style.setProperty("--q", v); });
  }, []);
  const medir = useCallback(() => {
    const el = raiz.current, r = roda.current, c = centro.current; if (!el || !r || !c) return; const a = el.getBoundingClientRect(), o = c.getBoundingClientRect(), m = medirRoda(a.width, a.height), s = r.style;
    s.left = `${o.left - a.left + o.width / 2}px`; s.top = `${o.top - a.top + o.height / 2}px`; for (const [k, v] of [["--d", m.d], ["--furo", m.furo * 2], ["--r", (m.d / 2 + m.r1) / 2], ["--tl", m.lente], ["--l", m.l], ["--letra", m.letra], ["--ic", m.icone]] as const) s.setProperty(k, `${v}px`);
    // o recorte do desfoque é a soma das oito placas; o SVG desenha a luz e as bordas de cada uma
    const canto = m.d * 0.034, c0 = m.d / 2, formas = RECURSOS.map((_, i) => placa(i, m.r0, m.r1, m.vao, canto)); placas().forEach((g, i) => g.querySelectorAll("path").forEach((x) => x.setAttribute("d", formas[i]!)));
    r.querySelector(".mr-vidro")!.setAttribute("viewBox", `${-c0} ${-c0} ${m.d} ${m.d}`); r.querySelector<HTMLElement>(".mr-fosco")!.style.clipPath = `path("${RECURSOS.map((_, i) => placa(i, m.r0, m.r1, m.vao, canto, N, c0)).join("")}")`;
    const p = itensDaRoda(m.itens); botoes().forEach((b, i) => { b.style.setProperty("--x", `${p[i]!.x}px`); b.style.setProperty("--y", `${p[i]!.y}px`); }); vidro.current?.acompanhar(160);
  }, [centro]);

  useLayoutEffect(() => {
    medir(); const el = raiz.current!, r = roda.current!; if (calmo()) { gsap.set(el, { autoAlpha: 1 }); aberta.current = true; return; }
    const ctx = gsap.context(() => {
      const l = botoes(), p = lupa.current, partes = l.map((b) => b.querySelectorAll("svg,b"));
      gsap.timeline({ id: "menu-radial", delay: atrasoIni.current, onUpdate: () => { pintar(); vidro.current?.acompanhar(90); }, onComplete: () => { aberta.current = true; vidro.current?.acompanhar(400); } })
        .set(el, { autoAlpha: 1 }, 0).fromTo(r, { "--abre": 0 }, { "--abre": 1, duration: 0.85, ease: "back.out(1.35)" }, 0)
        .fromTo(".mr-fosco", { opacity: 0 }, { opacity: 1, duration: 0.5, ease: "none", clearProps: "opacity" }, 0.3).fromTo(".mr-nervos", { opacity: 0, scale: 0.5, rotation: -50 }, { opacity: 1, scale: 1, rotation: 0, duration: 1.2, ease: "power3.out", clearProps: "transform,opacity" }, 0)
        .fromTo(placas(), { opacity: 0, scale: 0.55 }, { opacity: 1, scale: 1, duration: 0.5, stagger: 0.062, ease: "back.out(1.7)", transformOrigin: "50% 50%", clearProps: "transform,opacity" }, 0.24)
        .fromTo(p, { ang: -30, g: 0 }, { ang: 360, duration: 1.15, ease: "power2.inOut" }, 0.18).to(p, { g: 1, duration: 0.3, ease: "power2.out" }, 0.18).to(p, { g: 0, duration: 0.42, ease: "power2.in" }, 0.98)
        // cada porta acende quando a lente passa por ela
        .fromTo(".mr-no>i", { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2.4)", clearProps: "transform,opacity" }, 0.72)
        .fromTo(partes.map((x) => x[0]!), { opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, duration: 0.42, stagger: 0.062, ease: "back.out(2.2)", clearProps: "transform,opacity" }, 0.34)
        .fromTo(partes.map((x) => x[1]!), { opacity: 0, y: -6, filter: "blur(4px)" }, { opacity: 1, y: 0, filter: "blur(0px)", duration: 0.36, stagger: 0.062, ease: "power2.out", clearProps: "transform,opacity,filter" }, 0.42)
        .fromTo(".mr-recado", { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.45, ease: "power3.out", clearProps: "transform,opacity" }, 0.8);
    }, el);
    return () => ctx.revert();
  }, [medir, pintar]);
  useEffect(() => { const ro = new ResizeObserver(medir); ro.observe(raiz.current!); return () => ro.disconnect(); }, [medir]);

  const recolher = useCallback((dur = 0.32) => {
    const r = roda.current; if (calmo() || !r) return; gsap.getById("menu-radial")?.kill(); gsap.killTweensOf(lupa.current); gsap.to(lupa.current, { g: 0, duration: dur * 0.5, onUpdate: pintar });
    gsap.to(r.querySelectorAll(".mr-no:not([data-escolhido]) :is(svg,b,i)"), { opacity: 0, duration: dur * 0.45, ease: "none", overwrite: true }); gsap.to(r.querySelectorAll(".mr-placa:not([data-escolhido]),.mr-fosco,.mr-nervos"), { opacity: 0, duration: dur * 0.7, ease: "none", overwrite: true }); gsap.to(r, { "--abre": 0, duration: dur, delay: 0.03, ease: "power3.in", overwrite: true, onUpdate: () => vidro.current?.acompanhar(90) }); gsap.to(raiz.current!.querySelector(".mr-recado"), { opacity: 0, duration: 0.14, overwrite: true });
  }, [pintar]);
  useImperativeHandle(ref, () => ({ recolher }), [recolher]);

  const tocar = (i: number, b: HTMLButtonElement) => {
    if (escolheu.current) return; escolheu.current = true; const id = RECURSOS[i]!.id, r = b.querySelector("b")!.getBoundingClientRect(), o = b.getBoundingClientRect(), x = o.left + o.width / 2, y = o.top + o.height / 2; b.dataset.escolhido = placas()[i]!.dataset.escolhido = ""; if (calmo()) return aoEscolher(id, r, x, y);
    gsap.killTweensOf(lupa.current); const p = lupa.current, alvo = i * PASSO; p.ang = alvo + ((((p.ang - alvo) % 360) + 540) % 360) - 180; gsap.to(p, { ang: alvo, g: 1.12, duration: 0.26, ease: "back.out(1.8)", onUpdate: pintar });
    gsap.delayedCall(0.3, () => recolher(0.26)); gsap.delayedCall(0.5, () => aoEscolher(id, r, x, y));
  };

  // ---------- a lente segue o dedo em volta da esfera ----------
  useEffect(() => {
    const r = roda.current!; if (calmo()) return; let de = false, andou = false, ang0 = 0, engole = false, dentro = false; const p = lupa.current;
    const angulo = (e: PointerEvent) => { const b = r.getBoundingClientRect(); return { a: (Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)) * 180) / Math.PI, d: Math.hypot(e.clientX - b.left - b.width / 2, e.clientY - b.top - b.height / 2) / (b.width / 2 || 1) }; };
    const seguir = (a: number, g: number) => { const alvo = p.ang + ((((a - p.ang) % 360) + 540) % 360) - 180; if (!dentro) { dentro = true; p.ang = alvo; } gsap.to(p, { ang: alvo, duration: 0.24, ease: "power3.out", overwrite: "auto", onUpdate: pintar }); gsap.to(p, { g, duration: 0.3, ease: "back.out(1.7)", overwrite: "auto", onUpdate: pintar }); const i = ((Math.round(a / PASSO) % N) + N) % N; if (i !== ultimo.current) { ultimo.current = i; setFoco(i); if (de && andou) try { navigator.vibrate?.(5); } catch { /* sem resposta tátil */ } } return i; };
    const largar = () => { de = dentro = false; ultimo.current = null; setFoco(null); if (!escolheu.current) gsap.to(p, { g: 0, duration: 0.34, ease: "power2.out", overwrite: true, onUpdate: pintar }); };
    const vale = () => aberta.current && !escolheu.current;
    const baixo = (e: PointerEvent) => { if (e.button || !vale()) return; const q = angulo(e); if (q.d > 1.04 || q.d < 0.41) return; de = true; andou = false; engole = false; ang0 = q.a; r.dataset.gira = ""; seguir(q.a, 1); };
    const move = (e: PointerEvent) => { if (!vale()) return; if (!de) { if (e.pointerType === "touch") return; const q = angulo(e); if (q.d < 1.04 && q.d > 0.41) seguir(q.a, 0.7); else if (dentro) largar(); return; } const q = angulo(e); if (Math.abs(((((q.a - ang0) % 360) + 540) % 360) - 180) > 14) andou = true; seguir(q.a, 1); };
    const sobe = (e: PointerEvent) => { delete r.dataset.gira; if (!de) return; const q = angulo(e), girou = andou; if (girou && q.d > 0.3 && q.d < 1.5) { const i = ((Math.round(q.a / PASSO) % N) + N) % N, b = botoes()[i]!; de = false; engole = true; setTimeout(() => { engole = false; }, 80); tocar(i, b); setFoco(null); } else { engole = girou; largar(); } };
    const clique = (e: MouseEvent) => { if (engole) { engole = false; e.preventDefault(); e.stopPropagation(); } }, cancela = () => { delete r.dataset.gira; largar(); };
    r.addEventListener("pointerdown", baixo); window.addEventListener("pointermove", move, { passive: true }); window.addEventListener("pointerup", sobe); window.addEventListener("pointercancel", cancela); window.addEventListener("click", clique, true);
    return () => { r.removeEventListener("pointerdown", baixo); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", sobe); window.removeEventListener("pointercancel", cancela); window.removeEventListener("click", clique, true); gsap.killTweensOf(p); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- os gestos se ligam uma vez; tocar() só usa refs e aoEscolher da abertura
  }, [pintar]);
  // teclado: as setas giram a roda
  const seta = (e: React.KeyboardEvent, i: number) => { const p = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0; if (!p) return; e.preventDefault(); botoes()[(i + p + N) % N]!.focus(); };
  const focar = (i: number | null) => { setFoco(i); if (calmo() || escolheu.current) return; const p = lupa.current; if (i === null) { gsap.to(p, { g: 0, duration: 0.25, overwrite: true, onUpdate: pintar }); return; } gsap.to(p, { ang: p.ang + ((((i * PASSO - p.ang) % 360) + 540) % 360) - 180, g: 0.85, duration: 0.32, ease: "power3.out", overwrite: true, onUpdate: pintar }); };
  const n = dados ? vencidas(dados) : 0, dica = foco === null ? null : RECURSOS[foco];

  return (
    <nav ref={raiz} className="mr" aria-label="O que você quer abrir" data-testid="menu-radial">
      <div ref={roda} className="mr-roda" style={{ "--abre": 1 } as CSSProperties}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="mr-nervos" src={RETRATO} alt="" width={1000} height={1000} draggable={false} />
        <GlassEffect ref={vidro} spacing={9} />
        <span className="mr-disco" data-glass="" aria-hidden /><span ref={lente} className="mr-giro" aria-hidden><span className="mr-lente" data-glass="" /></span><span className="mr-furo" data-glass-furo="1" aria-hidden />
        <span className="mr-caixa" aria-hidden><span className="mr-fosco" /></span>
        <svg className="mr-vidro" aria-hidden>
          <defs>
            <linearGradient id="mr-luz" gradientUnits="objectBoundingBox" x1=".1" y1="0" x2=".7" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="var(--l0)" /><stop offset=".5" stopColor="#fff" stopOpacity="var(--l1)" /><stop offset="1" stopColor="#fff" stopOpacity="var(--l2)" /></linearGradient>
            <linearGradient id="mr-quina" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#fff" /><stop offset=".42" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#fff" stopOpacity=".7" /></linearGradient>
            <radialGradient id="mr-brasa" cx=".36" cy=".2" r=".95"><stop offset="0" stopColor="#ff4a3b" /><stop offset=".4" stopColor="#ea160c" /><stop offset="1" stopColor="#b00500" /></radialGradient>
          </defs>
          {RECURSOS.map((r, i) => <g key={r.id} className="mr-placa" onClick={() => tocar(i, botoes()[i]!)}><path className="mr-corpo" /><path className="mr-aceso" /><path className="mr-fio" /></g>)}
        </svg>
        <ul>
          {RECURSOS.map((r, i) => {
            const I = ICONE[r.id];
            return (
              <li key={r.id}>
                <button type="button" className="mr-no" data-recurso={r.id} data-perto={foco === i ? "" : undefined} aria-describedby={`mr-${r.id}`} onClick={(e) => tocar(i, e.currentTarget)} onKeyDown={(e) => seta(e, i)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) focar(i); }} onBlur={() => { if (!escolheu.current) focar(null); }}>
                  <I aria-hidden strokeWidth={1.75} /><b>{r.titulo}</b>{r.id === "revisao" && n > 0 && <i>{n > 99 ? "99+" : n}<span className="mx-oculto"> {n === 1 ? "revisão vencida" : "revisões vencidas"}</span></i>}
                </button>
                <span id={`mr-${r.id}`} hidden>{r.sobre}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <p className="mr-recado">{dica ? <span key={dica.id}><strong>{dica.titulo}.</strong> {dica.sobre}</span> : <span><strong>{dados?.name ? `Olá, ${dados.name}.` : "Olá."}</strong> {dados ? `${linhaDaAcao("proximo", dados)}.` : "O que vamos abrir?"}</span>}</p>
    </nav>
  );
}
