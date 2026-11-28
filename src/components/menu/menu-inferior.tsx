"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleUserRound, Crown } from "lucide-react";
import "./menu-inferior.css";

/** Contorno do menu (viewBox 941×258): chanfros nas pontas e ponte central elevada sobre o núcleo. */
const FORMA = "M0 78 L34 44 L322 44 L366 6 L394 0 L547 0 L575 6 L619 44 L907 44 L941 78 L941 258 L0 258 Z";
const LINHA = "M1 258 L1 78 L34.5 45 L322.5 45 L366.5 7 L394.5 1 L546.5 1 L574.5 7 L618.5 45 L906.5 45 L940 78 L940 258";

type Ativo = "inicio" | "area" | "plano" | "config" | "nenhum";
export type PlanoMenu = "gratuito" | "pago" | "vitalicio";
const NOME_PLANO: Record<PlanoMenu, string> = { gratuito: "plano gratuito", pago: "plano pago", vitalicio: "plano vitalício (ouro)" };

/** Menu inferior de todas as páginas. O botão ativo vem da rota; o central (A) abre o Mentor (a bolha do Mentor fica por cima dele). */
export function MenuInferior({ basePath = "", plano = "gratuito" }: { basePath?: string; plano?: PlanoMenu }) {
  const path = usePathname() ?? "";
  const rel = path.startsWith(basePath) ? path.slice(basePath.length) : path;
  const ativo: Ativo = rel === "/painel" || rel.startsWith("/painel/") ? "inicio" : rel.startsWith("/area-do-aluno") || rel.startsWith("/desempenho") ? "area" : rel.startsWith("/plano") ? "plano" : rel.startsWith("/perfil") ? "config" : "nenhum";
  const arte = `/home/n-menu-${ativo === "inicio" || ativo === "config" ? ativo : "nenhum"}.webp`;
  const cur = (k: Ativo) => (ativo === k ? "page" : undefined);
  return (
    <nav className="hm-menu" aria-label="Menu principal" data-testid="menu-inferior" data-ativo={ativo}>
      {/* recorte do menu: cantos chanfrados como os cards e uma "ponte" elevada no centro, onde fica o Mentor */}
      <svg width="0" height="0" className="hm-menu-defs" aria-hidden focusable="false">
        <clipPath id="hm-menu-recorte" clipPathUnits="objectBoundingBox">
          <path transform="scale(0.0010627 0.0038760)" d={FORMA} />
        </clipPath>
      </svg>
      <div className="hm-menu-forma">
        {/* eslint-disable-next-line @next/next/no-img-element -- menu inferior (arte enviada), os links ficam por cima de cada botão */}
        <img className="hm-menu-arte" src={arte} alt="" width={1290} height={354} decoding="async" />
        <span className="hm-menu-pulso" aria-hidden />
      </div>
      <svg className="hm-menu-borda" viewBox="0 0 941 258" aria-hidden focusable="false">
        <path d={LINHA} className="halo" />
        <path d={LINHA} className="neon" />
        <path d={LINHA} className="fio" />
      </svg>
      <Link href={`${basePath}/painel`} className="hm-mb hm-mb-1" aria-label="Início" aria-current={cur("inicio")} />
      <Link href={`${basePath}/area-do-aluno`} className="hm-mb hm-mb-2 hm-mb-rot" aria-label="Área do Aluno" aria-current={cur("area")}>
        <CircleUserRound aria-hidden /><span>Área do Aluno</span>
      </Link>
      <Link href={`${basePath}/mentor`} className="hm-mb hm-mb-3" aria-label="Mentor" />
      <Link href={`${basePath}/plano`} className="hm-mb hm-mb-4 hm-mb-plano" data-plano={plano} aria-label={`Meu Plano, ${NOME_PLANO[plano]}`} aria-current={cur("plano")}>
        <Crown aria-hidden /><span>Meu Plano</span>
      </Link>
      <Link href={`${basePath}/perfil`} className="hm-mb hm-mb-5" aria-label="Configurações" aria-current={cur("config")} />
    </nav>
  );
}
