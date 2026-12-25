"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { MentorVoz, type EstadoVoz } from "@/components/mentor/mentor-voz";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import { releaseStaleScrollLock, watchStuckScroll } from "@/lib/scroll-lock";
import { Acessos } from "./inicio/acessos";
import { FundoIris } from "./inicio/fundo-iris";
import { ART, LAY } from "./hero-layout";
import "./hero-operador.css";
import "./hero-esfera.css";
import "@fontsource-variable/archivo/wdth.css";
import "./inicio/inicio.css";

/**
 * Página inicial. Capa: caveira, esfera do Mentor (botão de voz), logo e título em camadas. O fundo é um diafragma em volta da esfera
 * (WebGL, só redesenha ao rolar ou com voz). Abaixo, os três acessos.
 * Celular: arte 941x1672. Desktop (≥1000px): arte 1672x941.
 */
const IMG = "/hero/n/";
const PRE = [`${IMG}caveira.webp`, "/mentor-esfera/esfera-recortada.webp", `${IMG}logo-nome.webp`, `${IMG}logo-simbolo.webp`];

const AVISO: Partial<Record<EstadoVoz["fase"], string>> = {
  plano: "Mentor por voz: planos pagos",
  esgotado: "Seu tempo de voz de hoje acabou",
  indisponivel: "Voz indisponível agora",
};


type Anim = "fade" | "drop" | "lt" | "pop";
const vars = (p: { x: number; y: number; w: number }, d: number, extra?: CSSProperties) =>
  ({ "--x": p.x, "--y": p.y, "--w": p.w, "--d": `${d}s`, ...extra }) as CSSProperties;

