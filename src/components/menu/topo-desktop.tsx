"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown } from "lucide-react";
import "./topo-desktop.css";

type Item = { href: string; label: string; casa: (p: string) => boolean };
const ITENS: Item[] = [
  { href: "/painel", label: "Início", casa: (p) => p === "/painel" },
  { href: "/concursos", label: "Concursos", casa: (p) => p.startsWith("/concursos") || p.startsWith("/meu-concurso") || p.startsWith("/analise-concurso") },
  { href: "/desempenho", label: "Desempenho", casa: (p) => p.startsWith("/desempenho") },
  { href: "/trilhas", label: "Aulas", casa: (p) => p.startsWith("/trilhas") || p.startsWith("/aula") || p.startsWith("/estudar") || p.startsWith("/nova-trilha") },
  { href: "/redacao", label: "Redação IA", casa: (p) => p.startsWith("/redacao") },
  { href: "/mentor", label: "Mentor IA", casa: (p) => p.startsWith("/mentor") },
];

/**
 * Menu superior do computador (≥1000px), o mesmo da página inicial: logo, abas, sino e perfil.
 * Fica em todas as páginas, menos na inicial (/painel), que já traz o seu. No celular não aparece (lá vale o menu inferior).
 */
export function TopoDesktop({ nome, pendentes = 0, basePath = "" }: { nome?: string | null; pendentes?: number; basePath?: string }) {
  const caminho = usePathname() ?? "";
  const p = basePath && caminho.startsWith(basePath) ? caminho.slice(basePath.length) || "/" : caminho;
  if (p === "/painel" || p === "/") return null;
  const primeiro = (nome ?? "").trim().split(/\s+/)[0] ?? "";
  const inicial = primeiro.charAt(0).toUpperCase();
  return (
    <header className="td" data-testid="topo-desktop">
      <Link href={`${basePath}/painel`} className="td-logo" aria-label="APROVUM — início">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo oficial para fundo claro */}
        <img src="/images/aprovum-logo-novo.png" alt="APROVUM Concursos" width={1000} height={542} decoding="async" />
      </Link>
      <nav className="td-nav" aria-label="Menu principal">
        {ITENS.map((i) => (
          <Link key={i.href} href={`${basePath}${i.href}`} aria-current={i.casa(p) ? "page" : undefined}>{i.label}</Link>
        ))}
        <button type="button" onClick={() => window.dispatchEvent(new Event("hc:mais"))}>Mais</button>
      </nav>
      <div className="td-conta">
        <Link href={`${basePath}/revisoes`} className="td-sino" aria-label={pendentes > 0 ? `Revisões pendentes: ${pendentes}` : "Revisões"}>
          <Bell aria-hidden />
          {pendentes > 0 && <em>{pendentes > 99 ? "99+" : pendentes}</em>}
        </Link>
        <Link href={`${basePath}/perfil`} className="td-perfil" aria-label={`Perfil${primeiro ? ` de ${primeiro}` : ""}`}>
          <span className="td-foto" aria-hidden>{inicial || "•"}</span>
          <span className="td-txt"><b>{primeiro || "Perfil"}</b><small>Ver perfil</small></span>
          <ChevronDown aria-hidden />
        </Link>
      </div>
    </header>
  );
}
