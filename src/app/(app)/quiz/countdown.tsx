"use client";

import { useEffect, useRef, useState } from "react";
import { armTickSound, playCountdownBeep } from "@/components/tick-sound";

/** Tempo de cada questão do Modo Jogo. */
export const QUESTION_SECONDS = 35;

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

/**
 * Cronômetro regressivo da questão, relógio mm:ss e um fio que
 * esvazia no alto da página, com alerta nos últimos 5 segundos (sem pausa).
 * Monte com uma `key` por questão para reiniciar. Só corre enquanto `running`;
 * ao zerar chama `onExpire` uma única vez.
 */
export function Countdown({
  seconds = QUESTION_SECONDS,
  running,
  result,
  onExpire,
}: {
  seconds?: number;
  running: boolean;
  /** Depois de responder, o cronômetro congela e assume a cor do resultado. */
  result: "ok" | "erro" | null;
  onExpire: () => void;
}) {
  const total = seconds * 1000;
  const [left, setLeft] = useState(total);
  const leftRef = useRef(total);
  const expireRef = useRef(onExpire);
  useEffect(() => {
    leftRef.current = left;
    expireRef.current = onExpire;
  });

  useEffect(() => {
    if (!running || result) return;
    const base = leftRef.current;
    if (base <= 0) return;
    const start = performance.now();
    const id = setInterval(() => {
      const l = Math.max(0, base - (performance.now() - start));
      setLeft(l);
      if (l <= 0) {
        clearInterval(id);
        expireRef.current();
      }
    }, 100);
    return () => clearInterval(id);
  }, [running, result]);

  const sec = Math.ceil(left / 1000);
  const frac = left / total;
  const urgent = !result && left > 0 && sec <= 5;
  // Som a cada segundo quando faltam 10 segundos ou menos (bip duplo nos últimos 5; bipe longo ao zerar).
  const ticking = running && !result && sec <= 10;
  useEffect(() => {
    armTickSound();
  }, []);
  useEffect(() => {
    if (ticking) playCountdownBeep(sec);
  }, [ticking, sec]);

  return (
    <div className="jg-tempo" data-urgente={urgent || undefined} data-res={result ?? undefined}>
      <span role="timer" aria-label={`${sec} segundo${sec === 1 ? "" : "s"} restantes`} data-testid="cronometro" data-urgente={urgent || undefined}>
        <span key={sec} className={!result && sec <= 10 ? "jg-tique" : undefined}>{mmss(sec)}</span>
      </span>
      <i aria-hidden="true"><b style={{ transform: `scaleX(${frac.toFixed(4)})` }} /></i>
    </div>
  );
}
