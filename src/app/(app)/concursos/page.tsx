import { requireUser } from "@/server/auth";
import { loadAllContests, loadContestPrefs } from "@/server/services/gamification";
import { Concursos3D } from "@/components/concursos-3d/concursos-3d";
import { toggleFavoriteAction } from "./actions";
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
  return <Concursos3D contests={contests} today={today} favorites={prefs.favorites} toggleFavorite={toggleFavoriteAction} abrirConcurso={abrirConcursoAction} />;
}
