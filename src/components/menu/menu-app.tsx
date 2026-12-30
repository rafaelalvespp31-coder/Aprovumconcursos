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
import { elevacao, ligarVidro4d } from "./vidro-4d";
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
 * A barra é vidro líquido e a aba escolhida é um globo de cristal que emerge dele com o ícone dentro. Ao trocar, o globo mergulha, corre por
 * baixo da superfície e emerge na outra aba, levantando uma onda. Dá para tocar na aba ou arrastar o globo até ela.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const raiz = useRef<HTMLElement>(null), gota = useRef<HTMLElement>(null);
  useBordaViva(); // o menu está em toda tela: é ele que liga a borda viva do app
  const [pend, setPend] = useState<{ k: string; de: string | null } | null>(null);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") || rel === "/trilhas" ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/questoes") ? "questoes" : null;
  const sel = mais ? "mais" : pend && pend.de === ativo ? pend.k : ativo;
  const barra = useRef<HTMLDivElement>(null), vidro = useRef<ControleVidro>(null), antes = useRef<string | null>(null), router = useRouter(), arraste = useRef({ vai: false, andou: false, x0: 0, c0: 0 });

  // o globo: --cx é o centro (px), --cy o quanto está mergulhado, --es o quanto estica com a velocidade, --ap o dedo apertando, --on a onda que ele levanta
  const lugar = (k: string) => { const a = barra.current!.querySelector<HTMLElement>(`:scope > [data-aba="${k}"]`)!; return a.offsetLeft + a.offsetWidth / 2; }, ler = (k: string) => Number(gsap.getProperty(barra.current, k)) || 0;
  const corrida = useRef<gsap.core.Timeline | null>(null), ux = useRef({ x: 0, t: 0 });
  const pintar = () => { const el = barra.current; if (!el) return; const x = ler("--cx"), cy = ler("--cy"), on = ler("--co"); el.querySelectorAll<HTMLElement>(":scope > .ma-i").forEach((a) => a.style.setProperty("--q", elevacao(x, a.offsetLeft + a.offsetWidth / 2, cy, on).toFixed(3))); vidro.current?.acompanhar(60); };
  const esticar = () => { const x = ler("--cx"), t = performance.now(), v = Math.abs(x - ux.current.x) / Math.max(8, t - ux.current.t); ux.current = { x, t }; gsap.set(barra.current, { "--es": ler("--es") * 0.7 + Math.min(1, v / 1.5) * 0.3 }); pintar(); };
  const nadar = useRef((x: number, solto = false) => {
    const el = barra.current!; corrida.current?.kill(); ux.current = { x: ler("--cx"), t: performance.now() }; const longe = Math.min(1, Math.abs(x - ux.current.x) / 240), anda = solto ? 0.3 : 0.3 + longe * 0.14, sobe = solto ? 0.12 : anda * 0.78;
    corrida.current = gsap.timeline({ onUpdate: esticar, onComplete: () => { gsap.set(el, { "--es": 0 }); pintar(); } });
    if (!solto) corrida.current.to(el, { "--cy": 1, duration: 0.15, ease: "power2.in" }, 0);
    corrida.current.to(el, { "--cx": x, duration: anda, ease: solto ? "power3.out" : "power2.inOut" }, solto ? 0 : 0.06).to(el, { "--cy": 0, duration: 0.62, ease: "back.out(2.4)" }, sobe).fromTo(el, { "--on": 0 }, { "--on": 1, duration: 0.8, ease: "power2.out" }, sobe + 0.14);
  });
  useLayoutEffect(() => {
    const el = barra.current; if (!el) return; const de = antes.current, para = sel; antes.current = para; const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches, por = () => { if (para) gsap.set(el, { "--cx": lugar(para) }); pintar(); };
    const ro = new ResizeObserver(() => { if (!arraste.current.vai && !corrida.current?.isActive()) por(); }); ro.observe(el);
    if (calmo) { gsap.set(el, { "--co": para ? 1 : 0, "--cy": 0, "--es": 0, "--on": 1 }); por(); }
    else if (!para) { corrida.current?.kill(); corrida.current = gsap.timeline({ onUpdate: pintar }).to(el, { "--cy": 1, duration: 0.2, ease: "power2.in" }).to(el, { "--co": 0, duration: 0.12 }); }
    else if (!de) { corrida.current?.kill(); gsap.set(el, { "--cx": lugar(para), "--cy": 1, "--co": 1, "--on": 1 }); pintar(); corrida.current = gsap.timeline({ delay: 0.12, onUpdate: pintar }).to(el, { "--cy": 0, duration: 0.7, ease: "back.out(2.2)" }).fromTo(el, { "--on": 0 }, { "--on": 1, duration: 0.8, ease: "power2.out" }, 0.14); }
    else { gsap.set(el, { "--co": 1 }); nadar.current(lugar(para)); }
    return () => ro.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- as funções só leem refs
  }, [sel]);
  useEffect(() => () => { corrida.current?.kill(); }, []);
  // arrastar o globo: ele meio mergulha, segue o dedo e, ao soltar, emerge na aba mais próxima e abre a página
  const puxar = {
    onPointerDown: (e: React.PointerEvent) => { if (e.button) return; const x = e.clientX - barra.current!.getBoundingClientRect().left; arraste.current = { vai: true, andou: false, x0: e.clientX, c0: ler("--co") > 0.5 ? ler("--cx") : x }; gsap.to(barra.current, { "--ap": 1, duration: 0.16, onUpdate: pintar }); },
    onPointerMove: (e: React.PointerEvent) => { const a = arraste.current, el = barra.current!; if (!a.vai) return; const dx = e.clientX - a.x0; if (!a.andou) { if (Math.abs(dx) < 8) return; a.andou = true; a.x0 = e.clientX; corrida.current?.kill(); if (ler("--co") < 0.5) gsap.set(el, { "--cx": a.c0, "--cy": 1 }); try { el.setPointerCapture(e.pointerId); } catch { /* o gesto já acabou */ } gsap.to(el, { "--co": 1, "--cy": 0.3, duration: 0.2, ease: "power2.out", onUpdate: pintar }); return; } const p = lugar("inicio"), u = lugar("mais"); gsap.to(el, { "--cx": Math.min(u + 6, Math.max(p - 6, a.c0 + dx)), "--es": Math.min(1, Math.abs(e.movementX) / 16), duration: 0.09, overwrite: "auto", onUpdate: pintar }); },
    onPointerUp: () => { const a = arraste.current; if (!a.vai) return; a.vai = false; gsap.to(barra.current, { "--ap": 0, duration: 0.3, onUpdate: pintar }); if (!a.andou) return; const x = ler("--cx"), t = [...ABAS].sort((p, q) => Math.abs(lugar(p.k) - x) - Math.abs(lugar(q.k) - x))[0]!; nadar.current(lugar(t.k), true); setTimeout(() => { a.andou = false; }, 80); try { navigator.vibrate?.(8); } catch { /* sem vibração neste aparelho */ } if (t.k === "mais") setMais(true); else { setMais(false); if (t.k !== ativo || rel !== t.href) { setPend({ k: t.k, de: ativo }); router.push(`${basePath}${t.href}`); } } },
    onPointerLeave: () => { const a = arraste.current; if (!a.vai || a.andou) return; a.vai = false; gsap.to(barra.current, { "--ap": 0, duration: 0.3, onUpdate: pintar }); },
    onPointerCancel: () => { const a = arraste.current; if (!a.vai) return; a.vai = a.andou = false; gsap.to(barra.current, { "--ap": 0, "--es": 0, duration: 0.3, onUpdate: pintar }); if (sel) nadar.current(lugar(sel), true); },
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
      <nav ref={raiz} className="ma" data-mais={mais ? "" : undefined} aria-label="Menu principal" data-testid="menu-inferior" onContextMenu={(e) => e.preventDefault()} onPointerDown={() => { try { navigator.vibrate?.(6); } catch { /* sem vibração neste aparelho */ } }}>
        <GlassEffect ref={vidro} spacing={15} nascer=".ma-gota" />
        <div className="ma-barra" ref={barra} data-glass="" {...puxar}>
          <span className="ma-globo" data-glass="" aria-hidden />
          {ABAS.map((a) => {
            const props = { className: "ma-i", "data-aba": a.k, "data-on": sel === a.k ? "" : undefined };
            const filhos = cara(a);
            return a.k === "mais" ? (
              <button key={a.k} type="button" {...props} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais((v) => !v)}>{filhos}</button>
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} {...props} draggable={false} onClick={() => { setMais(false); setPend({ k: a.k, de: ativo }); }} aria-current={ativo === a.k && rel !== "/trilhas" ? "page" : undefined}>{filhos}</Link>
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
              {MAIS.map((m, i) => (
                <li key={m.href} style={{ "--i": i } as React.CSSProperties}><Link href={`${basePath}${m.href}`} onClick={() => setMais(false)}><span className="ma-mais-ico" aria-hidden><m.Icone /></span><span>{m.rotulo}</span><ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
            <TemaLinha />
          </div>
        </div>
      )}
    </>
  );
}
