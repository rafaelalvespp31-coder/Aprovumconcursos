"use client";

import { TemaLinha } from "@/components/tema/tema-toggle";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { usePathname } from "next/navigation";
import { BookOpenText, ChartNoAxesCombined, ChevronRight, Landmark, Gamepad2, Settings, X } from "lucide-react";
import "@/components/ui/borda-viva.css";
import { useBordaViva } from "@/components/ui/borda-viva";
import "./menu-app.css";

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/concursos", rotulo: "Concursos e editais", Icone: Landmark },
  { href: "/desempenho", rotulo: "Desempenho", Icone: ChartNoAxesCombined },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/trilhas", rotulo: "Aulas e estudos", Icone: BookOpenText },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;


/**
 * Canvas da arte de referência: 2048 x 768 px. O menu usa a faixa vertical y 258..650 (halo do botão central incluído);
 * toda posição abaixo está em px desse canvas e vira porcentagem da caixa, então escala com a largura da tela sem deformar.
 */
const CX0 = 0, CY0 = 258, CW = 2048, CH = 392;
type Cx = readonly [x: number, y: number, w: number, h: number];
const box = ([x, y, w, h]: Cx) => ({ left: `${((x - CX0) / CW) * 100}%`, top: `${((y - CY0) / CH) * 100}%`, width: `${(w / CW) * 100}%`, height: `${(h / CH) * 100}%` });
/** Área de toque de cada aba (300 x 280 px do canvas) e a posição do ícone e do rótulo dentro dela. */
const TOQUE_Y = 340, TOQUE_W = 300, TOQUE_H = 280;
const dentro = (x0: number, [x, y, w, h]: Cx) => ({ left: `${((x - x0) / TOQUE_W) * 100}%`, top: `${((y - TOQUE_Y) / TOQUE_H) * 100}%`, width: `${(w / TOQUE_W) * 100}%`, height: `${(h / TOQUE_H) * 100}%` });
const ABAS = [
  { k: "inicio", href: "/painel", nome: "Início", x0: 100, cx: 250, ic: [190, 395, 120, 110], tx: [190, 510, 120, 55], luz: false },
  { k: "redacao", href: "/redacao", nome: "Redação IA", x0: 475, cx: 625, ic: [560, 390, 130, 120], tx: [515, 510, 235, 55], luz: true },
  { k: "questoes", href: "/questoes", nome: "Questões", x0: 1285, cx: 1435, ic: [1365, 390, 140, 115], tx: [1340, 510, 190, 55], luz: true },
  { k: "mais", href: "", nome: "Mais", x0: 1665, cx: 1815, ic: [1745, 390, 140, 115], tx: [1735, 510, 160, 55], luz: false },
] as const satisfies readonly { k: string; href: string; nome: string; x0: number; cx: number; ic: Cx; tx: Cx; luz: boolean }[];
const G = "/menu/glass";
/* Peças do vidro e do botão central (posição no canvas de referência) */
const PECAS = { vidro: [61, 372, 1926, 214], botao: [870, 315, 310, 300], brilho: [874, 315, 306, 300], halo: [700, 270, 650, 390] } as const satisfies Record<string, Cx>;
const SEPARADORES: readonly (readonly [number, number])[] = [[426, 1], [1612, 4]]; // sem as linhas ao redor do botão central

