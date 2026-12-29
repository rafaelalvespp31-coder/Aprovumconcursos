import { answer, detectIntent, QUICK_QUESTIONS, type MentorIntent } from "@/domain/mentor/chat";
import { nomeConcurso } from "@/domain/mentor/nome-concurso";
import type { MentorData } from "@/components/mentor/types";

/** O que a experiência mostra, tirado dos dados reais do aluno. Sem dado, diz que falta; nunca preenche. */
export type AcaoId = "conversar" | "desempenho" | "organizar" | "proximo";
export const ACOES: ReadonlyArray<{ id: AcaoId; titulo: string; pergunta?: string }> = [
  { id: "conversar", titulo: "Conversar com meu mentor" },
  { id: "desempenho", titulo: "Analisar meu desempenho", pergunta: "Onde meu desempenho precisa melhorar?" },
  { id: "organizar", titulo: "Organizar meus estudos", pergunta: "Qual é o meu plano de estudo?" },
  { id: "proximo", titulo: "Descobrir meu próximo passo", pergunta: "O que devo estudar hoje?" },
];

const pct = (n: number) => `${String(n).replace(".", ",")}%`;
const horas = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);
const fracos = (d: MentorData) => d.result.topics.filter((t) => t.pct !== null && (t.band === "reforco" || t.band === "consolidacao")).sort((a, b) => a.pct! - b.pct!);

/** Uma linha verdadeira embaixo de cada ação. */
export function linhaDaAcao(id: AcaoId, d: MentorData): string {
  if (id === "conversar") return "Por texto ou por voz";
  if (id === "desempenho") {
    const f = fracos(d)[0]; if (f) return `${f.label} pede reforço: ${pct(f.pct!)}`;
    return d.result.topics.some((t) => t.band === "manutencao") ? "Bem em tudo que já dá para medir" : "Ainda faltam respostas para medir";
  }
  if (id === "organizar") return d.plan ? `${nomeConcurso(d.plan.contest).sigla ?? d.plan.contest}: ${horas(d.plan.weeklyMinutes)} por semana` : d.goal ? `${d.goal.contest}: falta o edital` : "Falta escolher o concurso";
  const r = d.visible.find((v) => v.kind !== "manutencao"); return r ? r.title : d.result.insufficientData ? "Comece o primeiro estudo" : "Nada pendente agora";
}

export interface Item { titulo: string; detalhe: string; href?: string; acao?: string; /** acerto real, para a barra */ valor?: number; faz?: "voz" | "equipe" }
export interface Resposta { intencao: MentorIntent; texto: string[]; itens: Item[] }

const VOZ: Item = { titulo: "Perguntar por voz", detalhe: "O Mentor por voz responde dúvidas de matéria", acao: "Falar", faz: "voz" };
const EQUIPE: Item = { titulo: "Falar com a Equipe APROVUM", detalhe: "Uma pessoa responde pelo chat", acao: "Abrir chat", faz: "equipe" };

/** A resposta vem do motor de sempre (domain/mentor/chat); aqui ela só ganha os caminhos que fazem sentido nesta tela. */
export function responder(pergunta: string, d: MentorData): Resposta {
  const r = answer(pergunta, { result: d.result, visible: d.visible, lessons: d.lessons, plan: d.plan ?? null });
  const acerto = new Map(d.result.topics.filter((t) => t.pct !== null).map((t) => [t.subject ? `${t.subject} — ${t.label}` : t.label, t.pct!]));
  let texto = r.text, itens: Item[] = r.items.map((i) => ({ titulo: i.title, detalhe: i.detail, ...(i.href ? { href: i.href } : {}), ...(i.actionLabel ? { acao: i.actionLabel } : {}), ...((r.intent === "erros" || r.intent === "melhorar") && acerto.has(i.title) ? { valor: acerto.get(i.title)! } : {}) }));
  if (r.intent === "plano") {
    if (d.plan) itens = [...itens.slice(0, 7), { titulo: "Abrir o calendário completo", detalhe: "Meu plano de estudo", href: "/meu-plano-de-estudo", acao: "Abrir" }];
    else if (d.goal) { texto = [`Seu alvo é ${nomeConcurso(d.goal.contest).nome}, mas ainda não tenho o conteúdo programático dele. Envie o edital em Meu concurso e eu monto o plano com as matérias certas.`]; itens = [{ titulo: "Enviar o edital", detalhe: d.goal.contest, href: "/concursos", acao: "Enviar" }]; }
    else { texto = ["Para montar o seu plano eu preciso saber qual é o concurso. Abra Concursos e toque em “Estudar este concurso”."]; itens = [{ titulo: "Escolher meu concurso", detalhe: "O plano nasce do edital dele", href: "/concursos", acao: "Escolher" }]; }
  }
  const pior = r.intent === "erros" || r.intent === "melhorar" ? fracos(d)[0] : undefined;
  if (pior) texto = [`${pior.label} é o que mais pede atenção: ${pct(pior.pct!)} de acerto em ${pior.valid} respostas.`];
  if (r.intent === "erros" || r.intent === "melhorar") itens = [...itens, { titulo: "Ver o desempenho completo", detalhe: "Evolução por matéria", href: "/desempenho", acao: "Abrir" }];
  if (d.result.insufficientData && !itens.length && r.intent !== "saudacao" && r.intent !== "ajuda" && r.intent !== "fallback") itens = [{ titulo: "Começar um estudo", detalhe: "Escolha a matéria e o assunto", href: "/nova-trilha", acao: "Começar" }];
  if (r.intent === "fallback") { texto = ["Dúvida de matéria eu respondo por voz.", "Por texto eu acompanho o seu progresso: o que estudar hoje, o que está pendente, onde você erra mais e quais revisões venceram."]; itens = [VOZ, EQUIPE]; }
  return { intencao: r.intent, texto, itens };
}

/** Próximas perguntas: as que o aluno ainda não fez nesta conversa. */
export const sugestoes = (feitas: readonly string[], n = 4) => { const f = new Set(feitas.map(detectIntent)); return QUICK_QUESTIONS.filter((q) => !f.has(detectIntent(q.text))).slice(0, n); };
