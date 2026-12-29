import { CARREIRAS, type Carreira } from "@/domain/concursos-busca";

/**
 * O que está escrito nos dois cards da página inicial. Cada folha de prova é um item de Certo ou Errado sobre a carreira, sempre do art. 144 da
 * Constituição, já com a redação da Emenda Constitucional 142, de 3 de dezembro de 2026. Se o art. 144 mudar, é aqui que se revisa.
 */
export interface Folha { id: Carreira; nome: string; href: string; item: string; certo: boolean; porque: string }
const ITENS: Record<Exclude<Carreira, "outras">, [item: string, certo: boolean, porque: string]> = {
  pm: ["Cabem às polícias militares a polícia ostensiva e a preservação da ordem pública.", true, "É o que diz o § 5º do art. 144 da Constituição."],
  pc: ["Cabe às polícias civis apurar também as infrações penais militares.", false, "O § 4º do art. 144 exclui as infrações militares."],
  pf: ["A Polícia Federal apura infrações contra bens, serviços e interesses da União.", true, "Está no § 1º, inciso I, do art. 144."],
  prf: ["A PRF policia somente as rodovias federais.", false, "Desde a EC 142/2026, também ferrovias e hidrovias federais (art. 144, § 2º)."],
  penal: ["Cabe às polícias penais a segurança dos estabelecimentos penais.", true, "Está no § 5º-A do art. 144."],
  gcm: ["Os Municípios podem criar polícias municipais.", true, "Novidade da EC 142/2026: art. 144, § 8º-A."],
  bombeiros: ["Cabe aos bombeiros militares executar atividades de defesa civil.", true, "Está no § 5º do art. 144."],
};
export const FOLHAS: Folha[] = CARREIRAS.flatMap((c) => { if (c.id === "outras") return []; const [item, certo, porque] = ITENS[c.id]; return [{ id: c.id, nome: c.label, href: `/concursos/lista?carreira=${c.id}`, item, certo, porque: porque.replace(/(§|art\.) /g, "$1\u00a0") }]; });

/** Uma página do código por disciplina; o trecho entre asteriscos é o que o marca-texto grifa. */
export interface Pagina { nome: string; href: string; fonte: string; texto: string }
const PAGINAS_: [nome: string, fonte: string, texto: string][] = [
  ["Direito Penal", "Código Penal, art. 1º", "Não há crime sem *lei anterior* que o defina."],
  ["Processual Penal", "CPP, art. 301", "Qualquer do povo *poderá* e as autoridades policiais *deverão* prender em flagrante."],
  ["Direito Constitucional", "Constituição, art. 5º, II", "Ninguém será obrigado a fazer alguma coisa senão *em virtude de lei*."],
  ["Direito Administrativo", "Constituição, art. 37", "*Legalidade*, impessoalidade, moralidade, publicidade e *eficiência*."],
  ["Língua Portuguesa", "Concordância verbal", "*Faz* dois anos que estudo. Indicando tempo, o verbo fica no *singular*."],
  ["Raciocínio Lógico", "Negação da condicional", "A negação de “se P, então Q” é “*P e não Q*”."],
  ["Informática", "Teclas de atalho", "*Ctrl + Z* desfaz a última ação. *Ctrl + Y* refaz."],
  ["Direitos Humanos", "Declaração Universal, art. 1º", "Todos os seres humanos nascem *livres e iguais* em dignidade e em direitos."],
];
export const PAGINAS: Pagina[] = PAGINAS_.map(([nome, fonte, texto]) => ({ nome, fonte: fonte.replace("art. ", "art.\u00a0"), texto, href: `/materias?busca=${encodeURIComponent(nome)}` }));
/** separa o texto em trechos comuns e grifados */
export const trechos = (t: string) => t.split("*").map((s, i) => ({ s, grifo: i % 2 === 1 })).filter((x) => x.s);
