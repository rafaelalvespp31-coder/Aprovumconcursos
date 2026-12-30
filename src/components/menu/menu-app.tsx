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
import { ligarVidro4d } from "./vidro-4d";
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
 * É uma chave de vidro (glass toggle): a barra é o trilho e a aba escolhida é uma cápsula transparente que desliza até ela, estica com a
 * velocidade e funciona como lente: o ícone que passa por baixo aumenta e fica vermelho. Dá para tocar na aba ou arrastar a cápsula até ela.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const raiz = useRef<HTMLElement>(null), gota = useRef<HTMLElement>(null);
  useBordaViva();
  const [pend, setPend] = useState<{ k: string; de: string | null } | null>(null);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") || rel === "/trilhas" ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/questoes") ? "questoes" : null;
  const sel = mais ? "mais" : pend && pend.de === ativo ? pend.k : ativo;
  const barra = useRef<HTMLDivElement>(null), vidro = useRef<ControleVidro>(null), antes = useRef<string | null>(null), router = useRouter(), arraste = useRef({ vai: false, andou: false, x0: 0, c0: 0 });

  // a cápsula: --cx é o centro e --cw a largura (px); --es estica com a velocidade, --ap é o dedo apertando
  const lugar = (k: string) => { const a = barra.current!.querySelector<HTMLElement>(`:scope > [data-aba="${k}"]`)!; return { x: a.offsetLeft + a.offsetWidth / 2, w: Math.max(a.offsetWidth, a.querySelector("span")!.offsetWidth * 1.05 + 18) }; };
  const corrida = useRef<gsap.core.Tween | null>(null);
  const deslizar = useRef((x: number, w: number, dur: number) => {
    const el = barra.current!, o = { x: Number(gsap.getProperty(el, "--cx")) }; let ux = o.x, ut = performance.now(); corrida.current?.kill(); gsap.killTweensOf(el, "--cx,--cw");
    corrida.current = gsap.to(o, { x, duration: dur, ease: "elastic.out(1,.78)", onUpdate: () => { const t = performance.now(), v = Math.abs(o.x - ux) / Math.max(8, t - ut); ux = o.x; ut = t; el.style.setProperty("--cx", o.x.toFixed(2)); gsap.to(el, { "--es": Math.min(1, v / 1.6), duration: 0.12, overwrite: "auto" }); }, onComplete: () => { gsap.to(el, { "--es": 0, duration: 0.2 }); } }); gsap.to(el, { "--cw": w, duration: 0.3, ease: "power2.out" });
  });
  useLayoutEffect(() => {
    const el = barra.current; if (!el) return; const de = antes.current, para = sel; antes.current = para; const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, por = () => { el.querySelectorAll<HTMLElement>(":scope > .ma-i").forEach((a) => a.style.setProperty("--ox", String(a.offsetLeft))); if (!para) return; const l = lugar(para); gsap.set(el, { "--cx": l.x, "--cw": l.w }); };
    const ro = new ResizeObserver(() => { if (!arraste.current.vai && !corrida.current?.isActive()) por(); }); ro.observe(el);
    if (!para) gsap.to(el, { "--co": 0, duration: calmo ? 0 : 0.25, overwrite: "auto" });
    else if (calmo) { por(); gsap.set(el, { "--co": 1, "--es": 0 }); }
    else if (!de) { por(); gsap.fromTo(el, { "--co": 0, "--ap": 1 }, { "--co": 1, "--ap": 0, duration: 0.55, ease: "power3.out", overwrite: "auto" }); }
    else { const l = lugar(para); gsap.to(el, { "--co": 1, duration: 0.15 }); deslizar.current(l.x, l.w, 0.85); }
    return () => ro.disconnect();
  }, [sel]);
  useEffect(() => () => { corrida.current?.kill(); }, []);
  // arrastar a cápsula: ela segue o dedo e, ao soltar, encaixa na aba mais próxima e abre a página
  const puxar = {
    onPointerDown: (e: React.PointerEvent) => { if (e.button) return; const x = e.clientX - barra.current!.getBoundingClientRect().left; arraste.current = { vai: true, andou: false, x0: e.clientX, c0: Number(gsap.getProperty(barra.current, "--co")) > 0.5 ? Number(gsap.getProperty(barra.current, "--cx")) : x }; gsap.to(barra.current, { "--ap": 1, duration: 0.16 }); },
    onPointerMove: (e: React.PointerEvent) => { const a = arraste.current, el = barra.current!; if (!a.vai) return; const dx = e.clientX - a.x0; if (!a.andou) { if (Math.abs(dx) < 8) return; a.andou = true; a.x0 = e.clientX; corrida.current?.kill(); try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } gsap.to(el, { "--co": 1, duration: 0.12 }); return; } const p = lugar("inicio").x, u = lugar("mais").x; gsap.to(el, { "--cx": Math.min(u + 6, Math.max(p - 6, a.c0 + dx)), "--es": Math.min(1, Math.abs(e.movementX) / 14), duration: 0.09, overwrite: "auto" }); },
    onPointerUp: () => { const a = arraste.current; if (!a.vai) return; a.vai = false; gsap.to(barra.current, { "--ap": 0, "--es": 0, duration: 0.3 }); if (!a.andou) return; const x = Number(gsap.getProperty(barra.current, "--cx")), t = [...ABAS].sort((p, q) => Math.abs(lugar(p.k).x - x) - Math.abs(lugar(q.k).x - x))[0]!, l = lugar(t.k); deslizar.current(l.x, l.w, 0.7); setTimeout(() => { a.andou = false; }, 80); try { navigator.vibrate?.(8); } catch { /* sem vibração neste aparelho */ } if (t.k === "mais") setMais(true); else if (t.k !== ativo || rel !== t.href) { setPend({ k: t.k, de: ativo }); router.push(`${basePath}${t.href}`); } },
    onPointerLeave: () => { const a = arraste.current; if (!a.vai || a.andou) return; a.vai = false; gsap.to(barra.current, { "--ap": 0, duration: 0.3 }); },
    onPointerCancel: () => { const a = arraste.current; if (!a.vai) return; a.vai = a.andou = false; gsap.to(barra.current, { "--ap": 0, "--es": 0, duration: 0.3 }); if (sel) { const l = lugar(sel); deslizar.current(l.x, l.w, 0.7); } },
    onClickCapture: (e: React.MouseEvent) => { if (arraste.current.andou) { e.preventDefault(); e.stopPropagation(); } },
  };
  const cara = (a: (typeof ABAS)[number]) => <><i className="ma-ic" style={{ "--m": `url(${G}/icones/icone_${a.arte}.webp)` } as React.CSSProperties} aria-hidden /><span>{a.nome}</span></>;

  // o vidro calculado (WebGL) assume quando fica pronto; sem ele, continua o vidro em CSS
  useEffect(() => { if (!raiz.current || !barra.current) return; const v = ligarVidro4d(raiz.current, barra.current, () => vidro.current?.pecas() ?? { pecas: [], folga: 0 }); return () => v?.fim(); }, []);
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
        <div className="ma-barra" ref={barra} data-glass="" {...puxar}>
          <span className="ma-chave" aria-hidden><i className="ma-chave-v" /><span className="ma-lente"><span>{ABAS.map((a) => <span key={a.k} className="ma-i" data-aba={a.k}>{cara(a)}</span>)}</span></span><i className="ma-chave-r" /></span>
          {ABAS.map((a) => {
            const props = { className: "ma-i", "data-aba": a.k, "data-on": sel === a.k ? "" : undefined };
            const filhos = cara(a);
            return a.k === "mais" ? (
              <button key={a.k} type="button" {...props} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)}>{filhos}</button>
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} {...props} draggable={false} onClick={() => setPend({ k: a.k, de: ativo })} aria-current={ativo === a.k && rel !== "/trilhas" ? "page" : undefined}>{filhos}</Link>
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
