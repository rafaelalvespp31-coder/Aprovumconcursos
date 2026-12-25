import { requireUser } from "@/server/auth";
import { loadAllContests, loadContestPrefs } from "@/server/services/gamification";
import { ConcursosPalco } from "@/components/concursos-palco/palco";
import { toggleFavoriteAction } from "./actions";
import { podeAcessarConcurso } from "@/server/services/curso-acesso";
import { naVitrine } from "@/domain/concursos-busca";
import { cookies } from "next/headers";
import { normalizeCouponCode } from "@/domain/partners/coupon";
import { PARTNER_COOKIE } from "@/server/services/referrals";
import { mpConfigured } from "@/server/services/payments";
import { toItems } from "@/components/concursos-3d/items";
import { createAdminClient } from "@/server/supabase";
import { abrirConcursoAction } from "@/app/(missao)/painel/actions";

export const metadata = { title: "Concursos" };
export const dynamic = "force-dynamic";

/** Concursos em 3D: editais abertos e previstos do catálogo, em placas sobre uma plataforma. */
export default async function Concursos3DPage() {
  const user = await requireUser("/concursos");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const [contests, prefs] = await Promise.all([
    loadAllContests().then(naVitrine).catch(() => []),
    loadContestPrefs(user.id).catch(() => ({ favorites: [] as string[], alerts: [] as string[] })),
  ]);
  // Plano gratuito / degustação: "Estudar agora" e "Raio-X" abrem a oferta de compra do curso (painel ?curso=) em vez da página.
  const ids = toItems(contests).map((i) => i.id);
  const travados = (await Promise.all(ids.map(async (id) => ((await podeAcessarConcurso(user.id, id).catch(() => false)) ? null : id)))).filter((x): x is string => !!x);
  // "Catalogado" = já tem edital publicado para estudo ou Raio-X pronto. Sem isso, os botões ficam desativados.
  const cat = await createAdminClient().from("contest_catalog").select("id, edital_prep_id, analise_em").in("id", ids);
  const prontos = new Set(((cat.data ?? []) as { id: string; edital_prep_id: string | null; analise_em: string | null }[]).filter((r) => r.edital_prep_id || r.analise_em).map((r) => r.id));
  const semCatalogo = ids.filter((id) => !prontos.has(id));
  const chave = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim();
  const refCupom = normalizeCouponCode((await cookies()).get(PARTNER_COOKIE)?.value);
  const mp = chave && mpConfigured() ? { publicKey: chave, email: user.email ?? null, refCupom } : null;
  return <ConcursosPalco mp={mp} semCatalogo={semCatalogo} travados={travados} contests={contests} today={today} favorites={prefs.favorites} toggleFavorite={toggleFavoriteAction} abrirConcurso={abrirConcursoAction} />;
}
