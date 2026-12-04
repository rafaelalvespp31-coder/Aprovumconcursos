"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type PointerEvent as PE } from "react";
import { usePathname } from "next/navigation";
import { ChartNoAxesCombined, ChevronRight, Landmark, Crown, Gamepad2, LayoutDashboard, Settings, SquareCheckBig, X } from "lucide-react";
import "@/components/ui/borda-viva.css";
import { useBordaViva } from "@/components/ui/borda-viva";
import "./menu-app.css";

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/concursos", rotulo: "Concursos e editais", Icone: Landmark },
  { href: "/desempenho", rotulo: "Desempenho", Icone: ChartNoAxesCombined },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/questoes", rotulo: "Questões e Simulados", Icone: SquareCheckBig },
  { href: "/area-do-aluno", rotulo: "Área do Aluno", Icone: LayoutDashboard },
  { href: "/plano", rotulo: "Meu Plano", Icone: Crown },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;


/** Ícones próprios do menu (traço + preenchimento suave); cada um tem uma partícula que anima quando a aba está ativa. */
const Ico = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{children}</svg>
);
const IcoInicio = () => (
  <Ico>
    <path className="d" d="M5.6 10.2 12 4.6l6.4 5.6v8.3a1.4 1.4 0 0 1-1.4 1.4H7a1.4 1.4 0 0 1-1.4-1.4z" fill="currentColor" stroke="none" />
    <path d="M3.4 11 12 3.6 20.6 11" />
    <path d="M5.6 9.4v9.1A1.4 1.4 0 0 0 7 19.9h10a1.4 1.4 0 0 0 1.4-1.4V9.4" />
    <path className="pt" d="M10.2 19.9v-4.1a1.8 1.8 0 0 1 3.6 0v4.1" />
  </Ico>
);
const IcoRedacao = () => (
  <Ico>
    <path className="d" d="M5 4.4h9.2l3.8 3.8v10.2a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 18.4z" fill="currentColor" stroke="none" />
    <path d="M14.2 4.4v3.2a.9.9 0 0 0 .9.9H18" />
    <path d="M5 8V6a1.6 1.6 0 0 1 1.6-1.6h7.6l3.8 3.8v10.2a1.6 1.6 0 0 1-1.6 1.6H6.6A1.6 1.6 0 0 1 5 18.4V13" />
    <path d="M8.2 11.2h4M8.2 14.2h2.4" />
    <path className="pt" d="m13.2 18.6.5-2 4.6-4.6a1.1 1.1 0 0 1 1.5 0l.2.2a1.1 1.1 0 0 1 0 1.5l-4.6 4.6z" fill="currentColor" />
  </Ico>
);
const IcoAulas = () => (
  <Ico>
    <rect className="d" x="3" y="4.5" width="18" height="12.5" rx="3.2" fill="currentColor" stroke="none" />
    <rect x="3" y="4.5" width="18" height="12.5" rx="3.2" />
    <path className="pt" d="M10.3 8.6v4.5l3.9-2.25z" fill="currentColor" />
    <path d="M8.2 20.5h7.6M12 17v3.5" />
  </Ico>
);
const IcoMais = () => (
  <Ico>
    <rect className="d" x="4" y="4" width="6.6" height="6.6" rx="2" fill="currentColor" stroke="none" />
    <rect x="4" y="4" width="6.6" height="6.6" rx="2" />
    <rect x="13.4" y="4" width="6.6" height="6.6" rx="2" />
    <rect x="4" y="13.4" width="6.6" height="6.6" rx="2" />
    <path className="pt" d="M16.7 13.4V20M13.4 16.7H20" />
  </Ico>
);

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
  const barra = useRef<HTMLDivElement>(null);
  useBordaViva();
  const [burst, setBurst] = useState(0);
  const [rip, setRip] = useState<{ k: string; x: number; y: number; n: number } | null>(null);
  const ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/redacao") ? "redacao" : rel.startsWith("/trilhas") || rel.startsWith("/aula") || rel.startsWith("/estudar") ? "aulas" : null;

  // Ícones em 3D: cada um gira para "olhar" o dedo/mouse sobre a barra (variáveis CSS; sem re-render)
  const olhar = (e: PE<HTMLElement>) => {
    e.currentTarget.querySelectorAll<HTMLElement>(".ma-i").forEach((el) => {
      const r = el.getBoundingClientRect();
      const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / (r.width * 1.5)));
      const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / (r.height * 1.5)));
      el.style.setProperty("--ry", `${(dx * 34).toFixed(1)}deg`);
      el.style.setProperty("--rx", `${(-dy * 28).toFixed(1)}deg`);
    });
  };
  // Orbe central: anéis e logo seguem o dedo/mouse em paralaxe (variáveis CSS; sem re-render)
  const orbe = (e: PE<HTMLElement>) => {
    const o = e.currentTarget.querySelector<HTMLElement>(".ma-orb");
    if (!o) return;
    const r = o.getBoundingClientRect();
    const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 120));
    const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 90));
    e.currentTarget.style.setProperty("--ox", dx.toFixed(2));
    e.currentTarget.style.setProperty("--oy", dy.toFixed(2));
  };
  const desorbe = (e: PE<HTMLElement>) => { e.currentTarget.style.setProperty("--ox", "0"); e.currentTarget.style.setProperty("--oy", "0"); };
  const desolhar = (e: PE<HTMLElement>) => {
    e.currentTarget.querySelectorAll<HTMLElement>(".ma-i").forEach((el) => { el.style.removeProperty("--ry"); el.style.removeProperty("--rx"); });
  };
  const ondas = (e: PE<HTMLElement>, k: string) => {
    const r = e.currentTarget.getBoundingClientRect();
    setRip({ k, x: e.clientX - r.left, y: e.clientY - r.top, n: Date.now() });
  };
  // Lente deslizante: acompanha a aba ativa (mola) e é medida em px, então vale para qualquer largura de tela
  useLayoutEffect(() => {
    const b = barra.current;
    if (!b) return;
    const medir = () => {
      const el = b.querySelector<HTMLElement>('.ma-i[aria-current="page"]');
      if (!el) { b.style.setProperty("--lo", "0"); return; }
      const rb = b.getBoundingClientRect(), re = el.getBoundingClientRect();
      b.style.setProperty("--lx", `${re.left - rb.left + re.width / 2}px`);
      b.style.setProperty("--lo", "1");
    };
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(b);
    return () => ro.disconnect();
  }, [ativo]);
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
      setBurst((n) => n + 1);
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
      <nav ref={raiz} className="ma" aria-label="Menu principal" data-testid="menu-inferior" onPointerDown={() => { try { navigator.vibrate?.(6); } catch { /* sem vibração neste aparelho */ } }} onPointerMove={orbe} onPointerLeave={desorbe}>
        <div className="ma-barra" ref={barra} onPointerMove={olhar} onPointerDown={olhar} onPointerUp={desolhar} onPointerLeave={desolhar} onPointerCancel={desolhar}>
          <span className="ma-borda bv" aria-hidden />
          <span className="ma-marca-clip" aria-hidden><svg className="ma-marca" viewBox="0 0 300 40" preserveAspectRatio="none" role="presentation"><text x="0" y="33" fontSize="38" textLength="300" lengthAdjust="spacingAndGlyphs">APROVUM</text></svg></span>
          <span className="ma-lente" aria-hidden />
          <Link href={`${basePath}/painel`} className="ma-i" data-i="inicio" aria-label="Início" aria-current={ativo === "inicio" ? "page" : undefined} onPointerDown={(e) => ondas(e, "inicio")}><IcoInicio /><span>Início</span>{rip?.k === "inicio" && <Onda r={rip} fim={() => setRip(null)} />}</Link>
          <Link href={`${basePath}/redacao`} className="ma-i" data-i="redacao" aria-label="Redação IA" aria-current={ativo === "redacao" ? "page" : undefined} onPointerDown={(e) => ondas(e, "redacao")}><IcoRedacao /><span>Redação IA</span>{rip?.k === "redacao" && <Onda r={rip} fim={() => setRip(null)} />}</Link>
          <span className="ma-vao" aria-hidden />
          <Link href={`${basePath}/trilhas`} className="ma-i" data-i="aulas" aria-label="Aulas" aria-current={ativo === "aulas" ? "page" : undefined} onPointerDown={(e) => ondas(e, "aulas")}><IcoAulas /><span>Aulas</span>{rip?.k === "aulas" && <Onda r={rip} fim={() => setRip(null)} />}</Link>
          <button type="button" className="ma-i" data-i="mais" aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onPointerDown={(e) => ondas(e, "mais")} onClick={() => setMais(true)}><IcoMais /><span>Mais</span>{rip?.k === "mais" && <Onda r={rip} fim={() => setRip(null)} />}</button>
        </div>
        {/* Orbe neon: halo, anéis orbitais e pulso atrás do A (só visual; o toque vai para o A / Mentor) */}
        <div className="ma-orb" aria-hidden>
          <span className="ma-halo" />
          <span className="ma-pedestal" />
          <span className="ma-giro"><i className="ma-anel a1" /><i className="ma-anel a2" /><i className="ma-faisca" /></span>
          <span className="ma-arco" />
          {burst > 0 && <span key={burst} className="ma-burst" />}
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
                <li key={m.href}><Link href={`${basePath}${m.href}`} className="bv" onClick={() => setMais(false)}><span className="ma-mais-ico" aria-hidden><m.Icone /></span><span>{m.rotulo}</span><ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}

/** Onda vermelha que se abre a partir do ponto tocado na aba. */
function Onda({ r, fim }: { r: { x: number; y: number; n: number }; fim: () => void }) {
  return <span key={r.n} className="ma-clip" aria-hidden><span className="ma-onda" style={{ left: r.x, top: r.y }} onAnimationEnd={fim} /></span>;
}
