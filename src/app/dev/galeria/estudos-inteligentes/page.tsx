import "@/components/inteligencia/plano.css";
import { NavInteligencia } from "@/components/inteligencia/nav";
import { FormDisponibilidade } from "@/components/inteligencia/form-disponibilidade";
import { CartaoAtividade } from "@/components/inteligencia/cartao-atividade";
import { GerarPlano } from "@/components/inteligencia/gerar-plano";
import type { Atividade } from "@/server/services/inteligencia";

export const metadata = { title: "Galeria: Inteligência de Estudos" };

const base: Atividade = { id: "00000000-0000-4000-8000-000000000001", day: "2026-12-07", startMin: 1140, endMin: 1190, kind: "teoria", subject: "Direito Penal", topic: "Princípios do Direito Penal", goal: "Estudar Princípios do Direito Penal: assistir à aula correspondente, ler o resumo e anotar 3 pontos-chave.", questions: 0 } as never;
const lista: Atividade[] = [
  { ...base },
  { ...base, id: "00000000-0000-4000-8000-000000000002", startMin: 1200, endMin: 1230, kind: "questoes", topic: "Princípios do Direito Penal", goal: "Resolver 12 questões de Princípios do Direito Penal; meta de 70% de acertos; registrar cada erro.", questions: 12, status: "em_andamento" },
  { ...base, id: "00000000-0000-4000-8000-000000000003", startMin: 1240, endMin: 1265, kind: "revisao", subject: "Português", topic: "Crase", goal: "Revisão D7: responda de memória 10 questões de Crase antes de reler o material; anote o que errou.", questions: 10, status: "concluido", actualMin: 24, correct: 8 },
].map((a) => ({ ...{ status: "pendente", startedAt: null, actualMin: null, correct: null, manual: false, reviewStep: null }, ...a })) as Atividade[];

/** Galeria (dados de exemplo): telas do módulo Meu plano de estudos para revisão visual. */
export default function Page() {
  return (
    <div className="ip">
      <NavInteligencia />
      <div className="ip-pagina"><section className="ip-hero"><div className="ip-anel" role="img" aria-label="Progresso do dia: 50%"><svg viewBox="0 0 120 120" aria-hidden><defs><linearGradient id="ip-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a5a" /><stop offset="1" stopColor="#ff3b46" /></linearGradient></defs><circle className="t" cx="60" cy="60" r="50" pathLength={100} /><circle className="v" cx="60" cy="60" r="50" pathLength={100} strokeDasharray="50 100" /></svg><b>50<small>%</small></b></div><div className="ip-hero-t"><p className="k">Hoje</p><h1>Meu dia de estudos</h1><p>50 min de 1h40 estudados</p><span className="ip-pilula">PC MG · plano v1</span></div></section><ul className="ip-tl">{lista.map((a, i) => <CartaoAtividade key={a.id} a={a} aberta={i === 0} indice={i} />)}</ul></div>
      <GerarPlano />
      <FormDisponibilidade inicial={{ windows: [{ weekday: 1, start: "19:00", end: "22:00" }, { weekday: 2, start: "19:00", end: "21:00" }, { weekday: 4, start: "18:00", end: "22:00" }, { weekday: 6, start: "08:00", end: "12:00" }], blockMin: 50, breakMin: 10 }} />
    </div>
  );
}
