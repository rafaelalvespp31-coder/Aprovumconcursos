"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { useRouter } from "next/navigation";
import { gsap } from "gsap";
import { Face, MODULOS } from "./modulos";
import "@fontsource-variable/inter-tight";
import "./carrossel.css";

const N = MODULOS.length;
const INICIO = 1; // começa no módulo do meio, como na referência: os dois vizinhos aparecem
const RESISTENCIA = 0.3;
const reduzido = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Carrossel 3D dos módulos (Concursos · Matérias · Meu Estudo).
 * Arquitetura: cartões em DOM com CSS 3D (perspectiva no palco) e GSAP só como motor de tempo; textos e botões são HTML.
 * Arraste com Pointer Events (inércia, snap, resistência nas pontas), teclado e pontos. Sem WebGL: nada para carregar nem liberar.
 */
export function CarrosselModulos() {
  const router = useRouter();
  const saindo = useRef(false);
  const raiz = useRef<HTMLElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const slots = useRef<(HTMLDivElement | null)[]>([]);
  const [ativo, setAtivo] = useState(INICIO);
  const e = useRef({ p: INICIO, ent: [0, 0, 0], step: 260, lado: false, ativo: INICIO, tween: null as gsap.core.Tween | null, pronto: false, vel: 0, lp: INICIO, lt: 0, sai: 0 });
  const luz = useRef<gsap.core.Timeline | null>(null);
  const arrasto = useRef<{ id: number; x0: number; y0: number; p0: number; ini: number; on: boolean; amostras: { t: number; p: number }[] } | null>(null);
  const arrastou = useRef(false);

  /** O cartão "acende" ao assumir a frente: uma lâmina de luz varre a face e os botões saltam em relevo, em onda. */
  const acender = useCallback((i: number, atraso = 0) => {
    luz.current?.progress(1).kill();
    const slot = slots.current[i];
    if (!slot || reduzido()) return;
    const tl = gsap.timeline({ delay: atraso });
    const lamina = slot.querySelector(".cmod-lamina");
    const pecas = slot.querySelectorAll(".cmod-peca");
    if (lamina) tl.fromTo(lamina, { "--vx": "130%", opacity: 1 }, { "--vx": "-30%", duration: 1.15, ease: "power2.inOut" }, 0).set(lamina, { opacity: 0 });
    tl.fromTo(pecas, { "--sobe": 0 }, { "--sobe": 1, duration: 0.24, stagger: 0.065, ease: "power2.out" }, 0.22)
      .to(pecas, { "--sobe": 0, duration: 0.6, stagger: 0.065, ease: "power3.inOut" }, 0.5);
    tl.set(pecas, { clearProps: "--sobe" });
    luz.current = tl;
  }, []);

  const desenhar = useCallback(() => {
    const s = e.current;
    // velocidade suavizada (módulos/s): o cartão se inclina para dentro do movimento e as laterais desfocam um pouco
    const agora = performance.now(), dt = Math.max(8, agora - s.lt);
    s.vel = s.vel * 0.72 + ((s.p - s.lp) / dt) * 1000 * 0.28;
    s.lp = s.p; s.lt = agora;
    const v = Math.max(-3, Math.min(3, s.vel));
    for (let i = 0; i < N; i++) {
      const el = slots.current[i];
      if (!el) continue;
      const d = i - s.p, ad = Math.abs(d), c = Math.min(ad, 1), en = s.ent[i]!;
      const dir = Math.sign(d);
      // baralho: antes de entrar, os três estão empilhados no centro; ao sair, os vizinhos abrem para os lados
      const x = d * s.step * (0.12 + 0.88 * en) + (ad > 0.5 ? dir * s.sai * s.step * 0.9 : 0);
      // "salto" durante a travessia: 0 em repouso, máximo no meio do caminho (o cartão que chega e o que sai se erguem e passam um pelo outro)
      const lift = ad < 1 ? Math.sin(Math.PI * ad) : 0;
      const z = -Math.min(ad, 2) * 170 - (1 - en) * 420 + lift * 130;
      const y = (1 - en) * 120 - lift * 18;
      const rot = Math.max(-30, Math.min(30, d * 22)) + dir * lift * 20 + (1 - en) * (dir || 1) * -52 + v * 5 * (1 - Math.min(ad, 1) * 0.4);
      const roll = v * -0.9 * (1 - Math.min(ad, 1)) + (1 - en) * d * 9;
      const foco = Math.min(1, ad) * 0.5 + Math.min(Math.abs(v), 2) * 0.35 * lift; // desfoque em px, só o suficiente para dar profundidade
      const esc = 1.04 - 0.16 * Math.min(ad, 1.4) + lift * 0.035;
      el.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,${z.toFixed(2)}px) rotateY(${(-rot).toFixed(2)}deg) rotateZ(${roll.toFixed(2)}deg) scale(${esc.toFixed(4)})`;
      el.style.opacity = String(Math.max(0, Math.min(1, en * 3.2) * (1 - Math.max(0, ad - 1.5) * 2) * (ad > 0.5 ? 1 - s.sai : 1)));
      el.style.zIndex = String(100 - Math.round(ad * 10));
      el.style.setProperty("--dim", (c * 0.2).toFixed(3));
      el.style.setProperty("--prof", (1 - c).toFixed(3));
      el.style.setProperty("--lift", lift.toFixed(3));
      el.style.setProperty("--foco", `${(Math.round(foco * 4) / 4).toFixed(2)}px`);
      el.style.setProperty("--sh", `${Math.max(0, Math.min(100, 50 + d * 50)).toFixed(1)}%`);
    }
    const a = Math.max(0, Math.min(N - 1, Math.round(s.p)));
    if (a !== s.ativo) {
      s.ativo = a;
      setAtivo(a);
      if (s.pronto) acender(a, 0.18);
    }
  }, [acender]);

  const ir = useCallback((alvo: number, dur?: number, ease = "back.inOut(0.55)") => {
    const s = e.current;
    const t = Math.max(0, Math.min(N - 1, alvo));
    s.tween?.kill();
    const d = reduzido() ? 0.01 : dur ?? 0.75 + Math.min(1, Math.abs(t - s.p)) * 0.35;
    s.tween = gsap.to(s, { p: t, duration: d, ease, onUpdate: desenhar, onComplete: () => { s.p = t; s.vel = 0; desenhar(); } });
  }, [desenhar]);

  // medidas responsivas + primeiro desenho
  useEffect(() => {
    const p = palco.current;
    if (!p) return;
    const medir = () => {
      const w = slots.current[0]?.offsetWidth ?? 300;
      const larg = p.clientWidth;
      e.current.step = larg >= 900 ? w * 0.9 : w * 0.72;
      desenhar();
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(p);
    return () => ro.disconnect();
  }, [desenhar]);

  // entrada: os cartões surgem em sequência quando a seção aparece (o do meio primeiro)
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const s = e.current;
    const ordem = [INICIO, INICIO - 1, INICIO + 1].filter((i) => i >= 0 && i < N);
    if (reduzido()) { s.ent = [1, 1, 1]; s.pronto = true; desenhar(); return; }
    s.ent = [0, 0, 0];
    desenhar();
    let tl: gsap.core.Timeline | null = null;
    const io = new IntersectionObserver((es) => {
      if (!es.some((x) => x.isIntersecting)) return;
      io.disconnect();
      const ctx = gsap.timeline({ onComplete: () => { s.pronto = true; } });
      ctx.call(() => acender(s.ativo), [], 0.75);
      ordem.forEach((i, k) => ctx.to(s.ent, { [i]: 1, duration: 1.25, ease: "expo.out", onUpdate: desenhar }, k * 0.12));
      const cab = el.querySelectorAll(".cmod-cab > *");
      ctx.fromTo(cab, { y: 18, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.7, stagger: 0.08, ease: "power3.out" }, 0);
      const dots = el.querySelectorAll(".cmod-ponto");
      ctx.fromTo(dots, { scale: 0.4, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, stagger: 0.06, ease: "back.out(2)" }, 0.5);
      tl = ctx;
    }, { threshold: 0.25 });
    gsap.set(el.querySelectorAll(".cmod-cab > *, .cmod-ponto"), { autoAlpha: 0 });
    io.observe(el);
    return () => { io.disconnect(); tl?.kill(); s.tween?.kill(); luz.current?.kill(); gsap.killTweensOf(s.ent); gsap.killTweensOf(s); };
  }, [desenhar, acender]);

  /* ---------- arrastar ---------- */
  const baixo = (ev: PointerEvent<HTMLDivElement>) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    const s = e.current;
    arrasto.current = { id: ev.pointerId, x0: ev.clientX, y0: ev.clientY, p0: s.p, ini: Math.round(s.p), on: false, amostras: [{ t: performance.now(), p: s.p }] };
  };
  const mover = (ev: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current, s = e.current;
    if (!a || a.id !== ev.pointerId) return;
    const dx = ev.clientX - a.x0, dy = ev.clientY - a.y0;
    if (!a.on) {
      if (Math.abs(dy) > 9 && Math.abs(dy) > Math.abs(dx)) { arrasto.current = null; return; } // é rolagem vertical: deixa a página
      if (Math.abs(dx) < 6) return;
      a.on = true;
      s.tween?.kill();
      try { palco.current?.setPointerCapture(ev.pointerId); } catch { /* ponteiro já liberado */ }
      palco.current?.setAttribute("data-arrastando", "");
    }
    let p = a.p0 - dx / s.step;
    if (p < 0) p *= RESISTENCIA;
    else if (p > N - 1) p = N - 1 + (p - (N - 1)) * RESISTENCIA;
    s.p = p;
    const t = performance.now();
    a.amostras.push({ t, p });
    while (a.amostras.length > 2 && t - a.amostras[0]!.t > 110) a.amostras.shift();
    desenhar();
  };
  const soltar = (ev: PointerEvent<HTMLDivElement>) => {
    const a = arrasto.current, s = e.current;
    if (!a || a.id !== ev.pointerId) return;
    arrasto.current = null;
    palco.current?.removeAttribute("data-arrastando");
    if (!a.on) return;
    arrastou.current = true;
    setTimeout(() => { arrastou.current = false; }, 0);
    const am = a.amostras, u = am[am.length - 1]!, o = am[0]!;
    const v = u.t > o.t ? ((u.p - o.p) / (u.t - o.t)) * 1000 : 0; // módulos por segundo
    const alvo = Math.max(a.ini - 1, Math.min(a.ini + 1, Math.round(s.p + v * 0.2)));
    ir(alvo, 0.7 + Math.min(0.5, Math.abs(v) * 0.08), "power4.out");
  };
  const clique = (ev: React.MouseEvent<HTMLDivElement>) => {
    if (arrastou.current) { ev.preventDefault(); ev.stopPropagation(); return; }
    const a = (ev.target as HTMLElement).closest<HTMLAnchorElement>("a.cmod-alvo");
    if (!a || ev.button !== 0 || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey || a.target === "_blank") return;
    if (reduzido()) return; // movimento reduzido: navegação direta, sem coreografia
    ev.preventDefault(); ev.stopPropagation();
    if (saindo.current) return;
    saindo.current = true;
    const href = a.getAttribute("href") ?? "/";
    const corpo = a.closest<HTMLElement>(".cmod-corpo"), card = a.closest<HTMLElement>(".cmod-card");
    const ra = a.getBoundingClientRect();
    // onda de toque que nasce no ponto exato do clique
    if (corpo) {
      const cr = corpo.getBoundingClientRect();
      const onda = document.createElement("i");
      onda.className = "cmod-onda";
      onda.style.left = `${(ev.detail ? ev.clientX : ra.left + ra.width / 2) - cr.left}px`;
      onda.style.top = `${(ev.detail ? ev.clientY : ra.top + ra.height / 2) - cr.top}px`;
      onda.style.setProperty("--d", `${Math.max(ra.width, ra.height) * 2.2}px`);
      corpo.appendChild(onda);
      gsap.fromTo(onda, { scale: 0, opacity: 0.55 }, { scale: 1, opacity: 0, duration: 0.6, ease: "power2.out", onComplete: () => onda.remove() });
    }
    const veu = raiz.current?.querySelector(".cmod-veu");
    const est = e.current;
    router.prefetch(href);
    // saída: o botão tocado afunda e salta, os vizinhos abrem para os lados e o cartão avança até a câmera;
    // a troca de página do site (feixe de luz) assume a partir daí
    luz.current?.progress(1).kill();
    const peca = a.querySelector(".cmod-peca");
    const tl = gsap.timeline({ onComplete: () => router.push(href) });
    if (peca) tl.to(peca, { "--sobe": 1.5, duration: 0.22, ease: "back.out(2.4)" }, 0.04);
    tl.to(est, { sai: 1, duration: 0.42, ease: "power3.in", onUpdate: desenhar }, 0.06);
    if (card) tl.set(card, { transition: "none" }, 0).to(card, { "--esc": 0.965, duration: 0.12, ease: "power2.out" }, 0).to(card, { "--esc": 1.32, duration: 0.36, ease: "power3.in" }, 0.14);
    if (veu) tl.to(veu, { opacity: 1, duration: 0.24, ease: "power2.in" }, 0.26);
    // se a rota não trocar (rede lenta, erro) ou o aluno voltar, a seção se refaz sozinha
    const refazer = () => {
      window.clearTimeout(prazo); window.removeEventListener("pageshow", refazer);
      if (!raiz.current) return;
      saindo.current = false; est.sai = 0; desenhar();
      if (card) gsap.set(card, { clearProps: "--esc,transition" });
      if (veu) gsap.set(veu, { clearProps: "opacity" });
      if (peca) gsap.set(peca, { clearProps: "--sobe" });
    };
    const prazo = window.setTimeout(refazer, 5000);
    window.addEventListener("pageshow", refazer, { once: true });
  };

  const tecla = (ev: KeyboardEvent<HTMLDivElement>) => {
    const a = e.current.ativo;
    if (ev.key === "ArrowRight") { ev.preventDefault(); ir(a + 1); }
    else if (ev.key === "ArrowLeft") { ev.preventDefault(); ir(a - 1); }
    else if (ev.key === "Home") { ev.preventDefault(); ir(0); }
    else if (ev.key === "End") { ev.preventDefault(); ir(N - 1); }
  };

  // desktop: inclinação suave do cartão ativo e reflexo que acompanha o mouse
  const inclinar = (ev: PointerEvent<HTMLElement>) => {
    if (ev.pointerType !== "mouse" || arrasto.current?.on) return;
    const c = ev.currentTarget, r = c.getBoundingClientRect();
    const x = (ev.clientX - r.left) / r.width, y = (ev.clientY - r.top) / r.height;
    c.style.setProperty("--ry", `${((x - 0.5) * 11).toFixed(2)}deg`);
    c.style.setProperty("--rx", `${((0.5 - y) * 8).toFixed(2)}deg`);
    c.setAttribute("data-mouse", "");
    c.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
    c.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  };
  const largar = (ev: PointerEvent<HTMLElement>) => {
    const c = ev.currentTarget;
    c.removeAttribute("data-mouse"); c.style.setProperty("--ry", "0deg"); c.style.setProperty("--rx", "0deg");
  };

  return (
    <section ref={raiz} className="cmod" aria-labelledby="cmod-t">
      <header className="cmod-cab">
        <span className="cmod-eye"><i aria-hidden="true" />Acesso rápido</span>
        <h2 id="cmod-t">Por onde você quer começar?</h2>
      </header>
      <div
        ref={palco}
        className="cmod-palco"
        role="group"
        aria-roledescription="carrossel"
        aria-label="Módulos da plataforma"
        tabIndex={0}
        onKeyDown={tecla}
        onPointerDown={baixo}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        onClickCapture={clique}
        onDragStart={(ev) => ev.preventDefault()}
      >
        {MODULOS.map((m, i) => {
          const on = ativo === i;
          return (
            <div key={m.id} className="cmod-slot" ref={(el) => { slots.current[i] = el; }} data-ativo={on ? "" : undefined} style={{ "--i": i, "--fw": m.w, "--fh": m.h } as CSSProperties}>
              <article
                className="cmod-card"
                aria-roledescription="slide"
                aria-label={`${i + 1} de ${N}: ${m.nome}`}
                style={{ "--face": `url(${m.face})` } as CSSProperties}
                onPointerMove={on ? inclinar : undefined}
                onPointerLeave={on ? largar : undefined}
              >
                <div className="cmod-corpo" inert={!on}><Face m={m} /></div>
                <i className="cmod-dim" aria-hidden="true" />
                <i className="cmod-brilho" aria-hidden="true" />
                <i className="cmod-luz" aria-hidden="true" />
                <i className="cmod-lamina" aria-hidden="true" />
                {!on && <button type="button" className="cmod-pega" aria-label={`Ver ${m.nome}`} onClick={() => ir(i)} />}
              </article>
              <i className="cmod-chao" aria-hidden="true" />
            </div>
          );
        })}
      </div>
      <div className="cmod-pontos" role="group" aria-label="Escolher módulo">
        {MODULOS.map((m, i) => (
          <button key={m.id} type="button" className="cmod-ponto" aria-label={`Ver ${m.nome}`} aria-current={ativo === i ? "true" : undefined} onClick={() => ir(i)} />
        ))}
      </div>
      <i className="cmod-veu" aria-hidden="true" />
      <p className="cmod-sr" role="status" aria-live="polite">{MODULOS[ativo]!.nome}, {ativo + 1} de {N}</p>
    </section>
  );
}
