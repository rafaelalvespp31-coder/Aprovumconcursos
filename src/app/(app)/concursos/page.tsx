import { requireUser } from "@/server/auth";
import { loadAllContests, loadContestPrefs } from "@/server/services/gamification";
import { Concursos3D } from "@/components/concursos-3d/concursos-3d";
import { toggleFavoriteAction } from "./actions";
import { podeAcessarConcurso } from "@/server/services/curso-acesso";
import { toItems } from "@/components/concursos-3d/items";
import { abrirConcursoAction } from "@/app/(missao)/painel/actions";

export const metadata = { title: "Concursos" };
export const dynamic = "force-dynamic";

/** Concursos em 3D: editais abertos e previstos do catálogo, num carrossel de cartões. */
export default async function Concursos3DPage() {
  const user = await requireUser("/concursos");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  const [contests, prefs] = await Promise.all([
    loadAllContests().catch(() => []),
    loadContestPrefs(user.id).catch(() => ({ favorites: [] as string[], alerts: [] as string[] })),
  ]);
  // Plano gratuito / degustação: "Estudar agora" e "Raio-X" abrem a oferta de compra do curso (painel ?curso=) em vez da página.
  const ids = toItems(contests).map((i) => i.id);
  const travados = (await Promise.all(ids.map(async (id) => ((await podeAcessarConcurso(user.id, id).catch(() => false)) ? null : id)))).filter((x): x is string => !!x);
  return <Concursos3D travados={travados} contests={contests} today={today} favorites={prefs.favorites} toggleFavorite={toggleFavoriteAction} abrirConcurso={abrirConcursoAction} />;
}
