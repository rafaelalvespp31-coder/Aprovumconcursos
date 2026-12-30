"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { CalendarDays, ChartNoAxesColumn, Lightbulb, ListChecks, MessageCircle, RefreshCw, Route, Target, type LucideIcon } from "lucide-react";
import { gsap } from "@/motion/gsap";
import type { MentorData } from "@/components/mentor/types";
import { linhaDaAcao } from "./leitura";
import { ligarOrbita4d, type Orbita4d } from "./orbita-4d";
import { medirRoda, RECURSOS, vencidas, type RecursoId, type Roda } from "./recursos";

/**
 * O menu da esfera: oito globos de cristal em órbita, da mesma família dela. Eles brotam da esfera em espiral, um depois do outro, e ficam
 * ligados a ela por filamentos. O dedo é um ímã: o globo perto dele cresce e vem para a frente, os vizinhos abrem espaço. Dá para tocar
 * direto ou girar em volta da esfera e soltar. O movimento é todo daqui; o vidro é desenhado em orbita-4d.ts (sem WebGL, em CSS).
 */
const ICONE: Record<RecursoId, LucideIcon> = { conversar: MessageCircle, plano: Route, questoes: ListChecks, revisao: RefreshCw, desempenho: ChartNoAxesColumn, planejamento: CalendarDays, objetivos: Target, dicas: Lightbulb };
const agora = () => performance.now(), calmo = () => matchMedia("(prefers-reduced-motion: reduce)").matches, N = RECURSOS.length, PASSO = 360 / N;
export interface ControleMenu { /** recolhe a roda para dentro da esfera; devolve em quantos segundos ela termina */ recolher: (dur?: number) => number }

