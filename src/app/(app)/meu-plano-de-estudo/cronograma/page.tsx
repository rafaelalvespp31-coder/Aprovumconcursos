import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { requireUser } from "@/server/auth";
import { atividadesDoPeriodo, resumoDoPlano, sugestoesPendentes, temDisponibilidade } from "@/server/services/inteligencia";
import { brDay } from "@/domain/plans/limits";
import { diaDaSemana, somaDias } from "@/domain/inteligencia/agendador";
import { DIAS } from "@/domain/inteligencia/disponibilidade";
import { GerarPlano } from "@/components/inteligencia/gerar-plano";
import { SugestaoCard } from "@/components/inteligencia/sugestao";
import { SemanaView, type DiaSemana } from "@/components/inteligencia/semana-view";

export const metadata = { title: "Cronograma semanal" };
export const dynamic = "force-dynamic";

export default async function CronogramaPage({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const user = await requireUser("/meu-plano-de-estudo/cronograma");
  const sp = await searchParams;
  const off = Math.max(-8, Math.min(8, Number.parseInt(sp.s ?? "0", 10) || 0));
  const hoje = brDay().day;
  const segunda = somaDias(hoje, -((diaDaSemana(hoje) + 6) % 7) + off * 7);
  const datas = Array.from({ length: 7 }, (_, i) => somaDias(segunda, i));
  const [plano, lista, sugestoes, temHorarios] = await Promise.all([resumoDoPlano(user.id), atividadesDoPeriodo(user.id, datas[0]!, datas[6]!), sugestoesPendentes(user.id).catch(() => []), temDisponibilidade(user.id).catch(() => false)]);
  const fmtDia = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
  const dias: DiaSemana[] = datas.map((d) => ({ d, nome: DIAS[diaDaSemana(d)]!, curto: DIAS[diaDaSemana(d)]!.slice(0, 3), dd: fmtDia(d), ehHoje: d === hoje, passado: d < hoje, atividades: lista.filter((a) => a.day === d) }));
  return (
    <>
      <div className="ip-top" style={{ padding: "0 4px" }}>
        <h1 className="ip-h1">Cronograma semanal</h1>
        <p className="ip-sub">Toque num dia para ver o que está planejado.</p>
      </div>
      {!plano ? (
        <div className="ip-card" data-testid="cron-sem-plano">
          <p className="ip-tit" style={{ fontSize: 18 }}>Ainda não há cronograma.</p>
          <p className="ip-p">Informe sua <Link href="/meu-plano-de-estudo/disponibilidade" style={{ color: "#fff", fontWeight: 800, textDecoration: "underline" }}>disponibilidade</Link> e gere o cronograma do seu concurso.</p>
          <div style={{ marginTop: 14 }}>{temHorarios ? <GerarPlano /> : <Link href="/meu-plano-de-estudo/disponibilidade?gerar=1" className="ip-btn ip-bloco" data-testid="informar-horarios">Informar meus horários</Link>}</div>
        </div>
      ) : (
        <>
          {sugestoes.map((x) => <SugestaoCard key={x.chave} s={x} />)}
          <div className="ip-sem-nav">
            <Link href={`?s=${off - 1}`} aria-label="Semana anterior"><ChevronLeft className="h-5 w-5" aria-hidden /></Link>
            <p>{fmtDia(datas[0]!)} a {fmtDia(datas[6]!)}{off === 0 ? " · esta semana" : ""}</p>
            <Link href={`?s=${off + 1}`} aria-label="Próxima semana"><ChevronRight className="h-5 w-5" aria-hidden /></Link>
          </div>
          <SemanaView key={segunda} dias={dias} />
          <section className="ip-card" aria-label="Refazer cronograma">
            <p className="ip-p" style={{ marginTop: 0 }}>Mudou sua rotina ou terminou semanas de estudo? Refaço o cronograma mantendo o que você já fez e o que definiu à mão. As versões antigas ficam guardadas.</p>
            <div style={{ marginTop: 12 }}><GerarPlano rotulo="Refazer cronograma" /></div>
          </section>
        </>
      )}
    </>
  );
}
