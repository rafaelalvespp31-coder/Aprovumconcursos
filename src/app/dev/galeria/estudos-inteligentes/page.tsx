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
      <div className="ip-pagina"><ul className="ip-tl">{lista.map((a, i) => <CartaoAtividade key={a.id} a={a} aberta={i === 0} indice={i} />)}</ul></div>
      <GerarPlano />
      <FormDisponibilidade inicial={{ windows: [{ weekday: 1, start: "19:00", end: "22:00" }, { weekday: 2, start: "19:00", end: "21:00" }, { weekday: 4, start: "18:00", end: "22:00" }, { weekday: 6, start: "08:00", end: "12:00" }], blockMin: 50, breakMin: 10 }} />
    </div>
  );
}
