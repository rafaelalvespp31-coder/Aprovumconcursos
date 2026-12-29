import { nomeConcurso } from "@/domain/mentor/nome-concurso";
import type { MentorData } from "@/components/mentor/types";
import type { RecommendationKind } from "@/domain/mentor/engine";
import type { Item } from "./leitura";

/**
 * As oito portas da esfera. Cada uma mostra o que já existe sobre o aluno e leva à tela real do app. Quando falta dado, a porta abre do
 * mesmo jeito e diz o que fazer para ele existir; nunca preenche com exemplo.
 */
export type RecursoId = "conversar" | "plano" | "questoes" | "revisao" | "desempenho" | "planejamento" | "objetivos" | "dicas";
export interface Recurso { id: RecursoId; /** rótulo em até duas linhas */ titulo: string; /** o que a pessoa encontra, para leitores de tela */ sobre: string }
/** Em sentido horário, a partir do alto. */
export const RECURSOS: readonly Recurso[] = [
  { id: "conversar", titulo: "Conversar com o Mentor", sobre: "Perguntas por texto ou por voz" },
  { id: "plano", titulo: "Meu plano de estudos", sobre: "Concurso, matérias e o dia de hoje" },
  { id: "questoes", titulo: "Questões recomendadas", sobre: "Onde praticar agora, pelo seu desempenho" },
  { id: "revisao", titulo: "Revisão inteligente", sobre: "Revisões vencidas, na ordem de prioridade" },
  { id: "desempenho", titulo: "Meu desempenho", sobre: "Acertos, respostas e assuntos difíceis" },
  { id: "planejamento", titulo: "Planejamento", sobre: "Cronograma e horários da semana" },
  { id: "objetivos", titulo: "Meus objetivos", sobre: "O concurso que você quer e o seu progresso" },
  { id: "dicas", titulo: "Dicas do Mentor", sobre: "Orientações tiradas dos seus dados" },
];

/** Um número de verdade, com o que ele significa. */
export interface Fato { valor: string; rotulo: string }
export interface Painel { titulo: string; texto?: string; fatos: Fato[]; itens: Item[]; /** a tela completa */ abrir: { rotulo: string; href: string } }

const pct = (n: number) => `${String(n).replace(".", ",")}%`, plural = (n: number, um: string, mais: string) => (n === 1 ? um : mais);
const horas = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);
const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"] as const;
const medidos = (d: MentorData) => d.result.topics.filter((t) => t.pct !== null && t.band !== "amostra_insuficiente" && t.band !== "sem_dados");
const rec = (d: MentorData, ...k: RecommendationKind[]): Item[] => { const v = new Set<string>(k); return d.result.all.filter((r) => v.has(r.kind)).map((r) => ({ titulo: r.explanation, detalhe: r.reason, href: r.href, acao: r.actionLabel })); };
/** Total de respostas válidas e acerto geral; nulo quando ainda não há resposta nenhuma. */
export function geral(d: MentorData): { respondidas: number; acerto: number | null } {
  const respondidas = d.result.topics.reduce((s, t) => s + t.valid, 0), certas = d.result.topics.reduce((s, t) => s + t.correct, 0); return { respondidas, acerto: respondidas ? Math.round((certas / respondidas) * 100) : null };
}
/** Revisões vencidas agora: o selo no botão. */
export const vencidas = (d: MentorData) => d.result.all.filter((r) => r.kind === "revisao_vencida").length;

const ESCOLHER: Item = { titulo: "Escolher meu concurso", detalhe: "O plano nasce do edital dele", href: "/concursos", acao: "Escolher" };
const COMECAR: Item = { titulo: "Começar um estudo", detalhe: "Escolha a matéria e o assunto", href: "/nova-trilha", acao: "Começar" };
const alvo = (d: MentorData) => d.plan?.contest ?? d.goal?.contest ?? null;

