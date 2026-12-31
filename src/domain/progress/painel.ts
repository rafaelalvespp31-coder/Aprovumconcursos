import type { Bucket, PerformanceSummary } from "./performance";

/**
 * O painel do Desempenho: o que cada chave mostra e onde ficam as barras. Puro e determinístico (testado).
 * Nada é estimado: o vidro enche na proporção real de acertos.
 */
export const VISTAS = [
  { id: "agora", nome: "Agora", modos: [{ id: "hoje", nome: "O que sei hoje" }, { id: "tudo", nome: "Todas as tentativas" }] },
  { id: "ritmo", nome: "Ritmo", modos: [{ id: "30", nome: "30 dias" }, { id: "7", nome: "7 dias" }] },
  { id: "conteudo", nome: "Conteúdo", modos: [{ id: "materia", nome: "Matérias" }, { id: "assunto", nome: "Assuntos" }] },
  { id: "prova", nome: "Prova", modos: [{ id: "nivel", nome: "Dificuldade" }, { id: "banca", nome: "Bancas" }] },
] as const;
export type Vista = (typeof VISTAS)[number]["id"];
export type Modo = (typeof VISTAS)[number]["modos"][number]["id"];
export interface Dia { day: string; correct: number; wrong: number }
/** Uma leitura do painel: o número de vidro e as palavras que o explicam. */
export interface Leitura { id: string; numero: string; titulo: string; apoio: string; certas: number; total: number; href?: string }
export interface Quadro { /** leitura do conjunto; null quando só há itens */ geral: Leitura | null; itens: Leitura[]; /** altura das barras: por quantidade (dias) ou cheia (proporção) */ porQuantidade: boolean; vazio: string }

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
export const porcento = (c: number, t: number) => (t ? `${Math.round((c / t) * 100)}%` : "0");
const dataLonga = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "long", timeZone: "UTC" });
const doBalde = (b: Bucket, href?: string): Leitura => ({ id: b.key, numero: porcento(b.currentCorrect, b.questions), titulo: b.label, apoio: `${b.currentCorrect} de ${plural(b.questions, "questão certa", "questões certas")} na última tentativa`, certas: b.currentCorrect, total: b.questions, ...(href ? { href } : {}) });

export function quadroDe(s: PerformanceSummary, daily: Dia[], modo: Modo): Quadro {
  const q = (geral: Leitura | null, itens: Leitura[], vazio = "", porQuantidade = false): Quadro => ({ geral, itens, vazio, porQuantidade });
  switch (modo) {
    case "hoje": { const c = Math.round((s.currentAccuracy ?? 0) * s.questions); return q({ id: "hoje", numero: porcento(c, s.questions), titulo: `${c.toLocaleString("pt-BR")} de ${plural(s.questions, "questão certa", "questões certas")}`, apoio: "Vale a última tentativa de cada questão: é o que você sabe hoje.", certas: c, total: s.questions }, []); }
    case "tudo": { const c = Math.round((s.activityAccuracy ?? 0) * s.attempts); return q({ id: "tudo", numero: porcento(c, s.attempts), titulo: `${c.toLocaleString("pt-BR")} de ${plural(s.attempts, "tentativa certa", "tentativas certas")}`, apoio: "Conta tudo o que você já respondeu, inclusive as repetidas.", certas: c, total: s.attempts }, []); }
    case "30": case "7": {
      const ds = daily.slice(-Number(modo)), certas = ds.reduce((n, d) => n + d.correct, 0), total = ds.reduce((n, d) => n + d.correct + d.wrong, 0), com = ds.filter((d) => d.correct + d.wrong > 0).length;
      return q({ id: "periodo", numero: String(total), titulo: `${plural(total, "resposta", "respostas")} em ${modo} dias`, apoio: total ? `Você respondeu em ${plural(com, "dia", "dias")}. Deslize nas barras para ver cada um.` : "Nenhuma resposta neste período.", certas, total },
        ds.map((d) => { const t = d.correct + d.wrong; return { id: d.day, numero: String(t), titulo: dataLonga(d.day), apoio: t ? `${plural(d.correct, "certa", "certas")} e ${plural(d.wrong, "errada", "erradas")}` : "Nenhuma resposta neste dia", certas: d.correct, total: t }; }), "", true);
    }
    case "materia": return q(null, s.bySubject.map((b) => doBalde(b, `/questoes?materia=${b.key}`)), "Nenhuma matéria com respostas ainda.");
    case "assunto": return q(null, s.byTopic.map((b) => doBalde(b, `/questoes?assunto=${encodeURIComponent(b.label)}`)), "Um assunto aparece aqui a partir de 2 questões respondidas.");
    case "nivel": return q(null, s.byDifficulty.map((b) => doBalde(b, `/questoes?dificuldade=${b.key}`)), "Nenhum nível com respostas ainda.");
    case "banca": return q(null, s.byBoard.map((b) => doBalde(b)), "Nenhuma banca com respostas ainda.");
  }
}

export interface Barras { /** início e largura de cada barra em px */ x: number; largura: number; passo: number; /** primeira barra mostrada e quantas */ de: number; n: number }
/** Onde ficam as barras em `w` px; com itens demais, mostra a janela em volta do escolhido. */
export function barrasEm(w: number, n: number, foco = 0): Barras {
  const util = Math.min(w - 40, 760); if (n <= 0 || util <= 0) return { x: 20, largura: 0, passo: 1, de: 0, n: 0 };
  const cabe = Math.min(n, Math.max(1, Math.floor(util / 11))), passo = Math.min(util / cabe, 84), largura = Math.max(7, passo * (cabe > 14 ? 0.74 : 0.7));
  return { x: (w - passo * cabe) / 2 + (passo - largura) / 2, largura, passo, de: Math.max(0, Math.min(n - cabe, Math.round(foco - cabe / 2))), n: cabe };
}
/** Altura (0 a 1) da barra: por quantidade nos dias; cheia quando o que importa é a proporção. Dia com resposta nunca some. */
export const alturaDe = (total: number, maximo: number, porQuantidade: boolean) => (total <= 0 ? 0 : porQuantidade ? Math.max(0.12, total / Math.max(1, maximo)) : 1);
/** Quanto do vidro fica cheio (0 a 1): exatamente a proporção de certas. */
export const nivelDe = (certas: number, total: number) => (total > 0 ? Math.max(0, Math.min(1, certas / total)) : 0);
