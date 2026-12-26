"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { Conta } from "@/components/jogo/conta";
import type { PeriodoRanking, RankingRow } from "@/server/services/quiz";
import { rankingAction } from "./actions";

const ABAS: Array<{ id: PeriodoRanking; rotulo: string }> = [{ id: "hoje", rotulo: "Hoje" }, { id: "semana", rotulo: "Semana" }, { id: "geral", rotulo: "Geral" }];
const QUANDO: Record<PeriodoRanking, string> = { hoje: "hoje", semana: "nesta semana", geral: "ainda" };
const pct = (r: RankingRow) => (r.answered ? Math.round((r.hits / r.answered) * 100) : 0);

function Detalhe({ r }: { r: RankingRow }) {
  return (
    <div className="jg-det" data-testid={`ranking-detalhe-${r.pos}`}>
      <p><b>{pct(r)}%</b> de acerto, {r.hits} de {r.answered} questões. {r.patente}.</p>
      {r.motto && <p>“{r.motto}”</p>}
    </div>
  );
}

export function RankingPainel({ geral, erro, preview }: { geral: RankingRow[] | null; erro: string | null; preview: boolean }) {
  const [periodo, setPeriodo] = useState<PeriodoRanking>("geral"), [aberto, setAberto] = useState<number | null>(null);
  const [cache, setCache] = useState<Partial<Record<PeriodoRanking, RankingRow[] | string>>>({}), podio = useRef<HTMLOListElement>(null);
  const dados = periodo === "geral" ? (erro ?? geral) : cache[periodo] ?? null;
  useEffect(() => {
    if (periodo === "geral" || preview || cache[periodo] !== undefined) return;
    let vivo = true;
    void rankingAction(periodo).then((r) => { if (vivo) setCache((c) => ({ ...c, [periodo]: r.ok ? r.rows : r.error })); });
    return () => { vivo = false; };
  }, [periodo, preview, cache]);

  const rows = Array.isArray(dados) ? dados : null, me = rows?.find((r) => r.isMe), top = rows?.filter((r) => r.pos <= 3) ?? [], resto = rows?.filter((r) => r.pos > 3) ?? [];
  const acima = me && me.pos > 1 ? rows?.find((r) => r.pos === me.pos - 1) : null, falta = me && acima ? Math.max(1, acima.xp - me.xp + 1) : 0;
  const det = aberto !== null && aberto <= 3 ? rows?.find((r) => r.pos === aberto) : null, alternar = (p: number) => setAberto((a) => (a === p ? null : p));
  useEffect(() => {
    const p = podio.current; if (!p || !top.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = gsap.fromTo(p.querySelectorAll("li"), { y: 190 }, { y: 0, duration: 0.75, stagger: { each: 0.1, from: "end" }, ease: "back.out(1.3)", clearProps: "transform" }); return () => { t.kill(); gsap.set(p.querySelectorAll("li"), { clearProps: "transform" }); };
  }, [periodo, top.length]);

  return (
    <section className="jg-rank" aria-label="Ranking de todos os alunos" data-testid="ranking-painel">
      <div className="jg-chave"><div role="tablist" aria-label="Período do ranking" style={{ "--i": ABAS.findIndex((a) => a.id === periodo), "--n": 3 } as React.CSSProperties}><i aria-hidden="true" />{ABAS.map((a) => <button key={a.id} type="button" role="tab" aria-selected={periodo === a.id} onClick={() => { setPeriodo(a.id); setAberto(null); }} data-testid={`ranking-aba-${a.id}`}>{a.rotulo}</button>)}</div></div>

      {me && (
        <div className="jg-eu" data-testid="ranking-minha-posicao">
          <b><Conta valor={me.pos} />º</b>
          <p><strong>{me.pos === 1 ? "Você está em primeiro" : `Faltam ${falta} XP para passar ${acima?.name ?? "o próximo"}`}</strong><span>{me.xp} XP, {pct(me)}% de acerto{me.total ? `, entre ${me.total} ${me.total === 1 ? "aluno" : "alunos"}` : ""}</span></p>
        </div>
      )}
      {!me && rows && rows.length > 0 && <p className="jg-nota">Você não pontuou {QUANDO[periodo]}. Acerte uma questão para entrar no ranking.</p>}

      {top.length > 0 && (
        <ol ref={podio} className="jg-podio" aria-label="Pódio" data-testid="ranking-podio">
          {([top[1], top[0], top[2]].filter(Boolean) as RankingRow[]).map((r) => (
            <li key={r.pos} data-pos={r.pos}><button type="button" onClick={() => alternar(r.pos)} aria-expanded={aberto === r.pos} aria-label={`${r.pos}º lugar, ${r.name}, ${r.xp} XP. Ver detalhes`}><span>{r.name}{r.isMe ? " (você)" : ""}<small>{r.xp} XP</small></span><b aria-hidden="true">{r.pos}</b></button></li>
          ))}
        </ol>
      )}
      {det && <Detalhe r={det} />}

      <ol className="jg-pos" start={4} aria-label="Demais posições">
        {dados === null && Array.from({ length: 4 }, (_, i) => <li key={i} className="jg-espera" />)}
        {resto.map((r, i) => (
          <li key={r.pos} data-eu={r.isMe ? "" : undefined} data-salto={r.pos > (i === 0 ? 3 : resto[i - 1]!.pos) + 1 ? "" : undefined} data-testid={`ranking-linha-${r.pos}`}>
            <button type="button" onClick={() => alternar(r.pos)} aria-expanded={aberto === r.pos}><b>{r.pos}º</b><span>{r.name}{r.isMe ? " (você)" : ""}{r.motto && <small data-testid="ranking-frase">“{r.motto}”</small>}</span><strong>{r.xp} XP</strong><ChevronDown aria-hidden /></button>
            {aberto === r.pos && <Detalhe r={{ ...r, motto: null }} />}
          </li>
        ))}
      </ol>
      {typeof dados === "string" && <p className="jg-nota">{dados}</p>}
      {rows?.length === 0 && <p className="jg-nota">Ninguém pontuou {QUANDO[periodo]}. Seja o primeiro.</p>}
    </section>
  );
}