function Hero({ desk }: { desk: boolean }) {
  const k = desk ? "d" : "m";
  const P = LAY[k];
  const { W, H } = ART[k];
  const wrap = useRef<HTMLDivElement>(null);
  const [falando, setFalando] = useState(false);
  const [est, setEst] = useState<EstadoVoz | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const nivelRef = useRef<(() => Bands) | null>(null);
  const fase = falando ? est?.fase ?? "carregando" : "pronto";
  const aoVivo = fase === "ao-vivo";
  const conectando = falando && (fase === "carregando" || fase === "conectando");
  const mentorFala = aoVivo && !!est?.speaking;
  const estado = (x: EstadoVoz) => {
    setEst(x);
    // plano gratuito, saldo esgotado ou falha: a conversa não abre, os botões voltam ao normal e o motivo aparece embaixo
    if (x.fase === "plano" || x.fase === "esgotado" || x.fase === "indisponivel" || x.fase === "erro" || x.fase === "encerrada") {
      setAviso(x.msg ?? AVISO[x.fase] ?? null);
      queueMicrotask(() => setFalando(false));
    }
  };
  // a esfera é a arte aprovada (imagem em alta resolução); o toque só vibra e a voz acende o neon via --nv
  const toque = () => {
    try { navigator.vibrate?.(12); } catch { /* sem feedback tátil: a interação segue igual */ }
  };
  const alternar = () => {
    if (conectando) return;
    if (falando) { setFalando(false); setEst(null); return; }
    setEst(null); setAviso(null); setFalando(true);
  };
  // a energia real do áudio (voz do Mentor / microfone) vira --nv (0..1): a esfera e as frestas do fundo pulsam. Sem conversa, nada roda.
  const flags = useRef({ aoVivo: false, fala: false });
  const voz = useRef(0);
  useEffect(() => { flags.current = { aoVivo, fala: mentorFala }; }, [aoVivo, mentorFala]);
  useEffect(() => {
    const el = wrap.current;
    if (!el || !falando) return;
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, env = 0, ult = -1;
    const laco = () => {
      raf = requestAnimationFrame(laco);
      const { aoVivo: vivo, fala } = flags.current;
      let alvo = 0;
      const b = vivo ? nivelRef.current?.() : null;
      if (b) alvo = fala ? Math.min(1, (b.me ?? b.vol ?? 0) * 1.7) : Math.min(1, (b.mic ?? 0) * 0.9);
      env += (alvo - env) * (alvo > env ? 0.5 : 0.09);
      const v = reduz ? env * 0.3 : env;
      voz.current = v;
      if (Math.abs(v - ult) > 0.004) { ult = v; el.style.setProperty("--nv", v.toFixed(3)); }
    };
    raf = requestAnimationFrame(laco);
    return () => { cancelAnimationFrame(raf); voz.current = 0; el.style.setProperty("--nv", "0"); };
  }, [falando]);
  // a página inicial nunca pode chegar com a rolagem presa por uma janela aberta na tela anterior
  useEffect(() => { releaseStaleScrollLock(); return watchStuckScroll(); }, []);

  // Só mostra a capa quando as imagens principais já foram baixadas e decodificadas (tudo entra junto, sem montar aos pedaços).
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    let vivo = true;
    const abrir = () => { if (vivo) el.setAttribute("data-ok", ""); };
    const carregar = (src: string) => new Promise<void>((ok) => {
      const i = new Image();
      i.src = src;
      const fim = () => ok();
      if (i.decode) void i.decode().then(fim, fim);
      else { i.onload = fim; i.onerror = fim; }
    });
    const limite = setTimeout(abrir, 2500);
    void Promise.all(PRE.map(carregar)).then(() => { clearTimeout(limite); requestAnimationFrame(() => requestAnimationFrame(abrir)); });
    return () => { vivo = false; clearTimeout(limite); };
  }, []);

  useEffect(() => {
    // transição ao descer: a capa fica para trás, escurece e os cartões sobem por cima
    const el = wrap.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0, ult = -1;
    const calc = () => {
      raf = 0;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const p = Math.min(1, Math.max(0, (vh * 0.45 - r.bottom) / (vh * 0.4)));
      if (Math.abs(p - ult) < 0.004) return;
      ult = p; el.style.setProperty("--p", p.toFixed(3));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(calc); };
    document.addEventListener("scroll", on, { passive: true, capture: true });
    window.addEventListener("resize", on);
    calc();
    return () => { document.removeEventListener("scroll", on, true); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  const descer = () => document.getElementById("acessos")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  const nomeVoz = aoVivo ? "Encerrar conversa com o Mentor IA" : conectando ? "Conectando ao Mentor IA" : "Falar com o Mentor IA";
  // estado real do Mentor: o texto da cápsula acompanha a conversa de voz (ou o motivo de ela não abrir)
  const faseOff = !falando && (est?.fase === "plano" || est?.fase === "esgotado" || est?.fase === "indisponivel" || est?.fase === "erro") ? est.fase : null;
  const statusMentor = aoVivo ? (mentorFala ? "Falando" : "Ouvindo") : conectando ? "Conectando" : faseOff === "plano" ? "Plano Premium" : faseOff === "esgotado" ? "Saldo esgotado" : faseOff ? "Indisponível" : "Online agora";
  const estadoVoz = aoVivo ? (mentorFala ? "fala" : "ouve") : conectando ? "conectando" : "parado";
  // eslint-disable-next-line @next/next/no-img-element
  const Img = (n: string) => <img src={`${IMG}${n}.webp`} alt="" draggable={false} />;
  // camadas: nome, animação de entrada, atraso (s), z
  const el = (n: string, a: Anim, d: number, z: number, cls = "", children?: React.ReactNode, extra?: CSSProperties) => (
    <div key={`${n}${cls}`} className={`hx-el hx-${a} z${z} ${cls}`} style={vars(P[n]!, d, extra)}>
      {children ?? Img(n)}
    </div>
  );
  const mask = (n: string, sd: number) => ({ "--m": `url(${IMG}${n}.webp)`, "--sd": `${sd}s` }) as CSSProperties;
  // posições da voz e da descida, em unidades de arte
  const pos = desk ? { voz: { x: 960, y: 640 }, av: 752, seta: { x: 960, y: 806 }, vl: { x: 110, y: 254, w: 143 }, dv: { x: 272, y: 74, h: 80 } } : { voz: { x: 470.5, y: 1252 }, av: 1428, seta: { x: 470.5, y: 1490 }, vl: { x: 75, y: 322, w: 129 }, dv: { x: 219, y: 114, h: 98 } };

  return (
    <main className="ho in" data-m={k}>
      <FundoIris voz={voz} falando={aoVivo} />
      {PRE.map((n) => <link key={n} rel="preload" as="image" href={n} />)}
      <div className="ho-hero" data-m={k} ref={wrap} data-voz={aoVivo ? (mentorFala ? "fala" : "ouve") : conectando ? "con" : undefined}>
        <div className="hx" style={{ aspectRatio: `${W} / ${H}` }}>
          {el("caveira", "fade", 0.1, 1)}
          {/* esfera: botão da conversa por voz */}
          {el("esfera", "pop", 0.25, 4, "", (
            <button type="button" className="hx-bt" style={{ borderRadius: "50%" }} aria-pressed={aoVivo} disabled={conectando} onClick={alternar} onPointerDown={toque} aria-label={nomeVoz}>
              <span className="hx-esfera-w" data-esfera="">
                <span className="hx-ref">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="hx-ref-base" src="/mentor-esfera/esfera-recortada.webp" alt="" draggable={false} width={1214} height={1295} decoding="async" />
                  {/* camadas extraídas da mesma arte: só acendem com a voz (opacidade 0 em repouso) */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="hx-ref-luz n" src="/mentor-esfera/neon-vermelho.webp" alt="" draggable={false} width={1214} height={1295} loading="lazy" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="hx-ref-luz h" src="/mentor-esfera/halo-neon-vermelho.webp" alt="" draggable={false} width={1214} height={1295} loading="lazy" />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="hx-ref-luz r" src="/mentor-esfera/reflexos-brancos.webp" alt="" draggable={false} width={1214} height={1295} loading="lazy" />
                </span>
              </span>
            </button>
          ))}
          {/* textos */}
          {el("logo-simbolo", "drop", 0.2, 6, "hx-shine", undefined, mask("logo-simbolo", 3))}
          <i className="hx-fio pret v z6" style={{ "--x": pos.dv.x, "--y": pos.dv.y, "--w": 2.4, "--h": pos.dv.h, "--d": "0.5s" } as CSSProperties} aria-hidden="true" />
          {el("logo-nome", "lt", 0.4, 6, "hx-shine", undefined, mask("logo-nome", 3.6))}
          <i className="hx-fio verm z6" style={{ "--x": pos.vl.x, "--y": pos.vl.y, "--w": pos.vl.w, "--d": "0.6s" } as CSSProperties} aria-hidden="true" />
          <div className="hx-bloco z6" style={{ "--x": P["titulo-1"]!.x, "--y": P["titulo-1"]!.y, "--s": P["titulo-1"]!.w / 402 } as CSSProperties} aria-hidden="true">
            <p className="hx-tit">
              <span className="hx-ln"><b style={{ "--l": 0 } as CSSProperties}>Seu futuro</b></span>
              <span className="hx-ln"><b style={{ "--l": 1 } as CSSProperties}>começa</b></span>
              <span className="hx-ln hx-aq"><b style={{ "--l": 2 } as CSSProperties}>aqui.</b></span>
            </p>
            <p className="hx-slg"><span>Estude. Evolua.</span><strong>Conquiste.</strong></p>
          </div>
          {/* o botão da conversa: logo abaixo da esfera; o rótulo mostra o estado real */}
          <button type="button" className="in-falar" aria-pressed={aoVivo} disabled={conectando} onClick={alternar} onPointerDown={toque} aria-label={nomeVoz} data-estado={estadoVoz} data-off={faseOff ?? undefined} style={{ "--x": pos.voz.x, "--y": pos.voz.y } as CSSProperties}>
            <i className="in-onda" aria-hidden="true"><b /><b /><b /><b /><b /></i>
            <span><strong>{aoVivo ? "Encerrar conversa" : "Falar com o Mentor"}</strong><small role="status" aria-live="polite">{statusMentor}</small></span>
          </button>
          <p className="in-aviso" style={{ "--y": pos.av } as CSSProperties} role="status" aria-live="polite">{falando ? null : aviso}</p>
          <button type="button" className="in-descer" onClick={descer} aria-label="Ver os acessos" style={{ "--x": pos.seta.x, "--y": pos.seta.y } as CSSProperties}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9.500 6 6 6-6" /></svg></button>
          <h1 className="hx-sr">Seu futuro começa aqui. Estude. Evolua. Conquiste. Fale com seu Mentor IA.</h1>
        </div>
        {falando && <MentorVoz semTela autoStart boasVindas onEstado={estado} onLevel={(fn) => { nivelRef.current = fn; }} />}
      </div>
      <Acessos />
    </main>
  );
}

const assinarDesk = (f: () => void) => { const m = matchMedia("(min-width:1000px)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

/** Celular: arte vertical. Desktop (≥1000px): arte horizontal, capa em cima e os cartões embaixo. */
export function HeroOperador() {
  const desk = useSyncExternalStore(assinarDesk, () => matchMedia("(min-width:1000px)").matches, () => false);
  return <Hero key={desk ? "d" : "m"} desk={desk} />;
}
