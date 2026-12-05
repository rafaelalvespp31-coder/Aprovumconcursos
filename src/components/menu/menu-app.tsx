"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, ChevronRight, Landmark, Crown, Gamepad2, Settings, SquareCheckBig, X } from "lucide-react";
import "@/components/ui/borda-viva.css";
import { useBordaViva } from "@/components/ui/borda-viva";
import "./menu-app.css";

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/concursos", rotulo: "Concursos e editais", Icone: Landmark },
  { href: "/desempenho", rotulo: "Desempenho", Icone: ChartNoAxesCombined },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/questoes", rotulo: "Questões e Simulados", Icone: SquareCheckBig },
  { href: "/plano", rotulo: "Meu Plano", Icone: Crown },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;


/** Posições na arte original (2048 x 330 px): ícone e rótulo de cada aba, recortados da própria arte. */
const ABAS = [
  { k: "inicio", href: "/painel", nome: "Início", cx: 246, i: [173, 96, 146, 90], t: [205, 209, 82, 38] },
  { k: "redacao", href: "/redacao", nome: "Redação IA", cx: 622, i: [555, 93, 135, 97], t: [536, 213, 177, 37] },
  { k: "aulas", href: "/trilhas", nome: "Aulas", cx: 1460, i: [1409, 95, 103, 92], t: [1410, 213, 88, 30] },
  { k: "mais", href: "", nome: "Mais", cx: 1824, i: [1771, 90, 107, 94], t: [1789, 214, 74, 29] },
] as const;
const pos = ([x, y, w, h]: readonly [number, number, number, number]) => ({ left: `${(x / 2048) * 100}%`, top: `${(y / 330) * 100}%`, width: `${(w / 2048) * 100}%`, height: `${(h / 330) * 100}%` });

/**
 * Menu inferior ÚNICO do app (celular): Início, Desempenho, A (Mentor), Aulas e Mais. O Mentor flutuante se encaixa em cima do A
 * (selo de novidades, avisos e painel do Mentor); no computador o menu é o da barra lateral / cabeçalho.
 */
export function MenuApp({ basePath = "" }: { basePath?: string }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const raiz = useRef<HTMLElement>(null);
  useBordaViva();
  const barra = useRef<HTMLDivElement>(null);
  // Lanterna: passeia sozinha pelo fundo pontilhado, vai até o dedo / aba tocada e depois volta a passear (variável --bx, em %)
  useEffect(() => {
    const b = barra.current;
    if (!b) return;
    const parado = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let x = 30, alvo = 30, seguraAte = 0, raf = 0, ultimo = 0;
    const pct = (cx: number) => { const r = b.getBoundingClientRect(); return Math.max(0, Math.min(100, ((cx - r.left) / r.width) * 100)); };
    const pegar = (e: PointerEvent) => { alvo = pct(e.clientX); seguraAte = performance.now() + 2200; b.dataset.luz = "foco"; };
    const solta = () => { seguraAte = performance.now() + 900; };
    b.addEventListener("pointerdown", pegar);
    b.addEventListener("pointermove", (e) => { if (e.buttons || e.pointerType === "mouse") pegar(e); });
    b.addEventListener("pointerup", solta);
    b.addEventListener("pointercancel", solta);
    b.addEventListener("pointerleave", solta);
    const quadro = (now: number) => {
      raf = requestAnimationFrame(quadro);
      if (document.hidden || now - ultimo < 28) return; // ~35 fps basta para uma luz suave
      ultimo = now;
      if (now > seguraAte) {
        // varredura contínua da esquerda para a direita: acelera, atravessa e recomeça (como uma imagem sendo revelada)
        const f = (now % 3400) / 2700;
        const e = f >= 1 ? 1 : f * f * (3 - 2 * f);
        b.dataset.luz = "passeio"; alvo = -14 + 128 * e; x = alvo;
      } else x += (alvo - x) * 0.16;
      b.style.setProperty("--bx", `${x.toFixed(2)}%`);
      b.style.setProperty("--bi", (0.82 + 0.18 * Math.sin(now * 0.0021) * Math.sin(now * 0.0047)).toFixed(3));
    };
    if (parado) { b.style.setProperty("--bx", "24%"); return; }
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); b.removeEventListener("pointerdown", pegar); };
  }, []);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/trilhas") || rel.startsWith("/aula") || rel.startsWith("/estudar") ? "aulas" : null;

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
        <div className="ma-barra" ref={barra}>
          <span className="ma-luz" aria-hidden><i className="ma-luz-g" /><i className="ma-luz-w" /><i className="ma-luz-b" /></span>
          <span className="ma-brilho" aria-hidden />
          {ABAS.map((a) => (
            <span key={a.k} className={"ma-ab" + (ativo === a.k || (a.k === "mais" && mais) ? " on" : "")} aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element -- ícone e rótulo recortados da arte do menu */}
              <img className="ma-ic" src={`/menu/${a.k}_i.png`} alt="" style={pos(a.i)} draggable={false} />
              {/* eslint-disable-next-line @next/next/no-img-element -- rótulo recortado da arte */}
              <img className="ma-tx" src={`/menu/${a.k}_t.png`} alt="" style={pos(a.t)} draggable={false} />
              <i className="ma-sub" style={{ left: `${((a.cx - 62) / 2048) * 100}%`, width: `${(124 / 2048) * 100}%`, top: `${(218 / 330) * 100}%` }} />
            </span>
          ))}
          {ABAS.map((a) => {
            const alvo = { left: `${((a.cx - 150) / 2048) * 100}%`, width: `${(300 / 2048) * 100}%` };
            return a.k === "mais" ? (
              <button key={a.k} type="button" className="ma-i" style={alvo} aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)} />
            ) : (
              <Link key={a.k} href={`${basePath}${a.href}`} className="ma-i" style={alvo} aria-label={a.nome} aria-current={ativo === a.k ? "page" : undefined} />
            );
          })}
        </div>
        {/* A central: o Mentor flutuante fica por cima (transparente) e recebe o toque; sem ele, o A leva à conversa do Mentor */}
        <Link href={`${basePath}/mentor`} className="ma-a" aria-label="Mentor IA"><span className="ma-a-anel" aria-hidden /></Link>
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
          </div>
        </div>
      )}
    </>
  );
}
