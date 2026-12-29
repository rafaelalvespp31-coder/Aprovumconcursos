"use client";

import { TemaLinha } from "@/components/tema/tema-toggle";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { usePathname, useRouter } from "next/navigation";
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
 * É uma peça de vidro líquido (GlassEffect): a barra e a gota do A se fundem, e a lente da aba segue o dedo de uma aba à outra.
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
  const barra = useRef<HTMLDivElement>(null), vidro = useRef<ControleVidro>(null), router = useRouter();
  const lenteEm = useRef<string | null>(null), dedo = useRef<{ x: number; id: number; foi: boolean } | null>(null), calou = useRef(false);

  // a lente fica atrás da aba escolhida; as abas crescem conforme ela passa por cima
  const centros = () => [...barra.current!.querySelectorAll<HTMLElement>("[data-aba]")].map((e) => ({ k: e.dataset.aba!, c: e.offsetLeft + e.offsetWidth / 2, e }));
  const levar = (x: number, dur: number, ease = "power3.out") => {
    const el = barra.current; if (!el) return; const cs = centros();
    gsap.to(el, { "--x": x, duration: dur, ease, overwrite: "auto", onUpdate: () => { const v = Number(gsap.getProperty(el, "--x")); for (const { c, e } of cs) e.style.setProperty("--p", Math.max(0, 1 - Math.abs(v - c) / 52).toFixed(3)); } });
  };
  useLayoutEffect(() => {
    const el = barra.current; if (!el) return; const alvo = centros().find((a) => a.k === sel), veio = lenteEm.current; lenteEm.current = sel;
    if (!alvo) { delete el.dataset.lente; levar(-200, 0); return; }
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches; levar(alvo.c, !veio || calmo ? 0 : 0.62, "back.out(1.25)"); el.dataset.lente = "";
    const ro = new ResizeObserver(() => { const c = centros().find((a) => a.k === sel)?.c; if (c && !dedo.current) levar(c, 0); }); ro.observe(el); return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- levar só lê refs
  }, [sel]);
  // segurar e arrastar: a lente sai do vidro, segue o dedo e abre a aba onde ele soltar
  const naBarra = (x: number) => { const r = barra.current!.getBoundingClientRect(), cs = centros(); return Math.max(cs[0]!.c, Math.min(cs[3]!.c, x - r.left)); };
  const aoBaixar = (e: React.PointerEvent) => { calou.current = false; if (e.button) return; dedo.current = { x: e.clientX, id: e.pointerId, foi: false }; };
  const aoMover = (e: React.PointerEvent) => {
    const d = dedo.current; if (!d || d.id !== e.pointerId) return;
    if (!d.foi) { if (Math.abs(e.clientX - d.x) < 9) return; d.foi = true; barra.current!.setPointerCapture(e.pointerId); barra.current!.dataset.solta = ""; barra.current!.dataset.lente = ""; }
    levar(naBarra(e.clientX), 0.14);
  };
  const aoSoltar = (e: React.PointerEvent) => {
    const d = dedo.current; dedo.current = null; if (!d?.foi) return; delete barra.current!.dataset.solta; calou.current = true; setTimeout(() => { calou.current = false; }, 60);
    const x = naBarra(e.clientX), a = centros().reduce((m, c) => (Math.abs(c.c - x) < Math.abs(m.c - x) ? c : m)), aba = ABAS.find((t) => t.k === a.k)!;
    if (e.type === "pointercancel" || aba.k === sel) { const c = centros().find((t) => t.k === sel); if (c) levar(c.c, 0.5, "back.out(1.25)"); else { delete barra.current!.dataset.lente; } return; }
    levar(a.c, 0.4, "back.out(1.25)"); if (aba.k === "mais") setMais(true); else { setPend({ k: aba.k, de: ativo }); router.push(`${basePath}${aba.href}`); }
  };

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
        <div className="ma-barra" ref={barra} data-glass="" data-glass-toque="" onPointerDown={aoBaixar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={aoSoltar} onClickCapture={(e) => { if (calou.current) { calou.current = false; e.preventDefault(); e.stopPropagation(); } }}>
          <i className="ma-lente" aria-hidden />
          {ABAS.map((a) => {
            const props = { className: "ma-i", "data-aba": a.k, "data-on": sel === a.k ? "" : undefined };
            const filhos = <><i className="ma-ic" style={{ "--m": `url(${G}/icones/icone_${a.arte}.webp)` } as React.CSSProperties} aria-hidden /><span>{a.nome}</span></>;
            return a.k === "mais" ? (
              <button key={a.k} type="button" {...props} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)}>{filhos}</button>
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} {...props} draggable={false} onClick={() => setPend({ k: a.k, de: ativo })} aria-current={ativo === a.k ? "page" : undefined}>{filhos}</Link>
            );
          })}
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
