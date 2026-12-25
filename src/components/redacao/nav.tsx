"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITENS = [
  { href: "/redacao", label: "Início", exato: true },
  { href: "/redacao/escrever", label: "Escrever" },
  { href: "/redacao/temas", label: "Desafio de tema" },
  { href: "/redacao/historico", label: "Histórico" },
  { href: "/redacao/evolucao", label: "Evolução" },
  { href: "/redacao/exercicios", label: "Exercícios" },
  { href: "/redacao/professor", label: "Professor" },
];

export function RedacaoNav() {
  const path = usePathname();
  // A página inicial da Redação Elite tem o próprio painel de atalhos.
  if (path === "/redacao") return null;
  return (
    <nav aria-label="Redação Elite" className="rd-nav" data-testid="redacao-nav">
      {ITENS.map((i) => {
        const on = i.exato ? path === i.href : path === i.href || path.startsWith(`${i.href}/`);
        return (
          <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined}>
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
