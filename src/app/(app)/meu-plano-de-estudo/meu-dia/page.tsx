import Link from "next/link";
import { AlertTriangle, BookOpen, ListChecks, RotateCcw } from "lucide-react";
import { requireUser } from "@/server/auth";
import { atividadesDoPeriodo, resumoDoPlano, sugestoesPendentes, temDisponibilidade } from "@/server/services/inteligencia";
import { brDay } from "@/domain/plans/limits";
import { somaDias } from "@/domain/inteligencia/agendador";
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
  const temHorarios = plano ? true : await temDisponibilidade(user.id).catch(() => false);
  const pendAtrasadas = atrasadas.filter((a) => a.status === "pendente" || a.status === "em_andamento");
  const prog = lista.reduce((s, a) => s + (a.endMin - a.startMin), 0);
  const feito = lista.filter((a) => a.status === "concluido").reduce((s, a) => s + (a.actualMin ?? a.endMin - a.startMin), 0);
  const pct = prog ? Math.min(100, Math.round((feito / prog) * 100)) : 0;
  const h = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}` : `${m} min`);
  // abre de início a atividade em andamento ou, se não houver, a primeira pendente
  const foco = lista.find((a) => a.status === "em_andamento")?.id ?? lista.find((a) => a.status === "pendente")?.id;
  const nTeoria = lista.filter((a) => a.kind === "teoria").length;
  const nQuest = lista.reduce((s, a) => s + a.questions, 0);
  const nRev = lista.filter((a) => a.kind === "revisao").length;
  return (
    <>
      {!plano ? (
        <div className="ip-card" data-testid="dia-sem-plano">
          <h1 className="ip-tit" style={{ fontSize: 22 }}>Você ainda não tem cronograma.</h1>
          <p className="ip-p">Informe seus horários e gere o cronograma a partir do edital do seu concurso.</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 14 }}>
            <Link href="/meu-plano-de-estudo/disponibilidade" className="ip-btn-g ip-bloco">1. Informar disponibilidade</Link>
            {temHorarios ? <GerarPlano rotulo="2. Gerar meu cronograma" /> : <p className="ip-mini" data-testid="gerar-bloqueado">2. Gerar meu cronograma — libera depois que você informar seus horários.</p>}
          </div>
        </div>
      ) : (
        <>
          <section className="ip-hero" aria-label="Progresso do dia">
            <div className="ip-anel" role="img" aria-label={`Progresso do dia: ${pct}%`}>
              <svg viewBox="0 0 120 120" aria-hidden>
                <defs><linearGradient id="ip-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff9a5a" /><stop offset="1" stopColor="#ff3b46" /></linearGradient></defs>
                <circle className="t" cx="60" cy="60" r="50" pathLength={100} />
                <circle className="v" cx="60" cy="60" r="50" pathLength={100} strokeDasharray={`${Math.max(pct, pct ? 2 : 0)} 100`} />
              </svg>
              <b>{pct}<small>%</small></b>
            </div>
            <div className="ip-hero-t">
              <p className="k">Hoje</p>
              <h1>Meu dia de estudos</h1>
              <p>{h(feito)} de {h(prog)} estudados</p>
              <span className="ip-pilula">{plano.contest} · plano v{plano.version}</span>
            </div>
          </section>
          <ul className="ip-mini-stats" aria-label="Resumo do dia">
            <li><BookOpen aria-hidden /><b>{nTeoria}</b><span>teoria</span></li>
            <li><ListChecks aria-hidden /><b>{nQuest}</b><span>questões</span></li>
            <li data-alerta={nRev > 0 ? "" : undefined}><RotateCcw aria-hidden /><b>{nRev}</b><span>revisões</span></li>
          </ul>
          <AssistentePlano />
          {sugestoes.map((x) => <SugestaoCard key={x.chave} s={x} />)}
          {pendAtrasadas.length > 0 && <div className="ip-aten" role="alert"><AlertTriangle aria-hidden /><div><b>{pendAtrasadas.length} {pendAtrasadas.length === 1 ? "atividade atrasada" : "atividades atrasadas"}</b><span>Use “Reprogramar” e eu redistribuo sem sobrecarregar.</span></div></div>}
          {lista.length === 0 ? <p className="ip-vazio">Hoje é dia de descanso no seu plano.</p> : (
            <ul className="ip-tl">{lista.map((a, i) => <CartaoAtividade key={a.id} a={a} aberta={a.id === foco} foco={a.id === foco} indice={i} />)}</ul>
          )}
          {pendAtrasadas.length > 0 && (
            <>
              <p className="ip-sec-t">Atrasadas</p>
              <ul className="ip-tl">{pendAtrasadas.map((a, i) => <CartaoAtividade key={a.id} a={a} atrasada indice={i} />)}</ul>
            </>
          )}
        </>
      )}
    </>
  );
}
