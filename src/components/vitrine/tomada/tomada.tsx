"use client";

import { useEffect, useRef, useState } from "react";
import { BLOCOS, FONTE, G, TOTAL, yBloco, yLinha } from "./dados";
import { Folha } from "./folha";
import { dirigir } from "./direcao";

/** O cartão da PCMG em vidro: a mesma chapa grafite, agora translúcida, com o relevo de metal nítido por cima e os reflexos da borda. */
function ArteEmVidro() {
  return <i className="tm-av-vd"><i className="tm-vd-tinta" /><i className="tm-vd-arte" /><i className="tm-vd-luz"><u /></i></i>;
}

/**
 * Uma tomada só, do edital ao dia de estudo. O cartão da PCMG vira e no verso está o edital dobrado; a folha se abre, a esfera passa o
 * Raio X, os assuntos marcados se soltam e viram os blocos do plano; o Mentor responde. Sem JS ou com movimento reduzido, tudo aparece
 * parado, em sequência. Os blocos são botões de verdade.
 */
export function Tomada() {
  const raiz = useRef<HTMLElement>(null);
  const [feitos, setFeitos] = useState<boolean[]>(() => BLOCOS.map(() => false));
  const n = feitos.filter(Boolean).length;
  const min = BLOCOS.reduce((s, b, i) => s + (feitos[i] ? b.m : 0), 0);

  useEffect(() => (raiz.current ? dirigir(raiz.current) : undefined), []);

  return (
    <section ref={raiz} className="tm" aria-label="Do edital ao seu dia de estudo">
      <div className="tm-palco">
        <div className="tm-cap" data-cap="1">
          <h2>O que <em>cair.</em></h2>
          <p><b>Raio X do edital.</b> Mostra os assuntos que mais caem e onde focar primeiro.</p>
          <small>{`Questões por matéria: ${FONTE}`}</small>
        </div>
        <div className="tm-cap" data-cap="2">
          <h2>O que fazer <em>hoje.</em></h2>
          <p><b>Plano de estudo.</b> Blocos diários de aula, questões, revisão e simulado, montados para você.</p>
        </div>
        <div className="tm-cap" data-cap="3">
          <h2>Quem responde suas <em>dúvidas.</em></h2>
          <p><b>Mentoria.</b> O Mentor IA responde suas dúvidas e diz o que estudar hoje, a qualquer hora.</p>
          <div className="tm-chat">
            <p className="tm-per"><span className="sr-only">Você: </span>O que eu estudo hoje?</p>
            <div className="tm-res">
              <span className="tm-av tm-orbe-img" aria-hidden="true" />
              <p><span className="sr-only">Mentor: </span>Comece por Língua Portuguesa: 50 min de aula. Depois, 40 min de questões da Lei Orgânica da PCMG.</p>
            </div>
          </div>
        </div>
        <div className="tm-cap" data-cap="4">
          <h2>Um dia de estudo, <em>já montado.</em></h2>
          <p>Toque nos blocos e veja como o plano conduz o seu dia, do começo ao fim.</p>
          <div className="tm-placar" role="status" aria-live="polite">
            <b>{min}</b><span>de {TOTAL} min<br />{n === BLOCOS.length ? "Dia concluído" : `${n} de ${BLOCOS.length} blocos`}</span>
            <i aria-hidden="true"><u style={{ transform: `scaleX(${min / TOTAL})` }} /></i>
          </div>
          <small>Exemplo ilustrativo do Plano de estudo da plataforma.</small>
        </div>

        <div className="tm-lente3d">
          <div className="tm-mundo">
            <div className="tm-chao" aria-hidden="true" />
            <div className="tm-peca" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="tm-cartao" src="/vitrine/pcmg-cartao.webp" alt="" width={1600} height={760} decoding="async" />
              <div className="tm-folha">
                {["cima", "meio", "baixo"].map((p, i) => (
                  <div key={p} className="tm-dobra" data-p={p}>
                    <div className="tm-face"><div style={{ transform: `translateY(${-i * G.PAINEL}px)` }}><Folha /></div><s /></div>
                    <div className="tm-verso">{p === "baixo" && <ArteEmVidro />}</div>
                  </div>
                ))}
                <div className="tm-chapa"><div className="tm-chapa-in"><Folha raio /></div></div>
              </div>
            </div>
            {/* o cartão, ao descer, vira esta placa de vidro líquido com a própria arte da PCMG como fundo */}
            <div className="tm-vidro" aria-hidden="true">
              <i className="tm-vd-fundo" /><i className="tm-vd-corpo" /><ArteEmVidro />
            </div>
            <ul className="tm-blocos">
              {BLOCOS.map((b, i) => (
                <li key={b.k} className="tm-bl" data-linha={b.linha} style={{ top: b.linha < 0 ? yBloco(i) : yLinha(b.linha) }}>
                  <span className="tm-bl-som" aria-hidden="true" />
                  <button type="button" aria-pressed={feitos[i]} onClick={() => setFeitos((f) => f.map((v, j) => (j === i ? !v : v)))}>
                    <span className="tm-ck" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg></span>
                    <span className="tm-bl-t"><small>{b.k}</small><b>{b.t}</b></span>
                    <span className="tm-bl-m"><b>{b.m}</b> min</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      <span className="tm-orbe tm-orbe-img" aria-hidden="true" />
    </section>
  );
}