export function painel(id: Exclude<RecursoId, "conversar">, d: MentorData, /** dia da semana, 0 = domingo */ hoje: number): Painel {
  const c = alvo(d), g = geral(d), feitas = d.result.completedLessons.length;
  if (id === "plano") {
    const p = d.plan, dia = p?.days.find((x) => x.weekday === hoje);
    if (!p) return { titulo: "Meu plano de estudos", texto: c ? `Seu alvo é ${nomeConcurso(c).nome}. Falta o edital para eu montar o plano com as matérias certas.` : "Para montar o seu plano, preciso saber qual é o concurso.", fatos: [], itens: [c ? { titulo: "Enviar o edital", detalhe: c, href: "/concursos", acao: "Enviar" } : ESCOLHER], abrir: { rotulo: "Abrir meu plano", href: "/meu-plano-de-estudo" } };
    const materias = [...new Set(p.days.flatMap((x) => x.blocks.map((b) => b.subject)))];
    return {
      titulo: nomeConcurso(p.contest).nome, ...(materias.length ? { texto: `Matérias do plano: ${materias.slice(0, 6).join(", ")}${materias.length > 6 ? ` e mais ${materias.length - 6}` : ""}.` } : {}),
      fatos: [...(p.daysToExam !== null && p.daysToExam >= 0 ? [{ valor: String(p.daysToExam), rotulo: plural(p.daysToExam, "dia para a prova", "dias para a prova") }] : []), { valor: horas(p.weeklyMinutes), rotulo: "por semana" }, { valor: String(p.weeklyQuestions), rotulo: "questões por semana" }],
      itens: dia ? dia.blocks.map((b) => ({ titulo: b.subject, detalhe: `Hoje, ${horas(b.minutes)}. ${b.detail}` })) : [{ titulo: "Hoje é dia de descanso no plano", detalhe: "Se quiser adiantar, abra o dia completo" }], abrir: { rotulo: "Abrir meu dia de estudo", href: "/meu-plano-de-estudo" },
    };
  }
  if (id === "questoes") {
    const fracos = medidos(d).filter((t) => t.band !== "manutencao").sort((a, b) => a.pct! - b.pct!).slice(0, 4), outros = rec(d, "questoes_pendentes", "caderno_pendente", "praticar_mais").slice(0, 4);
    const itens: Item[] = [...fracos.map((t) => ({ titulo: t.subject ? `${t.subject} — ${t.label}` : t.label, detalhe: `${pct(t.pct!)} de acerto em ${t.valid} respostas`, valor: t.pct!, href: t.href, acao: "Praticar" })), ...outros];
    return { titulo: "Questões recomendadas", texto: fracos.length ? "Comece pelos assuntos em que você mais erra." : itens.length ? "Ainda faltam respostas para medir seus erros. Enquanto isso, continue de onde parou." : "Ainda não há respostas suas para eu recomendar. Monte um caderno e eu passo a acompanhar.", fatos: [], itens: itens.length ? itens : [{ titulo: "Montar um caderno de questões", detalhe: "Escolha banca, matéria e assunto", href: "/questoes/cadernos/novo", acao: "Montar" }], abrir: { rotulo: "Abrir questões", href: "/questoes" } };
  }
  if (id === "revisao") {
    const itens = rec(d, "revisao_vencida"), n = itens.length;
    return { titulo: "Revisão inteligente", texto: n ? `${n} ${plural(n, "revisão venceu", "revisões venceram")}. O intervalo cresce quando você acerta e encurta quando erra.` : feitas ? "Nenhuma revisão vencida agora." : "As revisões aparecem aqui depois que você concluir a primeira aula.", fatos: [], itens: n ? itens : feitas ? [] : d.result.insufficientData ? [COMECAR] : [], abrir: { rotulo: "Abrir revisões", href: "/revisoes" } };
  }
  if (id === "desempenho") {
    const m = medidos(d).sort((a, b) => a.pct! - b.pct!);
    return { titulo: "Meu desempenho", texto: g.acerto === null ? "Ainda não há respostas suas para medir. Responda às primeiras questões e os números aparecem aqui." : m.length ? "Do assunto mais difícil para o mais firme:" : "Ainda são poucas respostas por assunto para dar um diagnóstico.", fatos: g.acerto === null ? [] : [{ valor: pct(g.acerto), rotulo: "de acerto" }, { valor: String(g.respondidas), rotulo: plural(g.respondidas, "questão respondida", "questões respondidas") }, { valor: String(feitas), rotulo: plural(feitas, "aula concluída", "aulas concluídas") }], itens: m.slice(0, 6).map((t) => ({ titulo: t.subject ? `${t.subject} — ${t.label}` : t.label, detalhe: `${pct(t.pct!)} em ${t.valid} respostas`, valor: t.pct! })), abrir: { rotulo: "Ver evolução completa", href: "/desempenho" } };
  }
  if (id === "planejamento") {
    const p = d.plan; return { titulo: "Planejamento", texto: p ? "Sua semana, dia a dia:" : "Defina os horários em que você pode estudar e o cronograma se organiza em volta deles.", fatos: [], itens: [...(p?.days.map((x) => ({ titulo: DIAS[x.weekday] ?? x.label, detalhe: `${x.theme}, ${horas(x.minutes)}` })) ?? []), { titulo: "Mudar meus horários", detalhe: "Dias e tempo disponíveis para estudar", href: "/meu-plano-de-estudo/disponibilidade", acao: "Mudar" }], abrir: { rotulo: "Abrir cronograma", href: "/meu-plano-de-estudo/cronograma" } };
  }
  if (id === "objetivos") {
    const total = d.lessons.length; return { titulo: c ? nomeConcurso(c).nome : "Meus objetivos", texto: c ? "Este é o concurso que você escolheu." : "Você ainda não escolheu um concurso.", fatos: [...(d.plan?.daysToExam != null && d.plan.daysToExam >= 0 ? [{ valor: String(d.plan.daysToExam), rotulo: plural(d.plan.daysToExam, "dia para a prova", "dias para a prova") }] : []), ...(total ? [{ valor: `${feitas}/${total}`, rotulo: "aulas concluídas" }] : []), ...(g.acerto !== null ? [{ valor: pct(g.acerto), rotulo: "de acerto geral" }] : [])], itens: c ? [{ titulo: "Trocar de concurso", detalhe: "O plano é refeito para o novo edital", href: "/concursos", acao: "Trocar" }] : [ESCOLHER], abrir: c ? { rotulo: "Ver meu progresso", href: "/desempenho" } : { rotulo: "Ver concursos", href: "/concursos" } };
  }
  const itens = d.visible.map((r) => ({ titulo: r.explanation, detalhe: r.reason, href: r.href, acao: r.actionLabel }));
  return { titulo: "Dicas do Mentor", texto: itens.length ? "Cada dica vem de um dado seu, escrito embaixo dela." : d.result.allDone ? "Você está em dia. Nada pendente agora." : "Ainda não tenho dados seus para dar uma dica. Comece um estudo e eu passo a acompanhar.", fatos: [], itens: itens.length || d.result.allDone ? itens : [COMECAR], abrir: { rotulo: "Abrir meus estudos", href: "/trilhas" } };
}

