"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Timer, Pause } from "lucide-react";
import { formatHMS } from "@/domain/study-clock";
import { useStudyClock } from "./use-study-clock";

/** Horas líquidas de estudo do dia, no topo das telas de estudo (a conta está em useStudyClock; a aula tem o relógio no próprio painel). */
export function StudyClock() {
  const state = useStudyClock();

  // O relógio entra no fluxo da página, logo abaixo do cabeçalho, em qualquer tela (sem cobrir banners nem o cabeçalho).
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setSlot(document.getElementById("estudo-relogio-slot")); }, []);

  const clock = (
    <div className={`estudo-relogio ${slot ? "is-inline" : ""} ${state.paused ? "is-pausa" : ""}`} role="timer" aria-live="off" aria-label={`Estudo líquido hoje: ${formatHMS(state.seconds)}${state.paused ? ", pausado por inatividade" : ""}`} data-testid="estudo-relogio" data-pausado={state.paused || undefined}>
      {state.paused ? <Pause className="size-4" aria-hidden /> : <Timer className="size-4" aria-hidden />}
      <span className="estudo-relogio-t">{formatHMS(state.seconds)}</span>
      <span className="estudo-relogio-l">{state.paused ? "Pausado (inativo)" : "Estudo hoje"}</span>
    </div>
  );
  return slot ? createPortal(clock, slot) : clock;
}
