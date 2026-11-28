"use client";

import { MentorPlanoMini } from "./mentor-plano-mini";
import { ExcluirPlano } from "./excluir-plano";
import Link from "next/link";
import { ArrowRight, Target } from "lucide-react";
import type { StudyPlan } from "@/domain/mentor/plan";

const BRANCO = { color: "#fff", WebkitTextFillColor: "#fff" } as const;
const DIM = { color: "rgba(255,255,255,.7)", WebkitTextFillColor: "rgba(255,255,255,.7)" } as const;

/**
 * "Meu plano" do Mentor: mostra SÓ o plano do concurso que o aluno escolheu no card Concursos da Central
 * ("Estudar este concurso"). Não há lista de editais aqui: trocar de concurso é pelo card Concursos.
 */
export function MentorGoalPlan({ goal, plan, onChange, base = "", onNavigate }: { base?: string; onNavigate?: () => void; goal: { contest: string; semEdital?: boolean } | null; plan: StudyPlan | null; name?: string | null; onChange: (goal: { contest: string; semEdital?: boolean } | null, plan: StudyPlan | null) => void }) {
  if (!goal) {
    return (
      <div className="flex flex-col gap-3" data-testid="mentor-objetivo">
        <div className="rounded-2xl border border-white/12 bg-[#111] p-4" data-testid="mentor-sem-concurso">
          <span className="mb-2 grid size-10 place-items-center rounded-xl bg-[#E10600]/15 text-[#ff5a52]"><Target className="h-5 w-5" aria-hidden /></span>
          <p className="text-[14px] font-extrabold leading-snug" style={BRANCO}>Você ainda não escolheu seu concurso.</p>
          <p className="mt-1 text-[12.5px] leading-snug" style={DIM}>Abra o card Concursos na tela inicial e toque em “Estudar este concurso”. O plano dele aparece aqui.</p>
          <Link href={`${base}/painel`} onClick={onNavigate} className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#E10600] px-4 text-[14px] font-extrabold" style={BRANCO}>
            Escolher em Concursos <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-3" data-testid="mentor-objetivo">
      <div className="rounded-2xl rounded-tl-sm bg-[#111] p-3.5 text-white">
        <p className="text-[11px] font-bold uppercase tracking-wider" style={DIM}>Seu concurso</p>
        <p className="mt-0.5 text-[15px] font-extrabold leading-snug" style={BRANCO}>{goal.contest}</p>
      </div>

      {plan && <MentorPlanoMini plan={plan} base={base} onNavigate={onNavigate} />}
      {!plan && goal.semEdital && (
        <div className="rounded-xl border border-white/15 bg-white/5 p-3" data-testid="mentor-sem-edital">
          <p className="text-[13px] font-bold" style={BRANCO}>Ainda não tenho o conteúdo programático de {goal.contest}.</p>
          <p className="mt-0.5 text-[12px]" style={DIM}>Envie o edital (PDF) em Meu concurso e eu monto o plano com as matérias dele, sem usar as de outro concurso.</p>
          <Link href={`${base}/concursos`} onClick={onNavigate} className="mt-2 inline-flex min-h-10 items-center rounded-lg bg-[#E10600] px-3.5 text-[13px] font-extrabold" style={BRANCO}>Enviar o edital</Link>
        </div>
      )}
      {!plan && !goal.semEdital && <p className="text-[12.5px]" style={DIM}>Não consegui montar o plano agora. Tente de novo em instantes.</p>}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
        <Link href={`${base}/painel`} onClick={onNavigate} className="inline-flex min-h-9 w-fit items-center gap-1.5 text-[12px] font-semibold underline-offset-2 hover:underline" style={DIM}>
          Escolher outro concurso
        </Link>
        <ExcluirPlano tema="escuro" onDone={() => onChange(null, null)} />
      </div>
    </div>
  );
}
