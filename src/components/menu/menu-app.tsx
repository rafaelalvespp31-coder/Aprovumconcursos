"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChartNoAxesColumn, ChevronRight, Crown, Gamepad2, House, LayoutDashboard, PenLine, Play, Settings, SquareCheckBig, X } from "lucide-react";
import "./menu-app.css";

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/redacao", rotulo: "Laboratório de Redação", Icone: PenLine },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/questoes", rotulo: "Questões e Simulados", Icone: SquareCheckBig },
  { href: "/area-do-aluno", rotulo: "Área do Aluno", Icone: LayoutDashboard },
  { href: "/plano", rotulo: "Meu Plano", Icone: Crown },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;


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
  const ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/desempenho") ? "desempenho" : rel.startsWith("/trilhas") || rel.startsWith("/aula") || rel.startsWith("/estudar") ? "aulas" : null;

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
        <div className="ma-barra">
          <Link href={`${basePath}/painel`} className="ma-i" aria-label="Início" aria-current={ativo === "inicio" ? "page" : undefined}><House aria-hidden /><span>Início</span></Link>
          <Link href={`${basePath}/desempenho`} className="ma-i" aria-label="Desempenho" aria-current={ativo === "desempenho" ? "page" : undefined}><ChartNoAxesColumn aria-hidden /><span>Desempenho</span></Link>
          <span className="ma-vao" aria-hidden />
          <Link href={`${basePath}/trilhas`} className="ma-i" aria-label="Aulas" aria-current={ativo === "aulas" ? "page" : undefined}><Play aria-hidden /><span>Aulas</span></Link>
          <button type="button" className="ma-i" aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)}>
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="6.5" cy="6.5" r="3" /><circle cx="17.5" cy="6.5" r="3" /><circle cx="6.5" cy="17.5" r="3" /><circle cx="17.5" cy="17.5" r="3" /></svg>
            <span>Mais</span>
          </button>
        </div>
        {/* A central: o Mentor flutuante fica por cima (transparente) e recebe o toque; sem ele, o A leva à conversa do Mentor */}
        <Link href={`${basePath}/mentor`} className="ma-a" aria-label="Mentor IA">
          {/* eslint-disable-next-line @next/next/no-img-element -- logo A branca no botão central */}
          <img src="/images/aprovum-a-botao.png" alt="" width={440} height={440} decoding="async" />
        </Link>
      </nav>

      {mais && (
        <div className="ma-mais" role="dialog" aria-modal="true" aria-label="Mais opções">
          <button type="button" className="ma-mais-fundo" aria-label="Fechar" tabIndex={-1} onClick={() => setMais(false)} />
          <div className="ma-mais-folha">
            <div className="ma-mais-cab"><b>Mais</b><button ref={fechar} type="button" aria-label="Fechar" onClick={() => setMais(false)}><X aria-hidden /></button></div>
            <ul>
              {MAIS.map((m) => (
                <li key={m.href}><Link href={`${basePath}${m.href}`} onClick={() => setMais(false)}><span className="ma-mais-ico" aria-hidden><m.Icone /></span><span>{m.rotulo}</span><ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
