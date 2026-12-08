import { getSessionUser } from "@/server/auth";
import { publicEnv } from "@/lib/env";
import { HeroOperador } from "@/components/hero/hero-operador";

/**
 * Landing pública do APROVUM: experiência cinematográfica com rolagem (cenas, cards de recursos,
 * Modo Jogo) que termina na tela de acesso. Quem já entrou vê o atalho para o painel.
 */
export default async function Home() {
  const configured = publicEnv().configured;
  const user = configured ? await getSessionUser().catch(() => null) : null;
  return <HeroOperador loggedIn={!!user} />;
}
