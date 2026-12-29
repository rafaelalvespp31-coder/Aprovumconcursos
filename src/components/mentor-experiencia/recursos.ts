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

export interface Lugar { x: number; y: number }
/**
 * Onde cada botão pousa, em px a partir do centro da esfera (centro do botão com o rótulo). Não é um círculo encolhido: em pé, a elipse usa
 * a altura que sobra e os de cima e de baixo se abrem para os rótulos não se tocarem; com pouca altura (celular deitado), viram dois arcos,
 * um de cada lado da esfera.
 */
export function lugares(largura: number, altura: number, r: number, /** diâmetro do botão */ b: number, /** largura do rótulo */ l: number, /** altura do rótulo */ hl: number): Lugar[] {
  const h = b + hl, lim = largura / 2 - l / 2 - 8, ryMax = altura / 2 - h / 2, emPe = ryMax >= Math.max(r + h / 2 + 8, h * 1.35);
  let p: number[][];
  if (emPe) {
    const rx = Math.min(lim, Math.max(r + b / 2 + 26, r * (largura > 900 ? 2.5 : 1.9))), ry = Math.min(ryMax, Math.max(r + h / 2 + 22, h * 1.72)), dx = Math.min(rx, Math.max(rx * 0.86, l + 6)), dy = Math.min(ry - h * 0.42, Math.max(h + 10, ry * 0.6));
    p = [[0, -ry], [dx, -dy], [rx, 0], [dx, dy], [0, ry], [-dx, dy], [-rx, 0], [-dx, -dy]];
  } else {
    const b2 = lim, a = Math.min(b2 - l - 8, Math.max(r + l / 2 + 16, b2 * 0.52)), y = Math.min(ryMax, h / 2 + 4); p = [[a, -y], [b2, -y], [b2, y], [a, y], [-a, y], [-b2, y], [-b2, -y], [-a, -y]];
  }
  return p.map(([x, y]) => ({ x: Math.round(x!), y: Math.round(y!) }));
}
