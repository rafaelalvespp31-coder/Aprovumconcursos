"use client";

import { useState, type ReactNode } from "react";
import { BotaoAssinar } from "./assinar";

/** Exemplo ilustrativo de um dia do Plano de estudo (mesmos tipos de bloco do app). Nada aqui é dado de aluno. */
const BLOCOS = [
  { k: "Aula", t: "Língua Portuguesa", m: 50 },
  { k: "Questões", t: "Direito Penal", m: 40 },
  { k: "Revisão", t: "Informática Básica", m: 25 },
  { k: "Simulado", t: "Todas as matérias", m: 15 },
] as const;
const TOTAL = BLOCOS.reduce((s, b) => s + b.m, 0);
const R = 54;
const C = 2 * Math.PI * R;

export function DiaDeEstudo({ rodape }: { rodape?: ReactNode }) {
  const [feitos, setFeitos] = useState<boolean[]>([false, false, false, false]);
  const n = feitos.filter(Boolean).length;
  const min = BLOCOS.reduce((s, b, i) => s + (feitos[i] ? b.m : 0), 0);
  const pronto = n === BLOCOS.length;
  const alternar = (i: number) => setFeitos((f) => f.map((v, j) => (j === i ? !v : v)));
  return (
    <section className="dd" aria-labelledby="dd-t">
      <div className="dd-in">
        <div className="of-slot" aria-hidden="true" />
        <header className="dd-h">
          <p className="dd-k">Plano de estudo</p>
          <h2 id="dd-t">Um dia de estudo, já montado.</h2>
          <p className="dd-s">Toque nos blocos e veja como o plano conduz o seu dia, do começo ao fim.</p>
        </header>
        <div className="dd-grid">
          <ul className="dd-l">
            {BLOCOS.map((b, i) => (
              <li key={b.k}>
                <button type="button" className="dd-b" aria-pressed={feitos[i]} onClick={() => alternar(i)}>
                  <span className="dd-ck" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  </span>
                  <span className="dd-tx"><small>{b.k}</small><b>{b.t}</b></span>
                  <span className="dd-m">{b.m} min</span>
                </button>
              </li>
            ))}
          </ul>
          <div className="dd-r" role="status" aria-live="polite">
            <svg viewBox="0 0 128 128" width="168" height="168" aria-hidden="true">
              <circle cx="64" cy="64" r={R} fill="none" stroke="#e4e4e8" strokeWidth="10" />
              <circle cx="64" cy="64" r={R} fill="none" stroke="#e50918" strokeWidth="10" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - min / TOTAL)} transform="rotate(-90 64 64)" className="dd-arc" />
            </svg>
            <div className="dd-n"><b>{Math.round((min / TOTAL) * 100)}%</b><span>{n} de {BLOCOS.length} blocos</span></div>
            <p className="dd-f">{pronto ? "Dia concluído. É assim que o plano te leva, bloco a bloco." : `${min} de ${TOTAL} min estudados`}</p>
          </div>
        </div>
        <div className="dd-a">
          <BotaoAssinar className="dd-cta"><span className="dd-surf"><i className="dd-knob" aria-hidden="true" /><span>Quero o meu plano</span><b className="dd-chev" aria-hidden="true">›››</b></span></BotaoAssinar>
          <p className="dd-nota">Exemplo ilustrativo do Plano de estudo da plataforma.</p>
        </div>
        {rodape ? <div className="dd-fim">{rodape}</div> : null}
      </div>
    </section>
  );
}
