import Link from "next/link";
import { requireUser } from "@/server/auth";
import { atividadesDoPeriodo, resumoDoPlano, sugestoesPendentes } from "@/server/services/inteligencia";
import { brDay } from "@/domain/plans/limits";
import { diaDaSemana, somaDias } from "@/domain/inteligencia/agendador";
import { DIAS } from "@/domain/inteligencia/disponibilidade";
import { fmtMin, NavInteligencia, ROTULO_TIPO } from "@/components/inteligencia/nav";
import { GerarPlano } from "@/components/inteligencia/gerar-plano";
import { SugestaoCard } from "@/components/inteligencia/sugestao";

export const metadata = { title: "Cronograma semanal" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { pendente: "Pendente", em_andamento: "Em andamento", concluido: "Concluído", reprogramado: "Reprogramado" };

export default async function CronogramaPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const user = await requireUser("/meu-plano-de-estudo/cronograma");
  const sp = await searchParams;
  const off = Math.max(-8, Math.min(8, Number.parseInt(sp.s ?? "0", 10) || 0));
  const hoje = brDay().day;
  const segunda = somaDias(hoje, -((diaDaSemana(hoje) + 6) % 7) + off * 7);
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(segunda, i));
  const [plano, lista, sugestoes] = await Promise.all([resumoDoPlano(user.id), atividadesDoPeriodo(user.id, dias[0]!, dias[6]!), sugestoesPendentes(user.id).catch(() => [])]);
  const fmtDia = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  return (
    <div className="mx-auto max-w-2xl">
      <NavInteligencia ativa="semana" />
      <h1 className="text-[22px] font-extrabold">Cronograma semanal</h1>
      {!plano ? (
        <div className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-5" data-testid="cron-sem-plano">
          <p className="text-[15px] font-extrabold">Ainda não há cronograma.</p>
          <p className="mb-3 mt-1 text-[13px] text-[#52525B]">Informe sua <Link href="/meu-plano-de-estudo/disponibilidade" className="font-bold underline">disponibilidade</Link> e gere o cronograma do seu concurso.</p>
          <GerarPlano />
        </div>
      ) : (
        <>
          {sugestoes.length > 0 && <div className="my-3 flex flex-col gap-3">{sugestoes.map((x) => <SugestaoCard key={x.chave} s={x} />)}</div>}
          <div className="mb-3 mt-2 flex items-center justify-between gap-2">
            <Link href={`?s=${off - 1}`} className="inline-flex min-h-11 items-center rounded-xl border border-[#D4D4D8] px-4 text-[14px] font-bold" aria-label="Semana anterior">← Anterior</Link>
            <p className="text-center text-[13px] font-bold">{fmtDia(dias[0]!)} a {fmtDia(dias[6]!)}{off === 0 ? " (esta semana)" : ""}</p>
            <Link href={`?s=${off + 1}`} className="inline-flex min-h-11 items-center rounded-xl border border-[#D4D4D8] px-4 text-[14px] font-bold" aria-label="Próxima semana">Próxima →</Link>
          </div>
          <div className="flex flex-col gap-3">
            {dias.map((d) => {
              const doDia = lista.filter((a) => a.day === d);
              const ehHoje = d === hoje;
              return (
                <section key={d} className={`rounded-2xl border bg-white p-3.5 ${ehHoje ? "border-[#E10600]" : "border-[#E4E4E7]"}`} aria-label={`${DIAS[diaDaSemana(d)]} ${fmtDia(d)}`}>
                  <h2 className="flex items-center justify-between text-[14px] font-extrabold">{DIAS[diaDaSemana(d)]} <span className="text-[12px] font-semibold text-[#71717A]">{fmtDia(d)}{ehHoje ? " · hoje" : ""}</span></h2>
                  {doDia.length === 0 ? <p className="mt-1 text-[12.5px] text-[#71717A]">Descanso</p> : (
                    <ul className="mt-2 flex flex-col gap-2">
                      {doDia.map((a) => (
                        <li key={a.id} className="flex gap-3 rounded-xl bg-[#FAFAFA] p-2.5" data-status={a.status}>
                          <span className="w-[86px] shrink-0 text-[12px] font-bold tabular-nums text-[#52525B]">{fmtMin(a.startMin)}–{fmtMin(a.endMin)}</span>
                          <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-extrabold">{a.topic}</span><span className="block text-[12px] text-[#71717A]">{a.subject} · {ROTULO_TIPO[a.kind]}{a.questions ? ` · ${a.questions} questões` : ""}</span></span>
                          <span className={`self-start text-[11px] font-bold ${a.status === "concluido" ? "text-green-700" : a.status === "em_andamento" ? "text-[#E10600]" : d < hoje && a.status === "pendente" ? "text-[#C40500]" : "text-[#71717A]"}`}>{d < hoje && a.status === "pendente" ? "Atrasado" : STATUS[a.status]}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
          <div className="mt-5 rounded-2xl border border-[#E4E4E7] bg-white p-4">
            <p className="mb-2 text-[13px] text-[#52525B]">Mudou sua rotina ou terminou semanas de estudo? Refaço o cronograma mantendo o que você já fez e o que definiu à mão. As versões antigas ficam guardadas.</p>
            <GerarPlano rotulo="Refazer cronograma" />
          </div>
        </>
      )}
    </div>
  );
}
