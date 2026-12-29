"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import dynamic from "next/dynamic";
import type { MentorPanelState } from "@/components/mentor/types";
import { criarEsferaViva, MARGEM, type EsferaViva } from "@/components/mentor-experiencia/esfera-gl";
import { releaseStaleScrollLock, watchStuckScroll } from "@/lib/scroll-lock";
import { Acessos, type AgoraDoAluno } from "./inicio/acessos";
import { FundoArte } from "@/components/fundo/fundo-arte";
import { BaseViva } from "@/components/fundo/base-viva";
import { ART, LAY } from "./hero-layout";
import "./hero-operador.css";
import "./hero-esfera.css";
import "@fontsource-variable/archivo/wdth.css";
import "./inicio/inicio.css";

/**
 * Página inicial. Capa: caveira, esfera do Mentor (viva; ao toque abre a experiência do Mentor), logo e título em camadas. O fundo é um estúdio liso e um palco de laca preta
 * sob a esfera, em 3D (WebGL, só redesenha ao rolar). Abaixo, os três acessos.
 * Celular: arte 941x1672. Desktop (≥1000px): arte 1672x941.
 */
const IMG = "/hero/n/";
const PRE = [`${IMG}caveira.webp`, "/mentor-esfera/cristal.webp", `${IMG}logo-nome.webp`, `${IMG}logo-simbolo.webp`];

const carregarExperiencia = () => import("@/components/mentor-experiencia/experiencia");
const MentorExperiencia = dynamic(() => carregarExperiencia().then((m) => m.MentorExperiencia), { ssr: false });

interface PropsHero { dados: Promise<AgoraDoAluno>; /** galeria: dados do Mentor em memória */ demo?: MentorPanelState | undefined; base?: string }

type Anim = "fade" | "drop" | "lt" | "pop";
const vars = (p: { x: number; y: number; w: number }, d: number, extra?: CSSProperties) =>
  ({ "--x": p.x, "--y": p.y, "--w": p.w, "--d": `${d}s`, ...extra }) as CSSProperties;