export function MenuRadial({ centro, dados, atraso, aoEscolher, ref }: {
  /** a esfera: a roda se forma em volta dela */ centro: React.RefObject<HTMLElement | null>;
  dados: MentorData | null; /** segundos até o vidro sair */ atraso: number;
  aoEscolher: (id: RecursoId, x: number, y: number) => void; ref?: Ref<ControleMenu>;
}) {
  const raiz = useRef<HTMLElement>(null), roda = useRef<HTMLDivElement>(null), escolheu = useRef(false), atrasoIni = useRef(atraso), aberta = useRef(false), [foco, setFoco] = useState<number | null>(null), ultimo = useRef<number | null>(null);
  const botoes = () => [...roda.current!.querySelectorAll<HTMLButtonElement>(".mr-no")];
  /** o ímã está em `ang` graus (0 = alto, horário) com força `g`; `b` é o nascimento de cada globo; `brasa`, o vermelho do escolhido */
  const lupa = useRef({ ang: 0, g: 0 }), medidas = useRef<Roda | null>(null), nasce = useRef(RECURSOS.map(() => ({ b: 0 }))), fogo = useRef({ qual: -1, brasa: 0 }), vidro = useRef<Orbita4d | null>(null), sujo = useRef(0);
  const pintar = useCallback(() => { sujo.current = agora() + 120; }, [sujo]);
  const medirEm = useCallback((c: HTMLElement | null) => {
    const el = raiz.current, r = roda.current; if (!el || !r || !c) return; const a = el.getBoundingClientRect(), o = c.getBoundingClientRect(), m = medirRoda(a.width, a.height), s = r.style; medidas.current = m;
    s.left = `${o.left - a.left + o.width / 2}px`; s.top = `${o.top - a.top + o.height / 2}px`; for (const [k, v] of [["--d", m.d], ["--gl", m.globo * 2], ["--l", m.l], ["--letra", m.letra], ["--ic", m.icone]] as const) s.setProperty(k, `${v}px`); pintar();
  }, [pintar]);
  const medir = useRef(() => medirEm(centro.current));

  // ---------- o quadro: posição de cada globo, rótulos em HTML e o vidro no canvas ----------
  useLayoutEffect(() => {
    medir.current(); const el = raiz.current!, l = botoes(), globos = new Float32Array(N * 4), vidas = new Float32Array(N * 2), parado = calmo() || document.documentElement.dataset.leve !== undefined; let t = 0, luz = -0.7, giro = 0, inclina = 0, antes = agora(), par = 0;
    const lado = (v: number) => (((v % 360) + 540) % 360) - 180, passo = (a: number, b: number, x: number) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    const quadro = () => {
      const h = agora(), dt = Math.min(0.05, (h - antes) / 1000), m = medidas.current; if (!m || document.hidden) { antes = h; return; } const mexe = h < sujo.current || nasce.current.some((n) => n.b !== 1); if (!mexe && (parado || (par ^= 1))) return; antes = h; t += dt;
      const { ang, g } = lupa.current, quer = g > 0.05 ? (ang * Math.PI) / 180 : -0.7; luz += Math.atan2(Math.sin(quer - luz), Math.cos(quer - luz)) * (1 - Math.exp(-dt * 7)); giro += (inclina + Math.sin((ang * Math.PI) / 180) * g * 0.5 - giro) * (1 - Math.exp(-dt * 7));
      l.forEach((e, i) => {
        const b = nasce.current[i]!.b, w = lado(i * PASSO - ang) / PASSO, q = passo(0, 1, 1 - Math.abs(w) / 1.05) * Math.min(1.1, Math.max(0, g)), eu = i === fogo.current.qual ? fogo.current.brasa : 0, k = Math.min(1, Math.max(0, b));
        // os vizinhos do globo em foco abrem espaço pela órbita; nascendo, todos vêm em espiral
        const a = ((i * PASSO + 5.2 * g * w * Math.exp(-w * w * 0.62) - 58 * (1 - b)) * Math.PI) / 180, frente = Math.cos(((i * PASSO - ang) * Math.PI) / 180) * g, R = m.esfera * 0.5 + (m.itens - m.esfera * 0.5) * b, voa = parado ? 0 : k * 1.1;
        const x = Math.sin(a) * R + Math.sin(t * 0.7 + i * 2.1) * voa, y = -Math.cos(a) * R + Math.cos(t * 0.6 + i * 1.7) * voa, z = (0.30 + 0.70 * b) * (1 + 0.115 * q + 0.018 * frente - 0.03 * Math.max(0, g) * (1 - q)) * (1 + eu * 0.07);
        globos.set([x, y, m.globo * z, Math.min(1, q + eu)], i * 4); vidas.set([k, passo(0.02, 0.2, b)], i * 2); const s = e.style; s.transform = `translate(-50%,-50%) translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${z.toFixed(4)})`; s.setProperty("--q", q.toFixed(3)); s.setProperty("--v", passo(0.6, 0.96, b).toFixed(3)); s.setProperty("--p", vidas[i * 2 + 1]!.toFixed(3));
      });
      vidro.current?.desenhar({ d: m.d, esfera: m.esfera, anel: m.itens, globos, vidas, luz: [Math.sin(luz), -Math.cos(luz)], giro, t, escolhida: fogo.current.qual, brasa: fogo.current.brasa });
    };
    const inclinar = (e: DeviceOrientationEvent) => { if (parado || e.gamma === null) return; inclina = Math.max(-0.8, Math.min(0.8, e.gamma / 45)); }; window.addEventListener("deviceorientation", inclinar);
    vidro.current = ligarOrbita4d(el, roda.current!, () => { pintar(); requestAnimationFrame(quadro); }); gsap.ticker.add(quadro); const mt = new MutationObserver(pintar); mt.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    return () => { gsap.ticker.remove(quadro); mt.disconnect(); window.removeEventListener("deviceorientation", inclinar); vidro.current?.fim(); vidro.current = null; };
  }, [pintar]);
  useLayoutEffect(() => {
    const el = raiz.current!, vidas = nasce.current; if (calmo()) { vidas.forEach((v) => { v.b = 1; }); gsap.set(el, { autoAlpha: 1 }); aberta.current = true; pintar(); return; }
    const ctx = gsap.context(() => {
      // a primeira gota sai quando a esfera assenta; cada uma estica, rompe o pescoço e passa um pouco do lugar antes de parar
      gsap.timeline({ id: "menu-radial", delay: atrasoIni.current }).set(el, { autoAlpha: 1 }, 0).fromTo(vidas, { b: 0 }, { b: 1, duration: 0.74, stagger: 0.042, ease: "back.out(1.35)" }, 0).call(() => { aberta.current = true; }, undefined, 0.5)
        .fromTo(".mr-no>i", { scale: 0.3 }, { scale: 1, duration: 0.34, ease: "back.out(2)", clearProps: "transform" }, 0.86).fromTo(".mr-recado", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: "power3.out", clearProps: "transform,opacity" }, 0.5);
    }, el);
    return () => ctx.revert();
  }, [pintar]);
  useEffect(() => { const ro = new ResizeObserver(() => medir.current()); ro.observe(raiz.current!); return () => ro.disconnect(); }, []);

  const recolher = useCallback((dur = 0.28) => {
    const el = raiz.current; if (calmo() || !el) return 0; escolheu.current = true; gsap.getById("menu-radial")?.kill(); if (getComputedStyle(el).visibility === "hidden") return 0; // ainda nem tinha nascido
    gsap.killTweensOf(lupa.current); gsap.to(lupa.current, { g: 0, duration: dur * 0.5, onUpdate: pintar }); gsap.to(el.querySelector(".mr-recado"), { opacity: 0, duration: dur * 0.5, overwrite: true });
    // o caminho inverso: a espiral se fecha e a esfera reabsorve as gotas
    gsap.to(nasce.current, { b: 0, duration: dur * 0.8, stagger: (dur * 0.2) / N, ease: "power2.in", overwrite: true, onUpdate: pintar }); return dur;
  }, [pintar]);
  useImperativeHandle(ref, () => ({ recolher }), [recolher]);

  const tocar = (i: number, b: HTMLButtonElement) => {
    if (escolheu.current) return; escolheu.current = true; const id = RECURSOS[i]!.id, o = b.getBoundingClientRect(), x = o.left + o.width / 2, y = o.top + o.height / 2; b.dataset.escolhido = ""; fogo.current.qual = i; if (calmo()) { fogo.current.brasa = 1; pintar(); return aoEscolher(id, x, y); }
    gsap.killTweensOf(lupa.current); const p = lupa.current, alvo = i * PASSO; p.ang = alvo + ((((p.ang - alvo) % 360) + 540) % 360) - 180; gsap.to(p, { ang: alvo, g: 0.5, duration: 0.2, ease: "power2.out", onUpdate: pintar }); gsap.to(fogo.current, { brasa: 1, duration: 0.18, ease: "power2.out", onUpdate: pintar });
    gsap.delayedCall(0.24, () => { recolher(0.28); gsap.delayedCall(0.28, () => aoEscolher(id, x, y)); });
  };

  // ---------- o ímã segue o dedo em volta da esfera ----------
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
      <div ref={roda} className="mr-roda">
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
