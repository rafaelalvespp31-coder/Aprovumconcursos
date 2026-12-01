"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { usePathname } from "next/navigation";
import { ChevronDown, ChevronUp, CircleUserRound, Crown, House, Settings } from "lucide-react";
import "./menu-inferior.css";
import { RAIOS } from "./neon-raios";

/** Contorno do menu (viewBox 941×258): chanfros nas pontas e ponte central elevada sobre o núcleo. */
const FORMA = "M0 78 L34 44 L322 44 L366 6 L394 0 L547 0 L575 6 L619 44 L907 44 L941 78 L941 258 L0 258 Z";
const LINHA = "M1 258 L1 78 L34.5 45 L322.5 45 L366.5 7 L394.5 1 L546.5 1 L574.5 7 L618.5 45 L906.5 45 L940 78 L940 258";

const CHAVE_RECOLHIDO = "aprovum:menu-recolhido";
type Ativo = "inicio" | "area" | "plano" | "config" | "nenhum";
export type PlanoMenu = "gratuito" | "pago" | "vitalicio";
const NOME_PLANO: Record<PlanoMenu, string> = { gratuito: "plano gratuito", pago: "plano pago", vitalicio: "plano vitalício (ouro)" };

/** Menu inferior de todas as páginas. O botão ativo vem da rota; o central (A) abre o Mentor (a bolha do Mentor fica por cima dele). */
export function MenuInferior({ basePath = "", plano = "gratuito" }: { basePath?: string; plano?: PlanoMenu }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const ativo: Ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/area-do-aluno") || rel.startsWith("/desempenho") ? "area" : rel.startsWith("/plano") ? "plano" : rel.startsWith("/perfil") ? "config" : "nenhum";
  const arte = `/home/n-menu-${ativo === "inicio" || ativo === "config" ? ativo : "nenhum"}.webp`;
  const ref = useRef<HTMLElement>(null);
  const [recolhido, setRecolhido] = useState(false);
  // a escolha do aluno (menu recolhido) fica guardada neste aparelho; se o armazenamento falhar, vale só nesta sessão
  // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o armazenamento do aparelho depois da hidratação (não existe no servidor)
  useEffect(() => { try { setRecolhido(localStorage.getItem(CHAVE_RECOLHIDO) === "1"); } catch { /* sem armazenamento */ } }, []);
  // arrastar a alça: o menu acompanha o dedo e, ao soltar, recolhe ou abre; um toque simples (sem arrastar) alterna
  const arr = useRef<{ y0: number; moved: boolean; h: number } | null>(null);
  const [deslocamento, setDeslocamento] = useState<number | null>(null);
  const definir = (v: boolean) => { setRecolhido(v); try { localStorage.setItem(CHAVE_RECOLHIDO, v ? "1" : "0"); } catch { /* ignora */ } };
  const aoPressionar = (e: PE<HTMLButtonElement>) => { e.currentTarget.setPointerCapture(e.pointerId); arr.current = { y0: e.clientY, moved: false, h: ref.current?.offsetHeight ?? 120 }; };
  const aoMover = (e: PE<HTMLButtonElement>) => {
    const a = arr.current; if (!a) return;
    const dy = e.clientY - a.y0;
    if (!a.moved && Math.abs(dy) < 6) return;
    a.moved = true;
    setDeslocamento(Math.min(a.h, Math.max(0, (recolhido ? a.h : 0) + dy)));
  };
  const aoSoltar = (e: PE<HTMLButtonElement>) => {
    const a = arr.current; arr.current = null;
    if (!a) return;
    if (!a.moved) { setDeslocamento(null); definir(!recolhido); return; }
    const d = Math.min(a.h, Math.max(0, (recolhido ? a.h : 0) + (e.clientY - a.y0)));
    setDeslocamento(null);
    definir(d > a.h * 0.4);
  };
  const alternar = () => setRecolhido((v) => { const n = !v; try { localStorage.setItem(CHAVE_RECOLHIDO, n ? "1" : "0"); } catch { /* ignora */ } return n; });
  // enquanto arrasta, o Mentor acompanha o menu (mesmo deslocamento) e some aos poucos
  useEffect(() => {
    const raiz = document.documentElement;
    if (deslocamento === null) { raiz.style.removeProperty("--mi-desl"); raiz.style.removeProperty("--mi-op"); delete raiz.dataset.miArrastando; return; }
    const h = ref.current?.offsetHeight ?? 120;
    raiz.dataset.miArrastando = "";
    raiz.style.setProperty("--mi-desl", `${deslocamento}px`);
    raiz.style.setProperty("--mi-op", String(Math.max(0, 1 - deslocamento / (h * 0.8))));
  }, [deslocamento]);
  // O Mentor só se encaixa no centro do menu enquanto o menu está mesmo na tela (montado e visível); fora disso ele volta a ser a bolha solta.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const raiz = document.documentElement;
    const marcar = () => { if (el.getClientRects().length > 0) { raiz.dataset.menuInferior = recolhido ? "recolhido" : ""; raiz.style.setProperty("--mi-h", `${el.offsetHeight + 16}px`); } else delete raiz.dataset.menuInferior; };
    marcar();
    const ro = new ResizeObserver(marcar);
    ro.observe(el);
    return () => ro.disconnect();
  }, [recolhido]);
  // ao sair da página (menu some), o Mentor volta a não existir; trocar recolhido/aberto não passa por aqui, para a transição não reiniciar
  useEffect(() => () => { const raiz = document.documentElement; delete raiz.dataset.menuInferior; raiz.style.removeProperty("--mi-h"); }, []);
  const cur = (k: Ativo) => (ativo === k ? "page" : undefined);
  return (
    <nav ref={ref} className="hm-menu" aria-label="Menu principal" data-testid="menu-inferior" data-ativo={ativo} data-recolhido={recolhido ? "" : undefined} data-arrastando={deslocamento !== null ? "" : undefined} style={deslocamento !== null ? { transform: `translateY(${deslocamento}px)` } : undefined}>
      <button type="button" className="hm-menu-alca" onPointerDown={aoPressionar} onPointerMove={aoMover} onPointerUp={aoSoltar} onPointerCancel={() => { arr.current = null; setDeslocamento(null); }} onClick={(e) => { if (e.detail === 0) alternar(); }} aria-expanded={!recolhido} aria-label={recolhido ? "Mostrar menu" : "Recolher menu"} data-testid="menu-alca">
        {recolhido ? <ChevronUp aria-hidden /> : <ChevronDown aria-hidden />}<span>{recolhido ? "Menu" : "Recolher"}</span>
      </button>
      {/* recorte do menu: cantos chanfrados como os cards e uma "ponte" elevada no centro, onde fica o Mentor */}
      <svg width="0" height="0" className="hm-menu-defs" aria-hidden focusable="false">
        <linearGradient id="mi-g-vitalicio" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8a5d00" /><stop offset="0.22" stopColor="#e0aa1c" /><stop offset="0.4" stopColor="#fff1a8" /><stop offset="0.58" stopColor="#f4c430" /><stop offset="0.8" stopColor="#b07a00" /><stop offset="1" stopColor="#ffe27a" /></linearGradient>
        <linearGradient id="mi-g-pago" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8a0d17" /><stop offset="0.4" stopColor="#ff3b46" /><stop offset="0.6" stopColor="#ff9a90" /><stop offset="1" stopColor="#d3121e" /></linearGradient>
        <linearGradient id="mi-g-gratuito" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#9aa0a8" /><stop offset="0.4" stopColor="#f4f6f8" /><stop offset="0.7" stopColor="#c3c8ce" /><stop offset="1" stopColor="#ffffff" /></linearGradient>
        <clipPath id="hm-menu-recorte" clipPathUnits="objectBoundingBox">
          <path transform="scale(0.0010627 0.0038760)" d={FORMA} />
        </clipPath>
      </svg>
      {/* prolonga a arte até o limite de baixo da tela (área da barra do sistema), espelhando a base da arte */}
      <span className="hm-menu-base" style={{ backgroundImage: `url(${arte})` }} aria-hidden />
      <div className="hm-menu-forma">
        {/* eslint-disable-next-line @next/next/no-img-element -- menu inferior (arte enviada), os links ficam por cima de cada botão */}
        <img className="hm-menu-arte" src={arte} alt="" width={1290} height={354} decoding="async" />
        <span className="hm-menu-pulso" aria-hidden />
        <span className="hm-menu-a" aria-hidden />
        <span className="hm-menu-neon" aria-hidden>
          <i className="hm-neon-luz" />
          <i className="hm-neon-giro" />
          <svg viewBox="0 0 200 200" focusable="false">
            <circle className="anel-halo" cx="100" cy="100" r="77" />
            <circle className="anel-neon" cx="100" cy="100" r="77" />
            <circle className="anel-fio" cx="100" cy="100" r="77" />
            {RAIOS.map((d, i) => (
              <g key={i} className="raio" style={{ animationDelay: `${(i * 0.37) % 2.2}s`, animationDuration: `${1.5 + (i % 4) * 0.35}s` }}>
                <path d={d} className="r-glow" /><path d={d} className="r-core" />
              </g>
            ))}
          </svg>
        </span>
      </div>
      <svg className="hm-menu-borda" viewBox="0 0 941 258" aria-hidden focusable="false">
        <path d={LINHA} className="halo" />
        <path d={LINHA} className="neon" />
        <path d={LINHA} className="fio" />
      </svg>
      <Link href={`${basePath}/painel`} className="hm-mb hm-mb-1 hm-mb-rot hm-mb-txt" aria-label="Início" aria-current={cur("inicio")}><House className="hm-mb-ico-d" aria-hidden /><span>Início</span></Link>
      <Link href={`${basePath}/area-do-aluno`} className="hm-mb hm-mb-2 hm-mb-rot" aria-label="Área do Aluno" aria-current={cur("area")}>
        <CircleUserRound aria-hidden /><span>Área do Aluno</span>
      </Link>
      <Link href={`${basePath}/mentor`} className="hm-mb hm-mb-3" aria-label="Mentor" />
      <Link href={`${basePath}/plano`} className="hm-mb hm-mb-4 hm-mb-plano" data-plano={plano} aria-label={`Meu Plano, ${NOME_PLANO[plano]}`} aria-current={cur("plano")}>
        <i className="hm-pl-aura" aria-hidden /><Crown aria-hidden stroke={`url(#mi-g-${plano})`} fill={`url(#mi-g-${plano})`} /><i className="hm-pl-fagulha hm-pl-f1" aria-hidden /><i className="hm-pl-fagulha hm-pl-f2" aria-hidden /><i className="hm-pl-fagulha hm-pl-f3" aria-hidden /><span>Meu Plano</span><i className="hm-pl-fio" aria-hidden />
      </Link>
      <Link href={`${basePath}/perfil`} className="hm-mb hm-mb-5 hm-mb-rot hm-mb-txt" aria-label="Configurações" aria-current={cur("config")}><Settings className="hm-mb-ico-d" aria-hidden /><span>Configurações</span></Link>
    </nav>
  );
}
