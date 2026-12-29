"use client";

import { TemaLinha } from "@/components/tema/tema-toggle";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { usePathname } from "next/navigation";
import { BookOpenText, ChartNoAxesCombined, ChevronRight, Landmark, Gamepad2, Settings, X } from "lucide-react";
import "@/components/ui/borda-viva.css";
import { useBordaViva } from "@/components/ui/borda-viva";
import { GlassEffect, type ControleVidro } from "@/components/vidro/glass-effect";
import "./menu-app.css";

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/concursos", rotulo: "Concursos e editais", Icone: Landmark },
  { href: "/desempenho", rotulo: "Desempenho", Icone: ChartNoAxesCombined },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/trilhas", rotulo: "Aulas e estudos", Icone: BookOpenText },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;


const ABAS = [
  { k: "inicio", href: "/painel", nome: "Início", arte: "inicio" },
  { k: "redacao", href: "/redacao", nome: "Redação IA", arte: "redacao_ia" },
  { k: "questoes", href: "/questoes", nome: "Questões", arte: "questoes" },
  { k: "mais", href: "", nome: "Mais", arte: "mais" },
] as const;
const G = "/menu/glass";

/**
 * Menu inferior ÚNICO do app (celular): Início, Redação IA, A (Mentor), Questões e Mais. O Mentor flutuante se encaixa em cima do A
 * (selo de novidades, avisos e painel do Mentor); no computador o menu é o da barra lateral / cabeçalho.
 * É uma peça de vidro líquido (GlassEffect): a barra e a gota do A se fundem. A aba escolhida mora numa bolinha vermelha que voa em arco
 * de uma aba à outra; o vidro fecha quando ela sai e se abre em volta dela quando pousa.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const raiz = useRef<HTMLElement>(null), gota = useRef<HTMLElement>(null);
  useBordaViva();
  const [pend, setPend] = useState<{ k: string; de: string | null } | null>(null);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/questoes") ? "questoes" : null;
  const sel = mais ? "mais" : pend && pend.de === ativo ? pend.k : ativo;
  const barra = useRef<HTMLDivElement>(null), vidro = useRef<ControleVidro>(null), antes = useRef<string | null>(null), [naBola, setNaBola] = useState<string | null>(null);

  useLayoutEffect(() => {
    const el = barra.current; if (!el) return; const de = antes.current, para = sel; antes.current = para;
    const centro = (k: string) => { const a = el.querySelector<HTMLElement>(`[data-aba="${k}"]`)!; return a.offsetLeft + a.offsetWidth / 2; }, calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, segue = () => vidro.current?.acompanhar(120);
    gsap.killTweensOf(el);
    const ro = new ResizeObserver(() => { if (para && !gsap.isTweening(el)) { gsap.set(el, { "--bx": centro(para) }); segue(); } }); ro.observe(el);
    const tl = gsap.timeline({ onUpdate: segue, onComplete: segue }), fim = () => { ro.disconnect(); if (tl.progress() < 1) tl.kill(); };
    if (!para) { tl.to(el, { "--by": -34, "--bo": 0, duration: calmo ? 0 : 0.32, ease: "power2.in" }); return fim; } // página sem aba: a bolinha sai e o vidro fecha
    if (calmo) { setNaBola(para); tl.set(el, { "--bx": centro(para), "--by": 0, "--bo": 1, "--bs": 1, "--bi": 1, "--sq": 0 }); return fim; }
    if (!de) { // primeira aparição: cai do alto no encaixe
      setNaBola(para); tl.set(el, { "--bx": centro(para), "--by": -46, "--bo": 0, "--bs": 0.6, "--bi": 1 }).to(el, { "--bo": 1, "--bs": 1, duration: 0.22, ease: "power1.out" }, 0.35).to(el, { "--by": 0, duration: 0.66, ease: "back.out(1.9)" }, 0.35)
        .fromTo(el, { "--sq": 0 }, { "--sq": 1, duration: 0.1, ease: "power1.out", yoyo: true, repeat: 1 }, 0.56); return fim;
    }
    // troca de aba: sobe e esvazia → voa em arco por cima do A → cai no encaixe já com o ícone novo
    tl.to(el, { "--bo": 1, "--bi": 0, "--bs": 0.92, duration: 0.18, ease: "power2.out" }, 0).to(el, { "--by": -34, duration: 0.3, ease: "power2.out" }, 0).to(el, { "--bx": centro(para), duration: 0.44, ease: "power2.inOut" }, 0.08)
      .call(() => setNaBola(para), undefined, 0.36).to(el, { "--by": 0, "--bs": 1, duration: 0.5, ease: "back.out(2)" }, 0.38).to(el, { "--bi": 1, duration: 0.18, ease: "power1.out" }, 0.5).fromTo(el, { "--sq": 0 }, { "--sq": 1, duration: 0.1, ease: "power1.out", yoyo: true, repeat: 1 }, 0.54);
    return fim;
  }, [sel]);

  // O Mentor só se encaixa no A enquanto o menu está mesmo visível; fora disso ele volta a ser a bolha solta.
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const html = document.documentElement;
    const marcar = () => { if (el.getClientRects().length > 0) { html.dataset.menuInferior = ""; html.dataset.menuApp = ""; } else { delete html.dataset.menuInferior; delete html.dataset.menuApp; } };
    marcar();
    const ro = new ResizeObserver(marcar);
    ro.observe(el);
    return () => { ro.disconnect(); delete html.dataset.menuInferior; delete html.dataset.menuApp; };
  }, []);
  // Efeito de "dedo pressionando" no A: o toque cai na bolha do Mentor (por cima do A), então escutamos na janela e marcamos o html
  useEffect(() => {
    const html = document.documentElement;
    const alvo = (e: Event) => (e.target instanceof Element ? e.target.closest(".ma-a, .mentor-flut") : null);
    const baixo = (e: PointerEvent) => {
      if (!alvo(e)) return;
      html.dataset.maPress = ""; vidro.current?.apertar(gota.current, true);
      try { navigator.vibrate?.(10); } catch { /* sem vibração neste aparelho */ }
    };
    const solta = () => { if (html.dataset.maPress === undefined) return; delete html.dataset.maPress; vidro.current?.apertar(gota.current, false); };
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
      <nav ref={raiz} className="ma" aria-label="Menu principal" data-testid="menu-inferior" onContextMenu={(e) => e.preventDefault()} onPointerDown={() => { try { navigator.vibrate?.(6); } catch { /* sem vibração neste aparelho */ } }}>
        <GlassEffect ref={vidro} spacing={15} nascer=".ma-gota" />
        <div className="ma-barra" ref={barra} data-glass="" data-glass-toque="">
          {ABAS.map((a) => {
            const props = { className: "ma-i", "data-aba": a.k, "data-on": sel === a.k ? "" : undefined };
            const filhos = <><i className="ma-ic" style={{ "--m": `url(${G}/icones/icone_${a.arte}.webp)` } as React.CSSProperties} aria-hidden /><span>{a.nome}</span></>;
            return a.k === "mais" ? (
              <button key={a.k} type="button" {...props} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)}>{filhos}</button>
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} {...props} draggable={false} onClick={() => setPend({ k: a.k, de: ativo })} aria-current={ativo === a.k ? "page" : undefined}>{filhos}</Link>
            );
          })}
          <span className="ma-bola" data-glass-furo="2.6" aria-hidden><i className="ma-ic" style={{ "--m": `url(${G}/icones/icone_${ABAS.find((a) => a.k === naBola)?.arte ?? "inicio"}.webp)` } as React.CSSProperties} /></span>
        </div>
        {/* A gota central: a marca oficial dentro do vidro que se une à barra */}
        <span ref={gota} className="ma-gota" data-glass="" aria-hidden>
          {/* eslint-disable-next-line @next/next/no-img-element -- botão central recortado da arte */}
          <img className="ma-disco" src={`${G}/botao/botao_central_completo.webp`} alt="" width={310} height={300} draggable={false} />
        </span>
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
