import { getSessionUser } from "@/server/auth";
import { publicEnv } from "@/lib/env";
import { AprovumHome } from "@/components/aprovum-home/aprovum-home";

/**
 * Página inicial do APROVUM: experiência cinematográfica de rolagem (Three.js) com quatro cenas e seis cards.
 * Quem já entrou vê o atalho para o painel; os demais, Entrar / Criar conta. (A landing anterior continua no repositório em components/landing.)
 */
export default async function Home() {
  const configured = publicEnv().configured;
  const user = configured ? await getSessionUser().catch(() => null) : null;
  return <AprovumHome loggedIn={!!user} />;
}
