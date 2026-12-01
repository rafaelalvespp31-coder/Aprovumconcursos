"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

const LINKS = [
  { href: "#inicio", label: "Início" },
  { href: "#carreiras", label: "Carreiras" },
  { href: "#como-funciona", label: "Como Funciona" },
  { href: "#recursos", label: "Recursos" },
];

/**
 * Cabeçalho da landing: logo oficial, navegação para as seções da página e acesso ao
 * login/cadastro (ou ao painel, para quem já entrou). No celular, menu que abre e fecha.
 */
export function LandingHeader({ loggedIn, admin = false }: { loggedIn: boolean; admin?: boolean }) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState("#inicio");
  const [rolou, setRolou] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);

  // Destaca o link da seção visível.
  useEffect(() => {
    const ids = LINKS.map((l) => l.href.slice(1));
    const els = ids.map((id) => document.getElementById(id)).filter((e): e is HTMLElement => !!e);
    if (!els.length || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (vis) setActive(`#${vis.target.id}`);
      },
      { rootMargin: "-30% 0px -60% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const on = () => setRolou(window.scrollY > 12);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const actions = loggedIn ? (
    <>
      <Link href="/painel" className="lxh-btn lxh-btn-vermelho">
        Ir para o painel
      </Link>
      {admin && (
        <Link href="/admin" className="lxh-btn lxh-btn-vidro" data-testid="botao-admin">
          Painel de admin
        </Link>
      )}
    </>
  ) : (
    <>
      <Link href="/entrar" className="lxh-btn lxh-btn-vidro">
        Entrar
      </Link>
      <Link href="/cadastro" className="lxh-btn lxh-btn-vermelho">
        Criar conta
      </Link>
    </>
  );

  return (
    <header className="lxh" data-rolou={rolou ? 1 : undefined}>
      <div className="lxh-barra">
        <Link href="/" aria-label="APROVUM — início" className="lxh-logo">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/aprovum-logo-novo-claro.png" alt="APROVUM — Sua preparação. Seu próximo cargo." width={1000} height={550} />
        </Link>
        <nav aria-label="Seções da página" className="lxh-nav">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} aria-current={active === l.href ? "true" : undefined}>
              {l.label}
            </a>
          ))}
        </nav>
        <div className="lxh-acoes">{actions}</div>
        <button ref={btnRef} type="button" className="lxh-menu-btn" aria-label={open ? "Fechar menu" : "Abrir menu"} aria-expanded={open} aria-controls="lp-menu" onClick={() => setOpen((o) => !o)}>
          {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
        </button>
      </div>
      {open && (
        <div id="lp-menu" className="lxh-menu">
          <nav aria-label="Menu" className="lxh-menu-nav">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setOpen(false)}>
                {l.label}
              </a>
            ))}
          </nav>
          <div className="lxh-menu-acoes">{actions}</div>
        </div>
      )}
    </header>
  );
}
