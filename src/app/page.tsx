import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth";
import { publicEnv } from "@/lib/env";
import { Vitrine } from "@/components/vitrine/vitrine";

/** Página pública do APROVUM. Quem já entrou vai direto ao painel. */
export default async function Home() {
  const configured = publicEnv().configured;
  const user = configured ? await getSessionUser().catch(() => null) : null;
  if (user) redirect("/painel");
  return <Vitrine />;
}
