"use client";

import { TemaToggle } from "@/components/tema/tema-toggle";
import Link from "next/link";
import { usePathname } from "next/navigation";
import "./topo-desktop.css";
import "./menu-topo.css";

type Item = { href: string; label: string; casa: (p: string) => boolean };
const ITENS: Item[] = [
  { href: "/painel", label: "Início", casa: (p) => p === "/painel" },
  { href: "/questoes", label: "Questões", casa: (p) => p.startsWith("/questoes") },
  { href: "/redacao", label: "Laboratório de Redação", casa: (p) => p.startsWith("/redacao") },
];

const Casa = () => (
  <svg className="tm-ic tm-casa" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.6 1.9 11.3a.9.9 0 0 0 .6 1.6H4.4V21a.9.9 0 0 0 .9.9H9.5v-6h5v6h4.2a.9.9 0 0 0 .9-.9v-8.1h1.9a.9.9 0 0 0 .6-1.6L12 2.6Zm6-.2h-2.7v2.7L18 7.4V2.4Z" /></svg>
);
const Lapis = () => (
  <svg className="tm-ic tm-lapis" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><g className="tm-lapis-g"><path d="M15.4 4.6a2.1 2.1 0 0 1 3 3L8 18l-4.4 1.2L4.8 15 15.4 4.6ZM13.6 6.4l3 3" /></g><path className="tm-risco" d="M12.5 20.6h8" /></svg>
);
const Duvida = () => (
  <svg className="tm-ic tm-duvida" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.4" /><path className="tm-q" d="M9.1 9.3a3 3 0 0 1 5.8 1c0 2-3 2.4-3 4.3M12 17.6h.01" /></svg>
);
const Grade = () => (
  <svg className="tm-ic tm-grade" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true"><rect x="3.2" y="3.2" width="7.4" height="7.4" rx="1.6" /><rect x="13.4" y="3.2" width="7.4" height="7.4" rx="1.6" /><rect x="3.2" y="13.4" width="7.4" height="7.4" rx="1.6" /><rect x="13.4" y="13.4" width="7.4" height="7.4" rx="1.6" /></svg>
);
const Sino = () => (
  <svg className="tm-ic tm-sino-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><g className="tm-sino-corpo"><path d="M6 9.6a6 6 0 0 1 12 0c0 6.2 2.6 7.6 2.6 7.6H3.4S6 15.8 6 9.6Z" /></g><path className="tm-badalo" d="M10.2 20.4a2 2 0 0 0 3.6 0" /></svg>
);

/**
 * Menu superior do computador (≥1000px): barra escura com neon vermelho, logo, abas, "Mais", sino e perfil.
 * Cada elemento anima por conta própria (logo, botão ativo, ícones, sino, avatar, neon e reflexos).
 * Fica em todas as páginas; na inicial ele flutua sobre a arte da caveira. No celular não aparece (lá vale o menu inferior).
 */
export function TopoDesktop({ nome, pendentes = 0, basePath = "" }: { nome?: string | null; pendentes?: number; basePath?: string }) {
  const caminho = usePathname() ?? "";
  const p = basePath && caminho.startsWith(basePath) ? caminho.slice(basePath.length) || "/" : caminho;
  const casa = p === "/painel" || p === "/";
  const primeiro = (nome ?? "").trim().split(/\s+/)[0] ?? "";
  const inicial = primeiro.charAt(0).toUpperCase();
  const icones = [<Casa key="c" />, <Duvida key="d" />, <Lapis key="l" />];
  return (
    <header className="tm" data-home={casa ? "" : undefined} data-testid="topo-desktop">
      <div className="tm-barra">
        <i className="tm-neon" aria-hidden="true" />
        <i className="tm-brilho" aria-hidden="true"><b /><b /></i>
        <i className="tm-luz" aria-hidden="true" />
        <Link href={`${basePath}/painel`} className="tm-logo" aria-label="APROVUM Concursos — início">
          <span className="tm-marca" aria-hidden="true"><img src="/menu/marca.png" alt="" width={480} height={213} decoding="async" /><i /></span>
          <span className="tm-nome" aria-hidden="true"><img src="/menu/nome.png" alt="" width={560} height={87} decoding="async" /></span>
        </Link>
        <i className="tm-div" aria-hidden="true" />
        <nav className="tm-nav" aria-label="Menu principal">
          {ITENS.map((i, k) => (
            <span key={i.href} className="tm-cel">
              <Link href={`${basePath}${i.href}`} className="tm-item" aria-current={i.casa(p) ? "page" : undefined}>
                <i className="tm-pilula" aria-hidden="true" />
                {icones[k]}
                <span className="tm-txt">{i.label}</span>
              </Link>
              {k === 1 && <i className="tm-div" aria-hidden="true" />}
            </span>
          ))}
          <i className="tm-div" aria-hidden="true" />
          <button type="button" className="tm-item" onClick={() => window.dispatchEvent(new Event("hc:mais"))} aria-haspopup="dialog">
            <i className="tm-pilula" aria-hidden="true" />
            <Grade />
            <span className="tm-txt">Mais</span>
            <svg className="tm-seta" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
        </nav>
        <i className="tm-div tm-div-fim" aria-hidden="true" />
        <div className="tm-conta">
          <TemaToggle className="tm-tema" />
          <Link href={`${basePath}/revisoes`} className="tm-sino" aria-label={pendentes > 0 ? `Revisões pendentes: ${pendentes}` : "Revisões"}>
            <Sino />
            {pendentes > 0 && <em><span>{pendentes > 99 ? "99+" : pendentes}</span></em>}
          </Link>
          <Link href={`${basePath}/perfil`} className="tm-avatar" aria-label={`Perfil${primeiro ? ` de ${primeiro}` : ""}`}>
            <i className="tm-anel" aria-hidden="true" />
            <b>{inicial || "•"}</b>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </Link>
        </div>
      </div>
    </header>
  );
}
