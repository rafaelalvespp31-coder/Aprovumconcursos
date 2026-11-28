import { classificar, deficit, prioridade, urgencia, PESOS_PADRAO, type Nivel, type Pesos } from "./dominio";
import { normalizarJanelas, type Disponibilidade, type JanelaMin } from "./disponibilidade";

/**
 * Distribui as atividades NOS horários reais do aluno (puro e determinístico). O que vai em cada janela vem da prioridade
 * de cada tópico do edital; nenhuma atividade cai fora das janelas, e a IA generativa não participa de cálculo nenhum.
 */
export interface TopicoEntrada {
  disciplina: string;
  topico: string;
  /** Importância da disciplina (0–100) quando conhecida (hoje: participação dela no edital). */
  pesoDisciplina?: number;
  valid: number;
  correct: number;
}
export type TipoAtividade = "teoria" | "questoes" | "revisao" | "simulado" | "erros";
export interface Ocupado { start: number; end: number }
export interface EntradaCronograma {
  /** Hoje, YYYY-MM-DD (Brasília). */
  hoje: string;
  /** Quantos dias à frente gerar (a partir de hoje). */
  dias: number;
  disp: Disponibilidade;
  topicos: TopicoEntrada[];
  diasParaProva: number | null;
  pesos?: Pesos;
  /** Horários já ocupados por atividades do aluno (feitas ou manuais) por dia: o motor não passa por cima. */
  ocupados?: Record<string, Ocupado[]>;
  /** Assuntos cuja teoria o aluno já concluiu ("Disciplina|Assunto"): não voltam como teoria nova, só como questões e revisões. */
  teoriaFeita?: string[];
  /** Ajustes aceitos pelo aluno: assuntos a reforçar (mais prioridade e revisões antecipadas) ou aliviar (manutenção e revisões espaçadas). */
  reforcar?: string[];
  aliviar?: string[];
}
export interface AtividadeGerada {
  day: string;
  startMin: number;
  endMin: number;
  kind: TipoAtividade;
  subject: string;
  topic: string;
  goal: string;
  questions: number;
  reviewStep: number | null;
}
export interface PrioridadeTopico { disciplina: string; topico: string; prioridade: number; nivel: Nivel; provisorio: boolean }
export interface ResultadoCronograma { atividades: AtividadeGerada[]; prioridades: PrioridadeTopico[]; avisos: string[] }

const MIN_POR_QUESTAO = 2.5;
const META_ACERTO = 70;
const REVISOES = [1, 7, 15, 30] as const;
const REVISOES_REFORCO = [1, 3, 7, 15, 30] as const;
const REVISOES_ALIVIO = [3, 14, 30] as const;
const r5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);

export const somaDias = (dia: string, n: number): string => new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
export const diaDaSemana = (dia: string): number => new Date(`${dia}T00:00:00Z`).getUTCDay();

interface Unidade { t: TopicoEntrada; prio: number; nivel: Nivel }

