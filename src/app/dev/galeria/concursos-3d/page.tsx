import { ConcursosPalco } from "@/components/concursos-palco/palco";
import type { Contest } from "@/server/services/gamification";

const base = { examDateConfirmed: false, infoConfirmed: false, sourceName: "Exemplo da galeria", sourceUrl: null, infoUpdatedAt: "2026-11-30", imageUrl: null, roleName: null, vacancies: null, salary: null, examDate: null } satisfies Partial<Contest>;

/** Galeria: Concursos 3D com dados de EXEMPLO (`?vazio=1` sem concursos, `?travado=1` plano gratuito). */
export default async function Page({ searchParams }: { searchParams: Promise<{ vazio?: string; travado?: string }> }) {
  const sp = await searchParams;
  const contests: Contest[] = sp.vazio
    ? []
    : [
        { ...base, id: "c1", name: "Exemplo — Soldado PM", institution: "Polícia Militar de Minas Gerais", roleName: "Soldado PM", status: "inscricoes_abertas", vacancies: 1800, salary: "R$ 5.800,00", uf: "MG", banca: "Banca exemplo", education: "Médio", registrationStart: "2026-11-20", registrationEnd: "2026-12-30", detailUrl: "https://example.com", infoConfirmed: true },
        { ...base, id: "c2", name: "Exemplo — PRF", institution: "Polícia Rodoviária Federal", roleName: "Policial Rodoviário Federal", status: "inscricoes_abertas", vacancies: 500, salary: "R$ 13.200,00", uf: "DF", education: "Superior", registrationStart: "2026-11-25", registrationEnd: "2026-12-05" },
        { ...base, id: "c3", name: "Exemplo — Soldado PM RJ", institution: "Polícia Militar do Estado do Rio de Janeiro", roleName: "Soldado PM RJ", status: "inscricoes_abertas", vacancies: 2000, salary: "R$ 4.200,00", uf: "RJ", education: "Médio", registrationEnd: "2027-01-20", infoConfirmed: true },
        { ...base, id: "c4", name: "Exemplo — Guarda Municipal", institution: "Prefeitura de Exemplo", roleName: "Guarda Civil Municipal", status: "previsto", uf: "SP", forecast: true, education: "Médio" },
        { ...base, id: "c5", name: "Exemplo — Investigador", institution: "Polícia Civil de Minas Gerais", roleName: "Investigador de Polícia", status: "autorizado", vacancies: 400, salary: "R$ 9.000,00", uf: "MG", education: "Superior" },
      ];
  return <ConcursosPalco contests={contests} today="2026-12-03" travados={sp.travado ? ["c1"] : []} semCatalogo={["c3"]} />;
}
