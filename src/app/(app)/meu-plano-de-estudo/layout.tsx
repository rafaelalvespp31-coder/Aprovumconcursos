import "@/components/inteligencia/plano.css";
import Link from "next/link";
import { Layers, ChevronRight } from "lucide-react";
import { NavInteligencia } from "@/components/inteligencia/nav";

/** Palco fixo do plano: o cabeçalho e as abas ficam parados; só o conteúdo de baixo troca (sem piscar a página inteira). */
export default function PlanoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ip">
      <header className="ip-top">
        <p className="ip-eyebrow">Meu plano de estudo</p>
      </header>
      <Link href="/escolher-plano" className="ip-ativos" data-testid="planos-ativos">
        <span className="ip-ativos-ic" aria-hidden><Layers size={18} /></span>
        <span className="ip-ativos-tx"><b>Planos de Estudo Ativos</b><small>Escolher qual concurso estudar</small></span>
        <ChevronRight size={18} aria-hidden />
      </Link>
      <NavInteligencia />
      {children}
    </div>
  );
}