/**
 * Menu inferior ÚNICO do app (celular): Início, Redação IA, A (Mentor), Questões e Mais. O Mentor flutuante se encaixa em cima do A
 * (selo de novidades, avisos e painel do Mentor); no computador o menu é o da barra lateral / cabeçalho.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const raiz = useRef<HTMLElement>(null);
  useBordaViva();
  const [pend, setPend] = useState<{ k: string; de: string | null } | null>(null);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/questoes") ? "questoes" : null;
  const sel = mais ? "mais" : pend && pend.de === ativo ? pend.k : ativo;
  const cxSel = ABAS.find((a) => a.k === sel)?.cx;
  const barra = useRef<HTMLDivElement>(null);
  const antes = useRef<string | null | undefined>(undefined);
  const [iconeBola, setIconeBola] = useState<string | null>(null);

  // Bolinha da aba ativa: ao trocar de aba ela sai do encaixe, voa em arco e pousa na nova aba; o recorte do vidro fecha e abre junto.
  useLayoutEffect(() => {
    const el = barra.current;
    if (!el) return;
    const de = antes.current, para = sel;
    if (de === para) return; // (modo estrito do React roda o efeito duas vezes)
    antes.current = para;
    const aba = (k: string | null | undefined) => ABAS.find((a) => a.k === k);
    const reduz = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const bx = (k: string) => ((aba(k)?.cx ?? 0) / CW) * 100;
    const nx = (k: string) => (((aba(k)?.cx ?? 0) - PECAS.vidro[0]) / PECAS.vidro[2]) * 100;
    const icone = (k: string) => `${G}/icones/icone_${k === "inicio" ? "inicio" : k === "redacao" ? "redacao_ia" : k}.webp`;
    gsap.killTweensOf(el);
    const fim = () => { if (para) setIconeBola(icone(para)); };
    if (!para) { // página sem aba: a bolinha sai e o vidro fecha o encaixe
      if (reduz || !de) { gsap.set(el, { "--nr": 0, "--bo": 0 }); return; }
      gsap.timeline().to(el, { "--by": -190, "--bo": 0, duration: 0.4, ease: "power2.in" }).to(el, { "--nr": 0, duration: 0.3, ease: "power2.in" }, 0);
      return;
    }
    if (reduz) { gsap.set(el, { "--bx": bx(para), "--nx": nx(para), "--nr": 1, "--by": 0, "--bo": 1, "--bs": 1 }); fim(); return; }
    if (!de) { // primeira aparição: cai do alto no encaixe
      setIconeBola(icone(para));
      gsap.set(el, { "--bx": bx(para), "--nx": nx(para), "--nr": 0, "--by": -230, "--bo": 0, "--bs": 0.6 });
      gsap.timeline({ delay: 0.45 })
        .to(el, { "--bo": 1, "--bs": 1, duration: 0.25, ease: "power1.out" }, 0)
        .to(el, { "--by": 0, duration: 0.7, ease: "back.out(1.7)" }, 0)
        .to(el, { "--nr": 1, duration: 0.55, ease: "back.out(1.4)" }, 0.28);
      return;
    }
    // troca de aba: 1) a bolinha sobe e esvazia 2) voa em arco 3) cai, o encaixe abre e o novo ícone aparece
    const cur = gsap.getProperty(el, "--bx") as number;
    const tl = gsap.timeline();
    tl.to(el, { "--bi": 0, "--bs": 0.92, "--by": -130, duration: 0.24, ease: "power2.out" }, 0)
      .to(el, { "--nr": 0, duration: 0.22, ease: "power2.in" }, 0)
      .set(el, { "--nx": nx(para) }, 0.24)
      .to(el, { "--bx": bx(para), duration: 0.46, ease: "power2.inOut" }, 0.12)
      .to(el, { "--by": -165, duration: 0.22, ease: "sine.out" }, 0.2)
      .call(fim, undefined, 0.5)
      .to(el, { "--by": 0, "--bs": 1, duration: 0.5, ease: "back.out(1.9)" }, 0.46)
      .to(el, { "--nr": 1, duration: 0.5, ease: "back.out(1.5)" }, 0.5)
      .to(el, { "--bi": 1, duration: 0.2, ease: "power1.out" }, 0.68)
      .fromTo(el, { "--sq": 0 }, { "--sq": 1, duration: 0.12, ease: "power1.out", yoyo: true, repeat: 1 }, 0.58);
    void cur;
    return () => { tl.progress(1); };
  }, [sel]);

  // O Mentor só se encaixa no A enquanto o menu está mesmo visível; fora disso ele volta a ser a bolha solta.
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const html = document.documentElement;
    const marcar = () => { if (el.getClientRects().length > 0) { html.dataset.menuInferior = ""; html.dataset.menuApp = ""; } else { delete html.dataset.menuInferior; delete html.dataset.menuApp; } };
    marcar();
    // filtro SVG dentro do backdrop-filter só funciona no Chromium
    const lente = /Chrome\/|Edg\//.test(navigator.userAgent) && CSS.supports("backdrop-filter", "url(#ma-lente)");
    if (lente) html.dataset.maLente = "";
    const ro = new ResizeObserver(marcar);
    ro.observe(el);
    return () => { ro.disconnect(); delete html.dataset.menuInferior; delete html.dataset.menuApp; delete html.dataset.maLente; };
  }, []);
  // Efeito de "dedo pressionando" no A: o toque cai na bolha do Mentor (por cima do A), então escutamos na janela e marcamos o html
  useEffect(() => {
    const html = document.documentElement;
    const alvo = (e: Event) => (e.target instanceof Element ? e.target.closest(".ma-a, .mentor-flut") : null);
    const baixo = (e: PointerEvent) => {
      if (!alvo(e)) return;
      html.dataset.maPress = "";
      try { navigator.vibrate?.(10); } catch { /* sem vibração neste aparelho */ }
    };
    const solta = () => { delete html.dataset.maPress; };
    window.addEventListener("pointerdown", baixo, true);
    window.addEventListener("pointerup", solta, true);
    window.addEventListener("pointercancel", solta, true);
    window.addEventListener("blur", solta);
    return () => {
      window.removeEventListener("pointerdown", baixo, true);
      window.removeEventListener("pointerup", solta, true);
      window.removeEventListener("pointercancel", solta, true);
      window.removeEventListener("blur", solta);
      delete html.dataset.maPress;
    };
  }, []);
  useEffect(() => {
    const abrir = () => setMais(true);
    window.addEventListener("hc:mais", abrir);
    return () => window.removeEventListener("hc:mais", abrir);
  }, []);
  useEffect(() => {
    if (!mais) return;
    fechar.current?.focus();
    const tecla = (ev: KeyboardEvent) => { if (ev.key === "Escape") setMais(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [mais]);

  return (
    <>
      <nav ref={raiz} className="ma" aria-label="Menu principal" data-testid="menu-inferior" onPointerDown={() => { try { navigator.vibrate?.(6); } catch { /* sem vibração neste aparelho */ } }}>
        {/* Lente do vidro (Chromium): o que passa por trás aumenta de leve e fica embaçado, como no menu do Instagram */}
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden focusable="false"><filter id="ma-lente" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB"><feImage href="data:image/svg+xml;utf8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='200' height='100' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='r' x1='0' x2='1' y1='0' y2='0'%3E%3Cstop offset='0' stop-color='rgb(140,0,0)'/%3E%3Cstop offset='1' stop-color='rgb(116,0,0)'/%3E%3C/linearGradient%3E%3ClinearGradient id='g' x1='0' x2='0' y1='0' y2='1'%3E%3Cstop offset='0' stop-color='rgb(0,140,0)'/%3E%3Cstop offset='1' stop-color='rgb(0,116,0)'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='200' height='100' fill='black'/%3E%3Crect width='200' height='100' fill='url(%23r)'/%3E%3Crect width='200' height='100' fill='url(%23g)' style='mix-blend-mode:screen'/%3E%3C/svg%3E" preserveAspectRatio="none" result="m" /><feDisplacementMap in="SourceGraphic" in2="m" scale="90" xChannelSelector="R" yChannelSelector="G" /><feGaussianBlur stdDeviation="1.8" /></filter></svg>
        <div className="ma-barra" ref={barra}>
          {/* Vidro de verdade: só desfoca o que passa por trás; o formato (bordas que se dissolvem) vem da máscara das artes de vidro */}
          <i className="ma-vidro" style={box(PECAS.vidro)} aria-hidden />
          {SEPARADORES.map(([x, n]) => (
            // eslint-disable-next-line @next/next/no-img-element -- recorte da arte (divisória vertical)
            <img key={n} className="ma-sep" src={`${G}/separadores/separador_${n}.webp`} alt="" style={box([x, 385, 11, 185])} draggable={false} />
          ))}
          {/* Iluminação discreta atrás de Redação IA e Questões (Início e Mais ficam sem neon) */}
          {ABAS.filter((a) => a.luz).map((a) => <i key={a.k} className={"ma-lz" + (sel === a.k ? " on" : "")} style={box([a.cx - 150, 380, 300, 190])} aria-hidden />)}
          {/* aro do encaixe: acompanha a bolinha e desenha a borda curva do vidro ao redor dela */}
          <span className="ma-encaixe" style={box(PECAS.vidro)} aria-hidden><i className="ma-aro" /></span>
          <span className="ma-bola" aria-hidden>{iconeBola && (
            // eslint-disable-next-line @next/next/no-img-element -- ícone recortado da arte
            <img src={iconeBola} alt="" draggable={false} />
          )}</span>
          {ABAS.map((a) => {
            const props = { className: "ma-i" + (sel === a.k ? " on" : ""), "data-aba": a.k, style: { left: `${(a.x0 / CW) * 100}%`, top: `${((TOQUE_Y - CY0) / CH) * 100}%`, width: `${(TOQUE_W / CW) * 100}%`, height: `${(TOQUE_H / CH) * 100}%` } };
            const filhos = (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- ícone recortado da arte */}
                <img className="ma-ic" src={`${G}/icones/icone_${a.k === "inicio" ? "inicio" : a.k === "redacao" ? "redacao_ia" : a.k}.webp`} alt="" style={dentro(a.x0, a.ic)} draggable={false} />
                {/* eslint-disable-next-line @next/next/no-img-element -- rótulo recortado da arte */}
                <img className="ma-tx" src={`${G}/textos/texto_${a.k === "redacao" ? "redacao_ia" : a.k}.webp`} alt="" style={dentro(a.x0, a.tx)} draggable={false} />
              </>
            );
            return a.k === "mais" ? (
              <button key={a.k} type="button" {...props} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)}>{filhos}</button>
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} {...props} onClick={() => setPend({ k: a.k, de: ativo })} aria-label={a.nome} aria-current={ativo === a.k ? "page" : undefined}>{filhos}</Link>
            );
          })}
          {/* Botão central: brilho vermelho (CSS), botão da arte (aro, disco e marca) e reflexo metálico que corre pelo aro */}
          <span className="ma-centro" aria-hidden>
            <i className="ma-halo" style={box(PECAS.halo)} />
            <i className="ma-flare ma-fl-a" /><i className="ma-flare ma-fl-b" /><i className="ma-flare ma-fl-c" /><i className="ma-flare ma-fl-d" />
            <span className="ma-botao">
              {/* eslint-disable-next-line @next/next/no-img-element -- botão central recortado da arte */}
              <img className="ma-disco" src={`${G}/botao/botao_central_completo.webp`} alt="" style={box(PECAS.botao)} draggable={false} />
              <i className="ma-brilho" style={{ ...box(PECAS.brilho), ["--m" as string]: `url(${G}/botao/aro_metalico_e_contorno.webp)` }} />
            </span>
          </span>
        </div>
        {/* A central: o Mentor flutuante fica por cima (transparente) e recebe o toque; sem ele, o A leva à conversa do Mentor */}
        <Link href={`${basePath}/mentor`} className="ma-a" aria-label="Mentor IA"></Link>
      </nav>

      {mais && (
        <div className="ma-mais" role="dialog" aria-modal="true" aria-label="Mais opções">
          <button type="button" className="ma-mais-fundo" aria-label="Fechar" tabIndex={-1} onClick={() => setMais(false)} />
          <div className="ma-mais-folha">
            <div className="ma-mais-cab"><b>Mais</b><button ref={fechar} type="button" aria-label="Fechar" onClick={() => setMais(false)}><X aria-hidden /></button></div>
            <ul>
              {MAIS.map((m) => (
                <li key={m.href}><Link href={`${basePath}${m.href}`} className="bv" onClick={() => setMais(false)}><span className="ma-mais-ico" aria-hidden><m.Icone /></span><span>{m.rotulo}</span><ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
            <TemaLinha />
          </div>
        </div>
      )}
    </>
  );
}
