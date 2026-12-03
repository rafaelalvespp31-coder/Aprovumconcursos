import { CentralMissao } from "@/components/missao/central-missao";

/** Galeria: a home mobile (Central de Missão) com dados de exemplo. `?intro=1` mostra a abertura; `?vazio=1` sem números. */
export default async function Page({ searchParams }: { searchParams: Promise<{ intro?: string; vazio?: string }> }) {
  const sp = await searchParams;
  return (
    <CentralMissao
      primeiroNome="Rafael"
      email="rafael@exemplo.com"
      objetivo={null}
      indicadores={sp.vazio === "1" ? null : { horas: 328, questoes: 7842, aproveitamento: 92, concluido: 78 }}
      materias={[{ slug: "portugues", nome: "Português", aulas: 24, assuntos: [], minutos: 600, progresso: 40 }]}
      concursos={[{ id: "c1", nome: "PM MG — Soldado", orgao: "Exemplo", cargo: null, uf: "MG", imagem: "/home/ref/concursos.webp", vagas: 2.000, destaque: true, estado: "pronto" as const, situacao: "edital_publicado", provaEm: null, inscricaoAte: null, banca: null, categoria: "policia" as const }, { id: "c2", nome: "PC SP — Investigador", orgao: "Exemplo", cargo: null, uf: "SP", imagem: "/home/ref/materias.webp", vagas: 1.500, destaque: false, estado: "pronto" as const, situacao: "edital_publicado", provaEm: null, inscricaoAte: null, banca: null, categoria: "policia" as const }, { id: "c3", nome: "PF — Agente", orgao: "Exemplo", cargo: null, uf: "DF", imagem: "/home/ref/estudo.webp", vagas: 500, destaque: false, estado: "pronto" as const, situacao: "edital_publicado", provaEm: null, inscricaoAte: null, banca: null, categoria: "policia" as const }]}
    />
  );
}