/** Medidas da roda de vidro, em px: diâmetro, raio da esfera no centro, raio do furo em volta dela, raio onde ficam os itens e tamanho da lente. */
export interface Roda { d: number; esfera: number; furo: number; itens: number; lente: number; /** placas: raio de dentro, de fora e o vão entre elas */ r0: number; r1: number; vao: number; /** largura do rótulo e tamanho da letra */ l: number; letra: number; icone: number }
/** A maior roda que cabe na área livre. Tudo dentro dela é proporção do diâmetro, então nada se sobrepõe em tela nenhuma. */
export function medirRoda(largura: number, altura: number): Roda {
  const d = Math.max(264, Math.min(largura - 14, altura, 600)), f = (v: number) => Math.round(d * v); return { d: Math.round(d), esfera: f(0.172), furo: f(0.200), itens: f(0.331), lente: f(0.082), r0: f(0.206), r1: f(0.452), vao: f(0.017), l: f(0.225), letra: Math.round(Math.max(10.4, Math.min(16.5, d * 0.0326)) * 10) / 10, icone: f(d > 460 ? 0.052 : 0.058) };
}
/** Contorno de uma placa: um oitavo de anel com vão paralelo e cantos arredondados. Ângulo 0 no alto, sentido horário; origem no centro da roda, deslocada por `o`. */
export function placa(i: number, r0: number, r1: number, vao: number, canto: number, n = RECURSOS.length, o = 0) {
  const meio = (i / n) * Math.PI * 2, meia = Math.PI / n, a = (r: number) => meia - Math.asin(vao / 2 / r), p = (r: number, g: number) => `${(o + r * Math.sin(meio + g)).toFixed(2)} ${(o - r * Math.cos(meio + g)).toFixed(2)}`;
  const A = a(r1), B = a(r0), ca = canto / r1, cb = (canto * 0.7) / r0, k0 = canto * 0.7;
  return `M${p(r1, -A + ca)}A${r1} ${r1} 0 0 1 ${p(r1, A - ca)}Q${p(r1, A)} ${p(r1 - canto, a(r1 - canto))}L${p(r0 + k0, a(r0 + k0))}Q${p(r0, B)} ${p(r0, B - cb)}A${r0} ${r0} 0 0 0 ${p(r0, -B + cb)}Q${p(r0, -B)} ${p(r0 + k0, -a(r0 + k0))}L${p(r1 - canto, -a(r1 - canto))}Q${p(r1, -A)} ${p(r1, -A + ca)}Z`;
}
/** Centro de cada item, a partir do centro da roda, em sentido horário desde o alto. */
export const itensDaRoda = (r: number, n = RECURSOS.length) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return { x: Math.round(r * Math.cos(a)), y: Math.round(r * Math.sin(a)) }; });