export function gerarCronograma(e: EntradaCronograma): ResultadoCronograma {
  const pesos = e.pesos ?? PESOS_PADRAO;
  const avisos: string[] = [];
  const { ok: janelas } = normalizarJanelas(e.disp.windows);
  if (!janelas.length) return { atividades: [], prioridades: [], avisos: ["Configure a sua disponibilidade semanal para eu montar o cronograma."] };
  if (!e.topicos.length) return { atividades: [], prioridades: [], avisos: ["Não há tópicos de edital para distribuir."] };

  const urg = urgencia(e.diasParaProva);
  const reforcar = new Set(e.reforcar ?? []);
  const aliviar = new Set(e.aliviar ?? []);
  const unidades: Unidade[] = e.topicos.map((t) => {
    const k = `${t.disciplina}|${t.topico}`;
    const d = deficit(t.valid, t.correct);
    const c = classificar(t.valid, t.correct);
    const def = reforcar.has(k) ? Math.min(100, d.valor + 30) : aliviar.has(k) ? Math.round(d.valor * 0.4) : d.valor;
    const nivel: Nivel = aliviar.has(k) && c.nivel !== "critico" ? "avancado" : reforcar.has(k) && (c.nivel === "avancado" || c.nivel === "consolidado") ? "intermediario" : c.nivel;
    return { t, nivel, prio: prioridade({ peso: t.pesoDisciplina, deficit: def, urgencia: urg }, pesos) };
  });
  const prioridades: PrioridadeTopico[] = unidades.map((u) => ({ disciplina: u.t.disciplina, topico: u.t.topico, prioridade: u.prio, nivel: u.nivel, provisorio: u.nivel === "nao_diagnosticado" }));
  const semDiag = unidades.filter((u) => u.nivel === "nao_diagnosticado").length;
  if (semDiag) avisos.push(`${semDiag} de ${unidades.length} assuntos ainda não têm questões suficientes: a prioridade deles é provisória até você responder pelo menos 10 questões de cada.`);
  if (e.topicos.every((t) => t.pesoDisciplina === undefined)) avisos.push("O peso de cada disciplina na prova não está disponível: a prioridade usa só o seu desempenho e a proximidade da prova.");
  const perto = e.diasParaProva !== null && e.diasParaProva >= 0 && e.diasParaProva <= 30;
  if (perto) avisos.push(`Faltam ${e.diasParaProva} dias para a prova: o cronograma trabalha reta final, com simulado semanal e mais questões.`);

  // Rodízio ponderado entre TODAS as disciplinas: cada janela vai para a disciplina com mais "crédito" (peso = prioridade média dos assuntos dela,
  // com piso para as já fortes não sumirem), sem repetir disciplina no mesmo dia enquanto houver outra. Dentro da disciplina, assuntos por prioridade.
  interface FilaDisc { disc: string; topicos: Unidade[]; ptr: number; passe: number; peso: number; credito: number; ultimoDia: string; fix: Unidade[] }
  const porDisc = new Map<string, Unidade[]>();
  for (const u of [...unidades].sort((x, y) => y.prio - x.prio || x.t.topico.localeCompare(y.t.topico, "pt-BR"))) porDisc.set(u.t.disciplina, [...(porDisc.get(u.t.disciplina) ?? []), u]);
  const medias = [...porDisc].map(([disc, us]) => ({ disc, us, m: us.reduce((acc, x) => acc + x.prio, 0) / us.length }));
  const maiorMedia = Math.max(1, ...medias.map((x) => x.m));
  const filas: FilaDisc[] = medias.map((x) => ({ disc: x.disc, topicos: x.us, ptr: 0, passe: 0, peso: Math.max(x.m, maiorMedia * 0.4), credito: 0, ultimoDia: "", fix: [] }));
  const somaPesos = filas.reduce((acc, f) => acc + f.peso, 0);
  const escolher = (usadosHoje: Set<string>): FilaDisc => {
    for (const f of filas) f.credito += f.peso / somaPesos;
    let cand = filas.filter((f) => !usadosHoje.has(f.disc));
    if (!cand.length) cand = filas;
    const f = [...cand].sort((x, y) => y.credito - x.credito || x.ultimoDia.localeCompare(y.ultimoDia) || x.disc.localeCompare(y.disc, "pt-BR"))[0]!;
    f.credito -= 1;
    return f;
  };

  const feitos = new Set(e.teoriaFeita ?? []);
  const horizonte = Array.from({ length: Math.max(1, Math.min(60, e.dias)) }, (_, i) => somaDias(e.hoje, i));
  const minutosDoDia = (dia: string) => janelas.filter((j) => j.weekday === diaDaSemana(dia)).reduce((a, j) => a + (j.end - j.start), 0);
  // dia do simulado (reta final): o de maior carga de cada bloco de 7 dias
  const diaSimulado = new Set<string>();
  if (perto) for (let b = 0; b < horizonte.length; b += 7) {
    const bloco = horizonte.slice(b, b + 7);
    const melhor = [...bloco].sort((x, y) => minutosDoDia(y) - minutosDoDia(x))[0];
    if (melhor && minutosDoDia(melhor) >= 90) diaSimulado.add(melhor);
  }

  const revisoes: Array<{ due: string; u: Unidade; dias: number }> = [];
  const atividades: AtividadeGerada[] = [];

  for (const dia of horizonte) {
    const doDia = janelas.filter((j) => j.weekday === diaDaSemana(dia));
    const ocupados = (e.ocupados?.[dia] ?? []).slice().sort((a, b) => a.start - b.start);
    const capRev = Math.max(1, Math.floor((minutosDoDia(dia) / (e.disp.blockMin + e.disp.breakMin)) * 0.3));
    let revHoje = 0;
    const usadosHoje = new Set<string>();
    let simuladoFeito = !diaSimulado.has(dia);
    for (const j of doDia as JanelaMin[]) {
      let cursor = j.start;
      const livrar = () => { for (const o of ocupados) if (cursor < o.end && cursor + 20 > o.start) cursor = o.end + e.disp.breakMin; };
      const colocar = (dur: number, mk: (inicio: number, fim: number) => AtividadeGerada): boolean => {
        livrar();
        const sobra = j.end - cursor;
        if (sobra < 20) return false;
        let d = Math.min(dur, sobra);
        // não invade um horário ocupado mais à frente
        const prox = ocupados.find((o) => o.start >= cursor && o.start < cursor + d);
        if (prox) d = prox.start - cursor;
        if (d < 20) { cursor = (prox?.end ?? j.end) + e.disp.breakMin; return colocar(dur, mk); }
        d = d >= 25 ? Math.floor(d / 5) * 5 : d;
        const a = mk(cursor, cursor + d);
        atividades.push(a);
        cursor += d + e.disp.breakMin;
        return true;
      };
      if (!simuladoFeito && doDia[0] === j) {
        simuladoFeito = true;
        colocar(Math.min(180, j.end - j.start), (s, f) => ({ day: dia, startMin: s, endMin: f, kind: "simulado", subject: "Todas as disciplinas", topic: "Simulado geral", goal: `Resolver ${Math.round((f - s) / MIN_POR_QUESTAO)} questões no tempo, sem consulta, e corrigir depois.`, questions: Math.round((f - s) / MIN_POR_QUESTAO), reviewStep: null }));
      }
      for (let guarda = 0; guarda < 80 && j.end - cursor >= 20; guarda++) {
        // 1) revisões que vencem hoje (ou atrasadas), dentro do limite
        const rv = revHoje < capRev ? revisoes.findIndex((r) => r.due <= dia) : -1;
        if (rv >= 0) {
          const r = revisoes[rv]!;
          const dur = Math.min(25, e.disp.blockMin);
          if (!colocar(dur, (s, f) => ({ day: dia, startMin: s, endMin: f, kind: "revisao", subject: r.u.t.disciplina, topic: r.u.t.topico, goal: `Revisão D${r.dias}: responda de memória 10 questões de ${r.u.t.topico} antes de reler o material; anote o que errou.`, questions: 10, reviewStep: r.dias }))) break;
          revisoes.splice(rv, 1);
          usadosHoje.add(r.u.t.disciplina);
          revHoje++;
          continue;
        }
        // 2) próxima disciplina do rodízio
        const f = escolher(usadosHoje);
        const antes = { ptr: f.ptr, passe: f.passe };
        const fixado = f.fix.shift();
        let u: Unidade, primeira = false;
        if (fixado) u = fixado;
        else { u = f.topicos[f.ptr]!; primeira = f.passe === 0; f.ptr++; if (f.ptr >= f.topicos.length) { f.ptr = 0; f.passe++; } }
        const desfazer = () => { f.credito += 1; if (fixado) f.fix.unshift(fixado); else { f.ptr = antes.ptr; f.passe = antes.passe; } };
        const precisaTeoria = !fixado && primeira && !feitos.has(`${u.t.disciplina}|${u.t.topico}`) && (!perto || ["critico", "basico", "nao_diagnosticado"].includes(u.nivel)) && !["avancado", "consolidado"].includes(u.nivel);
        const mkQ = (s: number, f2: number): AtividadeGerada => {
          const n = Math.max(5, Math.round((f2 - s) / MIN_POR_QUESTAO));
          const manut = ["avancado", "consolidado"].includes(u.nivel);
          return { day: dia, startMin: s, endMin: f2, kind: "questoes", subject: u.t.disciplina, topic: u.t.topico, goal: manut ? `Manutenção: ${n} questões de ${u.t.topico}; mantenha acima de ${META_ACERTO}% e registre os erros.` : `Resolver ${n} questões de ${u.t.topico}; meta de ${META_ACERTO}% de acertos; registrar cada erro.`, questions: n, reviewStep: null };
        };
        if (precisaTeoria) {
          const ok = colocar(e.disp.blockMin, (s, f2) => ({ day: dia, startMin: s, endMin: f2, kind: "teoria", subject: u.t.disciplina, topic: u.t.topico, goal: `Estudar ${u.t.topico}: assistir à aula correspondente, ler o resumo e anotar 3 pontos-chave.`, questions: 0, reviewStep: null }));
          if (!ok) { desfazer(); break; }
          f.fix.push(u); // questões de fixação desse assunto entram na próxima vez da disciplina (prática espaçada, outra matéria entre uma e outra)
          const k = `${u.t.disciplina}|${u.t.topico}`;
          (reforcar.has(k) ? REVISOES_REFORCO : aliviar.has(k) ? REVISOES_ALIVIO : REVISOES).forEach((d) => { const due = somaDias(dia, d); if (due <= horizonte[horizonte.length - 1]!) revisoes.push({ due, u, dias: d }); });
        } else if (!colocar(r5(e.disp.blockMin * 0.6), mkQ)) { desfazer(); break; }
        usadosHoje.add(f.disc);
        f.ultimoDia = dia;
      }
    }
  }
  const total = atividades.reduce((a, x) => a + (x.endMin - x.startMin), 0);
  if (!atividades.length) avisos.push("Não consegui encaixar atividades nas janelas informadas.");
  else avisos.push(`${atividades.length} atividades em ${horizonte.length} dias (${Math.round(total / 6) / 10}h líquidas), todas dentro dos seus horários.`);
  return { atividades, prioridades, avisos };
}
