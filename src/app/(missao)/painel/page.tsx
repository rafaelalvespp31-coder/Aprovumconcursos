import { requireUser } from "@/server/auth";
import { HeroOperador } from "@/components/hero/hero-operador";

export const metadata = { title: "APROVUM" };
export const dynamic = "force-dynamic";

/** Página principal pós-login: arte do operador com o fogo dos olhos animado em three.js. */
export default async function MissaoPage() {
  await requireUser("/painel");
  return <HeroOperador />;
}
