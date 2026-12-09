"use client";

import { useEffect, useState } from "react";

const dois = (n: number) => String(n).padStart(2, "0");

/** Cronômetro até um instante fixo (o mesmo para todos). Some sozinho quando a promoção termina. */
export function Contagem({ ate, className }: { ate: string; className?: string }) {
  const alvo = new Date(ate).getTime();
  const [resta, setResta] = useState<number | null>(null);
  useEffect(() => {
    const t = () => setResta(Math.max(0, alvo - Date.now()));
    t();
    const id = setInterval(t, 1000);
    return () => clearInterval(id);
  }, [alvo]);
  if (resta === 0) return null;
  const s = resta === null ? null : Math.floor(resta / 1000);
  const h = s === null ? "--" : dois(Math.floor(s / 3600));
  const m = s === null ? "--" : dois(Math.floor((s % 3600) / 60));
  const x = s === null ? "--" : dois(s % 60);
  return (
    <span className={className} role="timer" aria-label={s === null ? "Tempo restante da promoção" : `Faltam ${h} horas, ${m} minutos e ${x} segundos`}>
      <b>{h}</b><i>:</i><b>{m}</b><i>:</i><b>{x}</b>
    </span>
  );
}
