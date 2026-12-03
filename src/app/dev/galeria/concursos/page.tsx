import { ConcursosView } from "@/components/concursos/concursos-view";
import type { Contest } from "@/server/services/gamification";

const base = { examDateConfirmed: false, infoConfirmed: false, sourceName: "Exemplo da galeria", sourceUrl: null, infoUpdatedAt: "2026-11-30", imageUrl: null, roleName: null, vacancies: null, salary: null, examDate: null } satisfies Partial<Contest>;

/** Galeria: Concursos com dados de EXEMPLO (`?vazio=1` sem concursos, `?erro=1` falha ao carregar). */
export default async function Page({ searchParams }: { searchParams: Promise<{ vazio?: string; erro?: string }> }) {
  const sp = await searchParams;
  const contests: Contest[] = sp.vazio || sp.erro
    ? []
    : [
        { ...base, id: "c1", name: "Exemplo — Soldado PM", institution: "Polícia Militar do Estado de Minas Gerais", orgao: "Polícia Militar de Minas Gerais", roleName: "Soldado", status: "inscricoes_abertas", vacancies: 1800, salary: "R$ 5.800,00", examDate: "2027-02-14", examDateConfirmed: true, uf: "MG", city: "Belo Horizonte", banca: "Banca exemplo", education: "Médio", registrationStart: "2026-11-20", registrationEnd: "2026-12-30", description: "Texto de exemplo da galeria.\n- Item de exemplo\nSoldado - Ensino médio: 5.800,00", detailUrl: "https://example.com", featured: true, infoConfirmed: true, imageUrl: "/orgs/pmmg-card.webp" },
        { ...base, id: "c2", name: "Exemplo — Policial Rodoviário", institution: "Polícia Rodoviária Federal", roleName: "Policial Rodoviário Federal", status: "inscricoes_abertas", vacancies: 500, salary: "R$ 13.200,00", uf: "DF", banca: "Outra banca exemplo", education: "Superior", registrationStart: "2026-11-25", registrationEnd: "2026-12-05", sourceUrl: "https://example.com", imageUrl: "/orgs/prf-card.webp" },
        { ...base, id: "c3", name: "Exemplo — Soldado PM RJ", institution: "Polícia Militar do Estado do Rio de Janeiro", roleName: "Soldado", status: "inscricoes_abertas", vacancies: 2000, salary: "R$ 4.200,00", uf: "RJ", banca: "Banca exemplo", education: "Médio", registrationEnd: "2027-01-20", detailUrl: "https://example.com", infoConfirmed: true, imageUrl: "/orgs/pmerj-card.webp" },
        { ...base, id: "c4", name: "Exemplo — Agente da Polícia Civil", institution: "Polícia Civil do Distrito Federal", roleName: "Agente de Polícia", status: "inscricoes_abertas", salary: "R$ 11.500,00", uf: "DF", education: "Superior", registrationStart: "2026-12-01", registrationEnd: "2026-12-04", imageUrl: "/orgs/pcdf-card.webp" },
        { ...base, id: "c5", name: "Exemplo — Investigador", institution: "Polícia Civil do Estado de Minas Gerais", roleName: "Investigador de Polícia", status: "autorizado", vacancies: 400, salary: "R$ 9.000,00", uf: "MG", banca: "Banca exemplo", education: "Superior", imageUrl: "/orgs/pcmg-card.webp", infoConfirmed: true },
        { ...base, id: "c6", name: "Exemplo — Guarda Municipal", institution: "Prefeitura de exemplo", status: "previsto", uf: "SP", forecast: true, education: "Médio" },
        { ...base, id: "c7", name: "Exemplo — Policial Penal", institution: "Secretaria de exemplo", roleName: "Policial Penal", status: "edital_publicado", uf: "MG", vacancies: 1000, salary: "R$ 6.000,00", education: "Médio", registrationStart: "2027-01-10", registrationEnd: "2027-02-10", detailUrl: "https://example.com" },
        { ...base, id: "c8", name: "Exemplo — Concluído", institution: "Instituição de exemplo", status: "encerrado", uf: "DF" },
      ];
  return <ConcursosView contests={contests} erro={!!sp.erro} today="2026-12-03" />;
}
