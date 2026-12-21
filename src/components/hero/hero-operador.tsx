"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { MentorVoz, type EstadoVoz } from "@/components/mentor/mentor-voz";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import type { PalcoGL } from "./mentor-stage-gl";
import { palco as calcPalco } from "./stage-geom";
import { CarrosselModulos } from "./carrossel/carrossel";
import { ART, LAY } from "./hero-layout";
import "./hero-operador.css";
import "./hero-esfera.css";

/**
 * Capa da esfera (clara): fundo, caveira, esfera, anéis (parte de trás e da frente), pedestal, mini esferas, cápsula Mentor IA,
 * logo, título, slogan, chamada e seta são camadas separadas, cada uma com a sua animação (CSS). Abaixo ficam os cartões.
 * Celular: arte 941x1672. Desktop (≥1000px): arte 1672x941.
 */
const IMG = "/hero/n/";
const PRE = ["placa", "caveira", "esfera-base", "esfera-logo", "pedestal", "pilula", "logo-nome"];

const AVISO: Partial<Record<EstadoVoz["fase"], string>> = {
  plano: "Mentor por voz: planos pagos",
  esgotado: "Seu tempo de voz de hoje acabou",
  indisponivel: "Voz indisponível agora",
};


type Anim = "fade" | "up" | "drop" | "lt" | "rt" | "pop" | "wipe";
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
  // esfera 3D: carregada sob demanda; se o WebGL falhar, a imagem original da esfera continua
  const orbCv = useRef<HTMLCanvasElement>(null);
  const orb = useRef<PalcoGL | null>(null);
  const palcoGeo = useMemo(() => calcPalco(P.esfera!, P.pedestal!), [P]);
  useEffect(() => {
    // a logo 3D responde ao ponteiro (só com mouse/dedo sobre a página; sem custo quando parado)
    const mv = (e: PointerEvent) => orb.current?.inclinar((e.clientX / window.innerWidth - 0.5) * 2, (e.clientY / window.innerHeight - 0.5) * 2);
    window.addEventListener("pointermove", mv, { passive: true });
    return () => window.removeEventListener("pointermove", mv);
  }, []);
  const toque = () => {
    orb.current?.pulsar();
    try { navigator.vibrate?.(12); } catch { /* sem feedback tátil: a interação segue igual */ }
  };
  const alternar = () => {
    if (conectando) return;
    if (falando) { setFalando(false); setEst(null); return; }
    setEst(null); setAviso(null); setFalando(true);
  };
  // a energia real do áudio (voz do Mentor / microfone) vira --nv (0..1): a esfera pulsa com a voz
  const flags = useRef({ aoVivo: false, fala: false });
  useEffect(() => { flags.current = { aoVivo, fala: mentorFala }; }, [aoVivo, mentorFala]);
  useEffect(() => {
    const cv = orbCv.current, caixa = wrap.current;
    if (!cv || !caixa) return;
    let morto = false;
    // a esfera de imagem some desde já (senão aparecem duas esferas durante o carregamento); se o 3D falhar, ela volta
    const tem = !!document.createElement("canvas").getContext("webgl2");
    const volta = () => caixa.removeAttribute("data-gl");
    if (tem) caixa.setAttribute("data-gl", "");
    const limite = window.setTimeout(() => { if (!caixa.hasAttribute("data-stage")) volta(); }, 9000);
    void import("./mentor-stage-gl").then(({ criarPalcoGL }) => {
      if (morto) return;
      if (!tem) return;
      orb.current = criarPalcoGL({
        canvas: cv, palco: palcoGeo, casca: `${IMG}esfera-casca.webp`,
        nivel: () => parseFloat(wrap.current?.style.getPropertyValue("--nv") || "0") || 0,
        leve: document.documentElement.hasAttribute("data-leve"),
        reduz: matchMedia("(prefers-reduced-motion: reduce)").matches,
        aoPronto: () => caixa.setAttribute("data-stage", ""),
        aoPerder: () => { caixa.removeAttribute("data-stage"); volta(); },
      });
      if (!orb.current) volta();
    }, volta);
    return () => { morto = true; clearTimeout(limite); caixa.removeAttribute("data-gl"); orb.current?.destruir(); orb.current = null; caixa.removeAttribute("data-stage"); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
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
      if (Math.abs(v - ult) > 0.004) { ult = v; el.style.setProperty("--nv", v.toFixed(3)); }
    };
    raf = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(raf);
  }, []);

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
    const limite = setTimeout(abrir, 9000);
    void Promise.all(PRE.map((n) => carregar(`${IMG}${n}.webp`))).then(() => { clearTimeout(limite); requestAnimationFrame(() => requestAnimationFrame(abrir)); });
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

  const descer = () => document.querySelector(".cmod")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  const nomeVoz = aoVivo ? "Encerrar conversa com o Mentor IA" : conectando ? "Conectando ao Mentor IA" : "Falar com o Mentor IA";
  // estado real do Mentor: o texto da cápsula acompanha a conversa de voz (ou o motivo de ela não abrir)
  const faseOff = !falando && (est?.fase === "plano" || est?.fase === "esgotado" || est?.fase === "indisponivel" || est?.fase === "erro") ? est.fase : null;
  const statusMentor = aoVivo ? (mentorFala ? "Falando" : "Ouvindo") : conectando ? "Conectando" : faseOff === "plano" ? "Plano Premium" : faseOff === "esgotado" ? "Saldo esgotado" : faseOff ? "Indisponível" : "Online";
  const estadoVoz = aoVivo ? (mentorFala ? "fala" : "ouve") : conectando ? "conectando" : "parado";
  // mini esferas em órbita (aleatória) ao redor da esfera grande: passam por trás (z baixo) e pela frente (z alto)
  useEffect(() => {
    const raiz = wrap.current;
    if (!raiz) return;
    const nos = Array.from(raiz.querySelectorAll<HTMLElement>(".hx-orbita"));
    const e = P.esfera!;
    const sc = e.w / 496;
    const cx = e.x + e.w / 2, cy = e.y + (e.w * 436) / 444 / 2;
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const o = nos.map((no, i) => {
      const nome = `mini-${i + 1}`;
      const m = P[nome]!;
      return {
        no, img: no.querySelector("img")!, m,
        t: rnd(0, Math.PI * 2), w: rnd(0.45, 0.85) * (Math.random() < 0.5 ? -1 : 1) * (1 + i * 0.12),
        rx: rnd(290, 380) * sc, ry: rnd(70, 150) * sc, tilt: rnd(-28, 28) * Math.PI / 180, ph: rnd(0, 6.28), base: m.w,
      };
    });
    let raf = 0, ant = performance.now();
    const laco = (agora: number) => {
      raf = requestAnimationFrame(laco);
      const dt = Math.min(0.05, (agora - ant) / 1000);
      ant = agora;
      for (const k of o) {
        k.t += k.w * dt;
        const u = k.no.offsetWidth / k.base;
        if (!u) continue;
        const wob = 1 + 0.06 * Math.sin(agora / 1900 + k.ph);
        const ex = Math.cos(k.t) * k.rx * wob, ey = Math.sin(k.t) * k.ry * wob;
        const px = cx + ex * Math.cos(k.tilt) - ey * Math.sin(k.tilt);
        const py = cy + ex * Math.sin(k.tilt) + ey * Math.cos(k.tilt);
        const prof = Math.sin(k.t); // >0: na frente
        const esc = 0.82 + 0.28 * prof;
        const mh = k.no.offsetHeight / u;
        const dx = (px - (k.m.x + k.m.w / 2)) * u, dy = (py - (k.m.y + mh / 2)) * u;
        k.img.style.transform = `translate3d(${dx.toFixed(1)}px,${dy.toFixed(1)}px,0) scale(${esc.toFixed(3)})`;
        k.no.style.zIndex = prof > 0 ? "6" : "2";
      }
    };
    raf = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(raf);
  }, [P]);

  // eslint-disable-next-line @next/next/no-img-element
  const Img = (n: string) => <img src={`${IMG}${n}.webp`} alt="" draggable={false} />;
  // camadas: nome, animação de entrada, atraso (s), z
  const el = (n: string, a: Anim, d: number, z: number, cls = "", children?: React.ReactNode, extra?: CSSProperties) => (
    <div key={`${n}${cls}`} className={`hx-el hx-${a} z${z} ${cls}`} style={vars(P[n]!, d, extra)}>
      {children ?? Img(n)}
    </div>
  );
  const mask = (n: string, sd: number) => ({ "--m": `url(${IMG}${n}.webp)`, "--sd": `${sd}s` }) as CSSProperties;
  // posições auxiliares (linhas em CSS), em unidades de arte
  const fio = desk
    ? { vl: { x: 110, y: 254, w: 143 }, vb: { x: 111, y: 693, w: 124 }, ll: { x: 612, y: 822, w: 118 }, lr: { x: 1214, y: 822, w: 118 }, dv: { x: 272, y: 74, h: 80 }, av: { x: 560, y: 776, w: 800 }, fl: { y: 0 }, bh: 70 }
    : { vl: { x: 75, y: 322, w: 129 }, vb: { x: 72, y: 727, w: 126 }, ll: { x: 100, y: 1441, w: 112 }, lr: { x: 727, y: 1441, w: 114 }, dv: { x: 219, y: 114, h: 98 }, av: { x: 100, y: 1380, w: 741 }, fl: { y: 0 }, bh: 130 };

  return (
    <main className="ho" data-m={k}>
      {PRE.slice(0, 4).map((n) => <link key={n} rel="preload" as="image" href={`${IMG}${n}.webp`} />)}
      <div className="ho-hero" data-m={k} ref={wrap} data-voz={aoVivo ? (mentorFala ? "fala" : "ouve") : conectando ? "con" : undefined}>
        <div className="hx" style={{ aspectRatio: `${W} / ${H}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hx-placa" src={`${IMG}placa.webp`} alt="" draggable={false} />
          {el("caveira", "fade", 0.1, 1, desk ? "" : "")}
          {/* palco 3D: esfera, plataforma e órbitas (a arte em camadas abaixo é o fallback sem WebGL) */}
          <div className="hx-stage z3" style={{ "--x": palcoGeo.reg.x, "--y": palcoGeo.reg.y, "--w": palcoGeo.reg.w, "--h": palcoGeo.reg.h } as CSSProperties} aria-hidden="true"><canvas ref={orbCv} /></div>
          {/* brilho vermelho atrás da esfera e feixe sobre o pedestal */}
          <div className="hx-feixe z2" style={{ "--x": P.pedestal!.x + P.pedestal!.w * 0.18, "--y": P.pedestal!.y - P.pedestal!.w * 0.04, "--w": P.pedestal!.w * 0.64, "--h": P.pedestal!.w * 0.16 } as CSSProperties} aria-hidden="true" />
          {el("mini-1", "pop", 0.9, 3, "hx-orbita")}
          {el("mini-2", "pop", 1.0, 3, "hx-orbita")}
          {el("mini-3", "pop", 1.1, 3, "hx-orbita")}
          {el("pedestal", "up", 0.35, 3, "hx-ped")}
          {/* esfera: botão da conversa por voz */}
          {el("esfera", "pop", 0.25, 4, "", (
            <button type="button" className="hx-bt" style={{ borderRadius: "50%" }} aria-pressed={aoVivo} disabled={conectando} onClick={alternar} onPointerDown={toque} aria-label={nomeVoz}>
              <span className="hx-esfera-w">
                
                <i className="hx-onda" /><i className="hx-onda o2" />
                {Img("esfera-base")}
                <i className="hx-neon" style={{ "--m": `url(${IMG}esfera.webp)` } as CSSProperties} />
                <i className="hx-logos" aria-hidden="true">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="hx-lg" src={`${IMG}esfera-logo.webp`} alt="" draggable={false} />
                </i>
                <i className="hx-polido" style={{ "--m": `url(${IMG}esfera.webp)` } as CSSProperties} />
              </span>
            </button>
          ))}
          {/* textos */}
          {el("logo-simbolo", "drop", 0.2, 6, "hx-shine", undefined, mask("logo-simbolo", 3))}
          <i className="hx-fio pret v z6" style={{ "--x": fio.dv.x, "--y": fio.dv.y, "--w": 2.4, "--h": fio.dv.h, "--d": "0.5s" } as CSSProperties} aria-hidden="true" />
          {el("logo-nome", "lt", 0.4, 6, "hx-shine", undefined, mask("logo-nome", 3.6))}
          <i className="hx-fio verm z6" style={{ "--x": fio.vl.x, "--y": fio.vl.y, "--w": fio.vl.w, "--d": "0.6s" } as CSSProperties} aria-hidden="true" />
          {/* tipografia real (antes eram imagens): título em Big Shoulders, slogan em Inter Tight */}
          <div className="hx-bloco z6" style={{ "--x": P["titulo-1"]!.x, "--y": P["titulo-1"]!.y, "--s": P["titulo-1"]!.w / 402 } as CSSProperties} aria-hidden="true">
            <p className="hx-tit">
              <span className="hx-ln"><b style={{ "--l": 0 } as CSSProperties}>Seu futuro</b></span>
              <span className="hx-ln"><b style={{ "--l": 1 } as CSSProperties}>começa</b></span>
              <span className="hx-ln hx-aq"><b style={{ "--l": 2 } as CSSProperties}>aqui.</b></span>
            </p>
            <p className="hx-slg"><span>Estude. Evolua.</span><strong>Conquiste.</strong></p>
          </div>
          <i className="hx-fio verm z6" style={{ "--x": fio.vb.x, "--y": fio.vb.y, "--w": fio.vb.w, "--d": "1.8s" } as CSSProperties} aria-hidden="true" />
          {/* cápsula Mentor IA: também abre a conversa */}
          {el("pilula", "rt", 0.5, 7, "hx-pil", (
            <button type="button" className="hx-bt" style={{ borderRadius: 999 }} aria-pressed={aoVivo} disabled={conectando} onClick={alternar} aria-label={nomeVoz} data-estado={estadoVoz} data-off={faseOff ?? undefined}>
              <span className="hx-pl-eq" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span>
              <span className="hx-pl-tx"><b>Mentor IA</b><span role="status" aria-live="polite"><em aria-hidden="true" />{statusMentor}</span></span>
              <span className="hx-pl-eq hx-pl-eq2" aria-hidden="true"><i /><i /><i /><i /><i /><i /><i /></span>
            </button>
          ))}
          {/* chamada + seta */}
          <i className="hx-fio pret z6" style={{ "--x": fio.ll.x, "--y": fio.ll.y, "--w": fio.ll.w, "--o": "100%", "--d": "1.9s" } as CSSProperties} aria-hidden="true" />
          <p className="hx-fale z6" aria-hidden="true" style={{ "--x": P["fale-texto"]!.x, "--y": P["fale-texto"]!.y, "--w": P["fale-texto"]!.w, "--s": P["titulo-1"]!.w / 402 } as CSSProperties}>Fale com seu Mentor</p>
          <i className="hx-fio pret z6" style={{ "--x": fio.lr.x, "--y": fio.lr.y, "--w": fio.lr.w, "--d": "1.9s" } as CSSProperties} aria-hidden="true" />
          {el("seta", "up", 2.2, 7, "hx-seta", (
            <button type="button" className="hx-bt" style={{ borderRadius: "50%" }} onClick={descer} aria-label="Ver os cartões">
              {Img("seta")}
            </button>
          ))}
          <p className="hx-aviso" style={{ "--x": fio.av.x, "--y": fio.av.y, "--w": fio.av.w } as CSSProperties} role="status" aria-live="polite">{aoVivo ? "Toque na esfera para encerrar" : falando ? null : aviso}</p>
          <h1 className="hx-sr">Seu futuro começa aqui. Estude. Evolua. Conquiste. Fale com seu Mentor IA.</h1>
          <div className="hx-base" style={{ "--bh": fio.bh } as CSSProperties} aria-hidden="true" />
        </div>
        {falando && <MentorVoz semTela autoStart boasVindas onEstado={estado} onLevel={(fn) => { nivelRef.current = fn; }} />}
        <div className="ho-dim" aria-hidden="true" />
        <div className="ho-veil" aria-hidden="true" />
      </div>
      <CarrosselModulos />
    </main>
  );
}

const assinarDesk = (f: () => void) => { const m = matchMedia("(min-width:1000px)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

/** Celular: arte vertical. Desktop (≥1000px): arte horizontal, capa em cima e os cartões embaixo. */
export function HeroOperador() {
  const desk = useSyncExternalStore(assinarDesk, () => matchMedia("(min-width:1000px)").matches, () => false);
  return <Hero key={desk ? "d" : "m"} desk={desk} />;
}
