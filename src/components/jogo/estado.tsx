import Link from "next/link";
import type { ReactNode } from "react";
import "@fontsource-variable/mona-sans/wdth.css";
import "./jogo.css";

/** Modo Jogo fechado por agora (cota do dia, vidas, tudo respondido): a mesma parede, com o motivo e a saída. */
export function EstadoJogo({ titulo, children, acao, testid }: { titulo: string; children: ReactNode; acao?: { href: string; rotulo: string }; testid?: string }) {
  return (
    <div className="jogo jg" data-testid={testid}>
      <section className="jg-hero jg-estado" aria-labelledby="jg-estado">
        <div className="jg-parede"><picture><source media="(min-width: 768px)" srcSet="/jogo/g/34.webp" /><img src="/jogo/p/34.webp" alt="" width={680} height={756} fetchPriority="high" /></picture></div>
        <div className="jg-hero-pe">
          <h1 id="jg-estado"><span className="patio-sr">Modo Jogo: </span>{titulo}</h1>
          <p>{children}</p>
          {acao && <Link href={acao.href} className="jg-tecla jg-verm">{acao.rotulo}</Link>}
        </div>
      </section>
    </div>
  );
}
