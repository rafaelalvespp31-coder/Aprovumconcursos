import { getSessionUser, isAdmin } from "@/server/auth";
import { getPublicCatalogStats } from "@/server/public-stats";
import { publicEnv } from "@/lib/env";
import { LandingHeader } from "@/components/landing/header";
import { LandingCarreiras, LandingFeatures, LandingFinalCta, LandingFooter, LandingHero, LandingHowItWorks, LandingMentor, LandingTicker } from "@/components/landing/sections";

/**
 * Landing pública do APROVUM: cabeçalho, hero com o Mentor, faixa de carreiras, funcionalidades,
 * Mentor de voz, como funciona, chamada final e rodapé.
 * Quem já entrou vê "Ir para o painel" / "Começar um estudo" no lugar do cadastro.
 */
export default async function Home() {
  const configured = publicEnv().configured;
  const [user, stats] = await Promise.all([
    configured ? getSessionUser().catch(() => null) : Promise.resolve(null),
    configured ? getPublicCatalogStats().catch(() => null) : Promise.resolve(null),
  ]);
  const admin = user ? await isAdmin().catch(() => false) : false;
  const primaryHref = user ? "/nova-trilha" : "/cadastro";

  return (
    <div className="lp">
      <div className="lp-textura" aria-hidden />
      <LandingHeader loggedIn={!!user} admin={admin} />
      <main id="conteudo" className="lp-main">
        <LandingHero primaryHref={primaryHref} primaryLabel={user ? "Começar um estudo" : "Criar conta grátis"} />
        <LandingTicker />
        <LandingCarreiras href={primaryHref} label={user ? "Começar um estudo" : "Criar conta grátis"} />
        <LandingFeatures stats={stats} />
        <LandingMentor href={primaryHref} label={user ? "Começar um estudo" : "Falar com o Mentor"} />
        <LandingHowItWorks />
        <LandingFinalCta href={primaryHref} label={user ? "Começar um estudo" : "Criar conta agora"} />
      </main>
      <LandingFooter />
    </div>
  );
}
