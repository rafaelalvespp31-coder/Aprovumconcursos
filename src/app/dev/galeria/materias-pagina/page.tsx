import { MateriasPagina } from "@/components/missao/materias-pagina";
import { agruparCatalogo } from "@/domain/missao/materias";

/** Galeria: página Matérias (real) com dados de exemplo. `?busca=` chega com a busca feita; `?vazio=1` mostra a estante sem livros. */
const EX: [slug: string, nome: string, progresso: number, assuntos: string[]][] = [
  ["lingua_portuguesa", "Língua Portuguesa", 62, ["Interpretação de textos", "Crase", "Concordância verbal e nominal", "Regência", "Pontuação", "Acentuação gráfica", "Classes de palavras", "Sintaxe da oração", "Coesão e coerência", "Reescrita de frases", "Tipologia textual"]],
  ["direito_penal", "Direito Penal", 34, ["Princípios do Direito Penal", "Aplicação da lei penal", "Teoria do crime: fato típico", "Ilicitude e excludentes", "Culpabilidade", "Concurso de pessoas", "Tentativa, consumação, desistência voluntária e arrependimento eficaz", "Penas e medidas de segurança", "Crimes contra a pessoa", "Crimes contra o patrimônio", "Crimes contra a dignidade sexual", "Crimes contra a fé pública", "Crimes contra a administração pública", "Extinção da punibilidade", "Concurso de crimes", "Lei de Drogas", "Crimes hediondos", "Lei Maria da Penha", "Abuso de autoridade", "Estatuto do Desarmamento", "Organizações criminosas"]],
  ["direito_constitucional", "Direito Constitucional", 0, ["Direitos e garantias fundamentais", "Segurança pública", "Organização do Estado", "Poder Legislativo", "Poder Executivo", "Poder Judiciário", "Controle de constitucionalidade"]],
  ["direito_processual_penal", "Direito Processual Penal", 12, ["Inquérito policial", "Ação penal", "Prisão em flagrante", "Prisão preventiva e temporária", "Provas", "Juiz das garantias"]],
  ["direito_administrativo", "Direito Administrativo", 0, ["Atos administrativos", "Poderes administrativos", "Licitações e contratos", "Agentes públicos", "Improbidade administrativa", "Responsabilidade civil do Estado", "Serviços públicos", "Organização administrativa"]],
  ["informatica", "Informática", 100, ["Segurança da informação", "Redes e internet", "Windows", "Planilhas"]],
  ["raciocinio_logico", "Raciocínio Lógico", 7, ["Proposições e conectivos", "Tabela-verdade", "Equivalências e negações", "Diagramas lógicos", "Análise combinatória", "Probabilidade"]],
  ["legislacao_especial", "Legislação Especial", 0, ["Lei de Execução Penal", "Estatuto da Criança e do Adolescente", "Lei de Tortura", "Juizados Especiais Criminais"]],
  ["direitos_humanos", "Direitos Humanos", 0, ["Declaração Universal", "Pacto de São José", "Regras de Mandela"]],
];
const nomes = new Map(EX.map(([s, n]) => [s, n])), materias = agruparCatalogo(EX.flatMap(([slug, , , a]) => a.flatMap((g, i) => Array.from({ length: 1 + ((i * 5 + a.length) % 6) }, () => ({ discipline_mode: slug, topic_group: g, estimated_minutes: 18 })))), (s) => nomes.get(s), new Map(EX.map(([s, , p]) => [s, p])));
/** A rota real usa o layout enxuto (missao): sem cabeçalho no celular e sem margens. A galeria imita isso. */
const CASCA = "#conteudo:has(.bb){padding:0!important}.mv-pagina:has(.bb)>p{display:none}div:has(>#conteudo .bb)>header,div:has(>#conteudo .bb)>.td-titulo{display:none!important}";
export default async function Page({ searchParams }: { searchParams: Promise<{ busca?: string; vazio?: string }> }) { const { busca, vazio } = await searchParams; return <><style>{CASCA}</style><MateriasPagina materias={vazio ? [] : materias} busca={busca ?? ""} /></>; }
