import Link from "next/link";
import { Lock } from "lucide-react";

/** Cabeçalho da tela de login: logo APROVUM (V vermelho) e indicadores de sistema. */
export function LoginHeader() {
  return (
    <header className="login-topo relative z-10 mx-auto flex w-full max-w-[1280px] flex-wrap items-center justify-between gap-x-4 gap-y-3 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-8 lg:px-12 lg:pt-8">
      <Link href="/" aria-label="APROVUM — início" className="login-topo-logo block w-[min(40vw,170px)] shrink-0 sm:w-[200px] lg:w-[240px]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/aprovum-logo-novo-claro.png" alt="APROVUM — Sua preparação. Seu próximo cargo." width={1000} height={550} className="h-auto w-full" />
      </Link>
      <ul className="login-indicadores flex" aria-label="Indicadores do sistema">
        <li>
          <span className="login-indicador-traco" aria-hidden /> Sistema de treinamento
        </li>
        <li>
          <Lock className="size-3 sm:size-3.5" aria-hidden /> Protocolo de acesso
        </li>
      </ul>
    </header>
  );
}
