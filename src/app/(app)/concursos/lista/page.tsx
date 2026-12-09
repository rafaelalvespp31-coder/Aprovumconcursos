import { requireUser } from "@/server/auth";
import { naVitrine } from "@/domain/concursos-busca";
import { loadAllContests, loadContestPrefs } from "@/server/services/gamification";
import { ConcursosView } from "@/components/concursos/concursos-view";
import { toggleAlertAction, toggleFavoriteAction } from "../actions";

export const metadata = { title: "Concursos" };
export const dynamic = "force-dynamic";

export default async function ConcursosPage() {
  const user = await requireUser("/concursos/lista");
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
  // Falha ao carregar o catálogo é diferente de "não há concursos": a tela mostra o erro com "Tentar novamente".
  const [contests, prefs] = await Promise.all([
    loadAllContests().then(naVitrine).catch(() => null),
    loadContestPrefs(user.id).catch(() => ({ favorites: [], alerts: [] })),
  ]);
  return <ConcursosView contests={contests ?? []} erro={contests === null} today={today} favorites={prefs.favorites} alerts={prefs.alerts} toggleFavorite={toggleFavoriteAction} toggleAlert={toggleAlertAction} />;
}
