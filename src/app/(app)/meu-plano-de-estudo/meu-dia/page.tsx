import Link from "next/link";
import { requireUser } from "@/server/auth";
import { atividadesDoPeriodo, resumoDoPlano, sugestoesPendentes } from "@/server/services/inteligencia";
import { brDay } from "@/domain/plans/limits";
import { somaDias } from "@/domain/inteligencia/agendador";
import { NavInteligencia } from "@/components/inteligencia/nav";
import { CartaoAtividade } from "@/components/inteligencia/cartao-atividade";
import { GerarPlano } from "@/components/inteligencia/gerar-plano";
import { AssistentePlano } from "@/components/inteligencia/assistente";
import { SugestaoCard } from "@/components/inteligencia/sugestao";

export const metadata = { title: "Meu dia de estudos" };
export const dynamic = "force-dynamic";

export default async function MeuDiaPage() {
  const user = await requireUser("/meu-plano-de-estudo/meu-dia");
  const hoje = brDay().day;
  const [plano, lista, atrasadas, sugestoes] = await Promise.all([resumoDoPlano(user.id), atividadesDoPeriodo(user.id, hoje, hoje), atividadesDoPeriodo(user.id, somaDias(hoje, -7), somaDias(hoje, -1)), sugestoesPendentes(user.id).catch(() => [])]);
  const pendAtrasadas = atrasadas.filter((a) => a.status === "pendente" || a.status === "em_andamento");
  const prog = lista.reduce((s, a) => s + (a.endMin - a.startMin), 0);
  const feito = lista.filter((a) => a.status === "concluido").reduce((s, a) => s + (a.actualMin ?? a.endMin - a.startMin), 0);
  const pct = prog ? Math.min(100, Math.round((feito / prog) * 100)) : 0;
  const h = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);
  return (
    <div className="mx-auto max-w-xl">
      <NavInteligencia ativa="dia" />
      <div className="mb-4"><AssistentePlano /></div>
      <h1 className="text-[22px] font-extrabold">Meu dia de estudos</h1>
      {!plano ? (
        <div className="mt-4 rounded-2xl border border-[#E4E4E7] bg-white p-5" data-testid="dia-sem-plano">
          <p className="text-[15px] font-extrabold">Você ainda não tem cronograma.</p>
          <p className="mb-3 mt-1 text-[13px] text-[#52525B]">Informe seus horários e gere o cronograma a partir do edital do seu concurso.</p>
          <div className="flex flex-col gap-2"><Link href="/meu-plano-de-estudo/disponibilidade" className="inline-flex min-h-12 items-center justify-center rounded-xl border border-[#D4D4D8] px-5 text-[14px] font-bold">1. Informar disponibilidade</Link><GerarPlano rotulo="2. Gerar meu cronograma" /></div>
        </div>
      ) : (
        <>
          <p className="mt-1 text-[13px] text-[#52525B]">{plano.contest} · plano v{plano.version}</p>
          <div className="mt-3 rounded-2xl border border-[#E4E4E7] bg-white p-4">
            <div className="flex items-end justify-between"><p className="text-[13px] font-bold text-[#52525B]">Hoje: {h(feito)} de {h(prog)}</p><p className="text-[20px] font-extrabold tabular-nums">{pct}%</p></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#F4F4F5]" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso do dia"><div className="h-full rounded-full bg-[#E10600] transition-[width] duration-500" style={{ width: `${pct}%` }} /></div>
          </div>
          {sugestoes.length > 0 && <div className="my-3 flex flex-col gap-3">{sugestoes.map((x) => <SugestaoCard key={x.chave} s={x} />)}</div>}
          {pendAtrasadas.length > 0 && <p className="mt-3 rounded-xl bg-[#FFF1F0] px-3.5 py-2.5 text-[13px] font-semibold text-[#C40500]">{pendAtrasadas.length} {pendAtrasadas.length === 1 ? "atividade atrasada" : "atividades atrasadas"} desta semana. Use “Reprogramar” e eu redistribuo sem sobrecarregar.</p>}
          {lista.length === 0 ? <p className="mt-4 rounded-2xl border border-dashed border-[#D4D4D8] p-5 text-center text-[14px] font-semibold text-[#52525B]">Hoje é dia de descanso no seu plano.</p> : (
            <ul className="mt-4 flex flex-col gap-3">{lista.map((a) => <CartaoAtividade key={a.id} a={a} />)}</ul>
          )}
          {pendAtrasadas.length > 0 && <ul className="mt-4 flex flex-col gap-3">{pendAtrasadas.map((a) => <CartaoAtividade key={a.id} a={a} atrasada />)}</ul>}
        </>
      )}
    </div>
  );
}
