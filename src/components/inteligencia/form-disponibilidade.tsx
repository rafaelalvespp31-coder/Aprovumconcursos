"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
import { DIAS, resumoSemanal, type Disponibilidade, type Janela } from "@/domain/inteligencia/disponibilidade";
import { useRouter } from "next/navigation";
import { gerarPlanoAction, salvarDisponibilidadeAction } from "@/app/(app)/meu-plano-de-estudo/actions";
import { brilho } from "./nav";

const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const h = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;

/** Janelas por dia (até 2 por dia), bloco e pausa. Os totais líquidos são calculados na hora com a mesma regra do servidor. */
export function FormDisponibilidade({ inicial, gerarDepois = false }: { inicial: Disponibilidade; /** Veio de "Montar plano": ao salvar, já gera o cronograma e abre o dia de estudo. */ gerarDepois?: boolean }) {
  const router = useRouter();
  const [janelas, setJanelas] = useState<Janela[]>(inicial.windows);
  const [bloco, setBloco] = useState(inicial.blockMin);
  const [pausa, setPausa] = useState(inicial.breakMin);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pend, start] = useTransition();
  const r = useMemo(() => resumoSemanal({ windows: janelas, blockMin: bloco, breakMin: pausa }), [janelas, bloco, pausa]);

  const mudar = (i: number, p: Partial<Janela>) => setJanelas((l) => l.map((j, k) => (k === i ? { ...j, ...p } : j)));
  const salvar = () => start(async () => {
    const res = await salvarDisponibilidadeAction({ windows: janelas, blockMin: bloco, breakMin: pausa });
    if (!res.ok) return setMsg({ ok: false, texto: res.error });
    if (!gerarDepois) return setMsg({ ok: true, texto: "Disponibilidade salva. Agora gere o cronograma." });
    const g = await gerarPlanoAction();
    if (!g.ok) return setMsg({ ok: false, texto: g.error });
    router.push("/meu-plano-de-estudo/meu-dia");
  });

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }} data-testid="form-disponibilidade">
      <dl className="ip-resumo-sem" aria-label="Resumo da semana" style={{ margin: 0 }}>
        {[["Por semana", h(r.liquidoMin)], ["Por mês", h(Math.round((r.liquidoMin * 52) / 12))], ["Sessões", String(r.sessoes)]].map(([t, v]) => (
          <div key={t} className="ip-stat"><dd style={{ margin: 0 }}><b>{v}</b></dd><dt><span>{t} (líquidas)</span></dt></div>
        ))}
      </dl>
      <ul className="ip-dsem">
        {ORDEM.map((wd) => {
          const doDia = janelas.map((j, i) => ({ j, i })).filter((x) => x.j.weekday === wd);
          const liq = r.porDia[wd]!;
          return (
            <li key={wd} className="ip-card" onPointerMove={brilho}>
              <div className="ip-dsem-cab"><strong>{DIAS[wd]}</strong><span>{doDia.length ? `${h(liq)} líquidas` : "Descanso"}</span></div>
              <div className="ip-cap" aria-hidden><span style={{ width: `${Math.min(100, (liq / 360) * 100)}%` }} /></div>
              {doDia.map(({ j, i }) => (
                <div key={i} className="ip-jan">
                  <input type="time" value={j.start} onChange={(e) => mudar(i, { start: e.target.value })} aria-label={`${DIAS[wd]}: início`} className="ip-input" />
                  <span aria-hidden>às</span>
                  <input type="time" value={j.end} onChange={(e) => mudar(i, { end: e.target.value })} aria-label={`${DIAS[wd]}: fim`} className="ip-input" />
                  <button type="button" onClick={() => setJanelas((l) => l.filter((_, k) => k !== i))} aria-label={`Remover horário de ${DIAS[wd]}`} className="ip-x"><X className="h-4 w-4" aria-hidden /></button>
                </div>
              ))}
              {doDia.length < 2 && (
                <button type="button" onClick={() => setJanelas((l) => [...l, { weekday: wd, start: doDia.length ? "20:00" : "19:00", end: doDia.length ? "22:00" : "21:00" }])} className="ip-add">
                  <Plus className="h-4 w-4" aria-hidden /> {doDia.length ? "Horário alternativo" : "Adicionar horário"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <div className="ip-card ip-grid2" onPointerMove={brilho}>
        <label className="ip-lab">Bloco de estudo
          <select value={bloco} onChange={(e) => setBloco(Number(e.target.value))} className="ip-input ip-sel">{[30, 40, 50, 60, 75, 90].map((v) => <option key={v} value={v}>{v} min</option>)}</select>
        </label>
        <label className="ip-lab">Pausa entre blocos
          <select value={pausa} onChange={(e) => setPausa(Number(e.target.value))} className="ip-input ip-sel">{[5, 10, 15, 20].map((v) => <option key={v} value={v}>{v} min</option>)}</select>
        </label>
      </div>
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "ip-ok" : "ip-erro"} style={{ margin: 0 }}>{msg.ok && <Check className="h-4 w-4" aria-hidden />}{msg.texto}</p>}
      <button type="button" onClick={salvar} disabled={pend} className="ip-btn ip-bloco">
        {pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null} {pend ? (gerarDepois ? "Montando seu plano…" : "Salvando…") : gerarDepois ? "Salvar e montar meu plano" : "Salvar disponibilidade"}
      </button>
    </div>
  );
}
