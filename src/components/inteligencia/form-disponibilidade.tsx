"use client";

import { useMemo, useState, useTransition } from "react";
import { Check, Loader2, Plus, X } from "lucide-react";
import { DIAS, resumoSemanal, type Disponibilidade, type Janela } from "@/domain/inteligencia/disponibilidade";
import { salvarDisponibilidadeAction } from "@/app/(app)/meu-plano-de-estudo/actions";

const ORDEM = [1, 2, 3, 4, 5, 6, 0];
const h = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;

/** Janelas por dia (até 2 por dia), bloco e pausa. Os totais líquidos são calculados na hora com a mesma regra do servidor. */
export function FormDisponibilidade({ inicial }: { inicial: Disponibilidade }) {
  const [janelas, setJanelas] = useState<Janela[]>(inicial.windows);
  const [bloco, setBloco] = useState(inicial.blockMin);
  const [pausa, setPausa] = useState(inicial.breakMin);
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pend, start] = useTransition();
  const r = useMemo(() => resumoSemanal({ windows: janelas, blockMin: bloco, breakMin: pausa }), [janelas, bloco, pausa]);

  const mudar = (i: number, p: Partial<Janela>) => setJanelas((l) => l.map((j, k) => (k === i ? { ...j, ...p } : j)));
  const salvar = () => start(async () => {
    const res = await salvarDisponibilidadeAction({ windows: janelas, blockMin: bloco, breakMin: pausa });
    setMsg(res.ok ? { ok: true, texto: "Disponibilidade salva. Agora gere o cronograma." } : { ok: false, texto: res.error });
  });

  return (
    <div className="flex flex-col gap-4" data-testid="form-disponibilidade">
      <ul className="flex flex-col gap-2">
        {ORDEM.map((wd) => {
          const doDia = janelas.map((j, i) => ({ j, i })).filter((x) => x.j.weekday === wd);
          return (
            <li key={wd} className="rounded-2xl border border-[#E4E4E7] bg-white p-3.5">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[14px] font-extrabold">{DIAS[wd]}</p>
                <span className="text-[12px] font-semibold text-[#71717A]">{doDia.length ? `${h(r.porDia[wd]!)} líquidas` : "Descanso"}</span>
              </div>
              {doDia.map(({ j, i }) => (
                <div key={i} className="mt-2 flex items-center gap-2">
                  <input type="time" value={j.start} onChange={(e) => mudar(i, { start: e.target.value })} aria-label={`${DIAS[wd]}: início`} className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#D4D4D8] px-2 text-[15px]" />
                  <span aria-hidden className="text-[#A1A1AA]">às</span>
                  <input type="time" value={j.end} onChange={(e) => mudar(i, { end: e.target.value })} aria-label={`${DIAS[wd]}: fim`} className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#D4D4D8] px-2 text-[15px]" />
                  <button type="button" onClick={() => setJanelas((l) => l.filter((_, k) => k !== i))} aria-label={`Remover horário de ${DIAS[wd]}`} className="grid size-11 place-items-center rounded-xl text-[#71717A] active:scale-90"><X className="h-4 w-4" aria-hidden /></button>
                </div>
              ))}
              {doDia.length < 2 && (
                <button type="button" onClick={() => setJanelas((l) => [...l, { weekday: wd, start: doDia.length ? "20:00" : "19:00", end: doDia.length ? "22:00" : "21:00" }])} className="mt-2 inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-dashed border-[#D4D4D8] px-3 text-[13px] font-bold text-[#52525B] active:scale-95">
                  <Plus className="h-4 w-4" aria-hidden /> {doDia.length ? "Horário alternativo" : "Adicionar horário"}
                </button>
              )}
            </li>
          );
        })}
      </ul>

      <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E4E4E7] bg-white p-3.5">
        <label className="text-[12.5px] font-bold text-[#52525B]">Bloco de estudo
          <select value={bloco} onChange={(e) => setBloco(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-xl border border-[#D4D4D8] px-3 text-[15px] font-semibold text-black">{[30, 40, 50, 60, 75, 90].map((v) => <option key={v} value={v}>{v} min</option>)}</select>
        </label>
        <label className="text-[12.5px] font-bold text-[#52525B]">Pausa entre blocos
          <select value={pausa} onChange={(e) => setPausa(Number(e.target.value))} className="mt-1 min-h-11 w-full rounded-xl border border-[#D4D4D8] px-3 text-[15px] font-semibold text-black">{[5, 10, 15, 20].map((v) => <option key={v} value={v}>{v} min</option>)}</select>
        </label>
      </div>

      <dl className="grid grid-cols-3 gap-2 text-center" aria-label="Resumo da semana">
        {[["Por semana", h(r.liquidoMin)], ["Por mês", h(Math.round((r.liquidoMin * 52) / 12))], ["Sessões", String(r.sessoes)]].map(([t, v]) => (
          <div key={t} className="rounded-2xl border border-[#E4E4E7] bg-[#FAFAFA] p-3"><dd className="text-[20px] font-extrabold">{v}</dd><dt className="text-[11.5px] font-semibold text-[#71717A]">{t} (líquidas)</dt></div>
        ))}
      </dl>

      {msg && <p role={msg.ok ? "status" : "alert"} className={`flex items-center gap-1.5 text-[13px] font-semibold ${msg.ok ? "text-green-700" : "text-[#C40500]"}`}>{msg.ok && <Check className="h-4 w-4" aria-hidden />}{msg.texto}</p>}
      <button type="button" onClick={salvar} disabled={pend} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#E10600] px-5 text-[15px] font-extrabold text-white active:scale-[0.98] disabled:opacity-60">
        {pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null} {pend ? "Salvando…" : "Salvar disponibilidade"}
      </button>
    </div>
  );
}
