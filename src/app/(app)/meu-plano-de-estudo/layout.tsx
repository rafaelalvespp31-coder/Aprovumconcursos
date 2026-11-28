import "@/components/inteligencia/plano.css";
import { NavInteligencia } from "@/components/inteligencia/nav";

/** Palco fixo do plano: o cabeçalho e as abas ficam parados; só o conteúdo de baixo troca (sem piscar a página inteira). */
export default function PlanoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="ip">
      <header className="ip-top">
        <p className="ip-eyebrow">Meu plano de estudo</p>
      </header>
      <NavInteligencia />
      {children}
    </div>
  );
}