function Hero({ desk, dados, demo, base }: { desk: boolean } & PropsHero) {
  const k = desk ? "d" : "m";
  const P = LAY[k];
  const { W } = ART[k];
  const wrap = useRef<HTMLDivElement>(null);
  // ---------- a esfera viva: um globo de cristal em 3D com uma rede nervosa dentro; o retrato dela fica por baixo como reserva ----------
  const casa = useRef<HTMLSpanElement>(null), alvo = useRef<HTMLSpanElement>(null), [esfera, setEsfera] = useState<EsferaViva | null>(null);
  const [aberta, setAberta] = useState<{ toque: { x: number; y: number } | null; voz: boolean } | null>(null);
  const pousar = useCallback((e: EsferaViva) => { const c = casa.current, a = alvo.current; if (!c || !a) return; if (e.tela.parentElement !== c) c.append(e.tela); const r = a.offsetWidth / 2, m = r * MARGEM; const b = document.querySelector(".base-viva");
    // o prato no meio da base (medido na arte): a esfera flutua em cima dele, então a distância entre os dois muda o tempo todo
    const prato = () => { const p = b?.getBoundingClientRect(), o = a.getBoundingClientRect(); return p && p.width > 40 ? ([p.left + p.width * 0.502 - o.left - o.width / 2, p.top + p.height * 0.353 - o.top - o.height / 2, p.width * 0.222, p.height * 0.131] as const) : null; };
    Object.assign(e.quadro, { cx: m, cy: m, r, pf: 0, prato }); e.medir(); e.calma(true); }, []);
  useEffect(() => {
    if (document.documentElement.hasAttribute("data-leve") || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let e: EsferaViva | null = null, morta = false;
    // a imagem assume primeiro e só depois a tela viva sai de cena: sem isso a esfera sumiria por um quadro
    const trocar = () => { const velha = e; e = null; if (!velha) return; velha.pausar(true); setEsfera(null); setTimeout(() => velha.destruir(), 260); };
    const comecar = () => {
      if (morta) return;
      e = criarEsferaViva({ aoPronto: () => { if (e) setEsfera(e); }, aoPerder: () => trocar() }); if (e) pousar(e);
    };
    // a capa abre primeiro; a esfera acorda logo depois
    const t = setTimeout(comecar, 500), ro = new ResizeObserver(() => { if (e && e.tela.parentElement === casa.current) pousar(e); }); if (alvo.current) ro.observe(alvo.current);
    // o app percebeu que o aparelho está sofrendo: a esfera volta a ser a imagem (se ela estiver em uso, espera a próxima visita)
    const mo = new MutationObserver(() => { if (e && e.tela.parentElement === casa.current && document.documentElement.hasAttribute("data-leve")) { mo.disconnect(); trocar(); } }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-leve"] });
    return () => { morta = true; clearTimeout(t); ro.disconnect(); mo.disconnect(); setEsfera(null); e?.destruir(); };
  }, [pousar]);
  useEffect(() => { const t = setTimeout(() => void carregarExperiencia(), 2500); return () => clearTimeout(t); }, []);
  const origem = useCallback(() => alvo.current?.getBoundingClientRect() ?? null, []);
  const preparar = () => { void carregarExperiencia().then((m) => { if (!demo) m.adiantar(); }); };
  const encostar = (e: React.PointerEvent) => { try { navigator.vibrate?.(12); } catch { /* sem feedback tátil: a interação segue igual */ } esfera?.maquina.entrar("pressao"); esfera?.ponteiro(e.clientX, e.clientY, true); preparar(); };
  const largar = () => { esfera?.maquina.sair("pressao"); esfera?.soltar(); };
  // teclado e leitor de tela não têm ponto de toque: a onda nasce no centro
  const abrir = (e: React.MouseEvent, voz: boolean) => { const o = origem(); setAberta({ voz, toque: !voz && e.detail > 0 ? { x: e.clientX, y: e.clientY } : o ? { x: o.left + o.width / 2, y: voz ? o.bottom - 4 : o.top + o.height / 2 } : null }); };
  // a base gira com a esfera; quando a experiência cobre a página, descansa
  const vida = useCallback(() => esfera?.vida() ?? null, [esfera]), [coberta, setCoberta] = useState(false);
  useEffect(() => { const t = setTimeout(() => setCoberta(!!aberta), aberta ? 1100 : 0); return () => clearTimeout(t); }, [aberta]);
  const fechou = useCallback(() => { setAberta(null); }, []);
  // de volta: a esfera pousa no lugar dela antes de a tela ser pintada
  useLayoutEffect(() => { if (!aberta && esfera) pousar(esfera); }, [aberta, esfera, pousar]);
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
  const pos = desk ? { voz: { x: 960, y: 702 }, vl: { x: 110, y: 254, w: 143 }, dv: { x: 272, y: 74, h: 80 } } : { voz: { x: 470.5, y: 1282 }, vl: { x: 75, y: 322, w: 129 }, dv: { x: 219, y: 114, h: 98 } };

  return (
    <main className="ho in" data-m={k}>
      <FundoArte arte="estudio" centro="[data-esfera]"><BaseViva vida={vida} parada={coberta} /></FundoArte>
      {PRE.map((n) => <link key={n} rel="preload" as="image" href={n} />)}
      <div className="ho-hero" data-m={k} ref={wrap} data-viva={esfera ? "" : undefined} data-aberta={aberta ? "" : undefined}>
        <div className="hx" style={{ aspectRatio: `${W} / ${desk ? 800 : 1448}` }}>
          {el("caveira", "fade", 0.1, 1)}
          {/* esfera: abre a experiência do Mentor */}
          {el("esfera", "pop", 0.25, 4, "", (
            <button type="button" className="hx-bt" style={{ borderRadius: "50%" }} aria-haspopup="dialog" aria-expanded={!!aberta} aria-label="Abrir o Mentor IA" data-testid="inicio-esfera" onClick={(e) => abrir(e, false)} onFocus={preparar}
              onPointerEnter={(e) => { if (e.pointerType !== "touch") { esfera?.maquina.entrar("atencao"); preparar(); } }} onPointerMove={(e) => esfera?.ponteiro(e.clientX, e.clientY, e.buttons > 0)} onPointerDown={encostar} onPointerUp={largar} onPointerCancel={largar} onPointerLeave={() => { esfera?.maquina.sair(); esfera?.soltar(); }}>
              <span className="hx-esfera-w" data-esfera="">
                <span className="hx-ref">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img className="hx-ref-base" src="/mentor-esfera/cristal.webp" alt="" draggable={false} width={1000} height={1000} decoding="async" />
                </span>
                <span className="hx-alvo" ref={alvo} aria-hidden="true"><span className="hx-viva" ref={casa} /></span>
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
          {/* o botão da conversa: logo abaixo da esfera; abre a experiência já na voz */}
          <button type="button" className="in-falar" aria-haspopup="dialog" onClick={(e) => abrir(e, true)} onPointerDown={preparar} onFocus={preparar} aria-label="Falar com o Mentor IA" style={{ "--x": pos.voz.x, "--y": pos.voz.y } as CSSProperties}>
            <i className="in-onda" aria-hidden="true"><b /><b /><b /><b /><b /></i>
            <span><strong>Falar com o Mentor</strong><small>Conversa por voz</small></span>
          </button>
          <h1 className="hx-sr">Seu futuro começa aqui. Estude. Evolua. Conquiste. Fale com seu Mentor IA.</h1>
        </div>
        {aberta && <MentorExperiencia esfera={esfera} origem={origem} toque={aberta.toque} vozJa={aberta.voz} demo={demo} base={base ?? ""} aoFechar={fechou} />}
      </div>
      <Acessos dados={dados} />
    </main>
  );
}

const assinarDesk = (f: () => void) => { const m = matchMedia("(min-width:1000px)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

/** Celular: arte vertical. Desktop (≥1000px): arte horizontal, capa em cima e os cartões embaixo. */
export function HeroOperador(p: PropsHero) {
  const desk = useSyncExternalStore(assinarDesk, () => matchMedia("(min-width:1000px)").matches, () => false);
  return <Hero key={desk ? "d" : "m"} desk={desk} {...p} />;
}
