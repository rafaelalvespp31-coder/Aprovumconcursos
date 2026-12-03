"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { ChevronRight, Quote, Target } from "lucide-react";
import { aparelhoLeve, useParallax } from "./movimento";
import "@/components/ui/borda-viva.css";

const FRASES = ["Disciplina é o que te leva até o final.", "Constância vence o talento que não treina.", "Cada aula concluída é um passo a menos até a posse."];

/** Letra a letra, com máscara: cada caractere sobe de dentro de uma "janela" (animador de texto do After Effects). */
function Letras({ t, base = 0 }: { t: string; base?: number }) {
  return <>{t.split("").map((c, i) => (c === " " ? " " : <span key={i} className="ae-l" aria-hidden style={{ "--k": base + i } as React.CSSProperties}><span>{c}</span></span>))}</>;
}
function Palavras({ t, base = 0 }: { t: string; base?: number }) {
  return <>{t.split(" ").map((w, i) => <span key={i} className="ae-w" aria-hidden style={{ "--k": base + i } as React.CSSProperties}>{w}</span>)}</>;
}

/** Banner cinematográfico: planos com profundidade, fumaça e luz vermelha que passa uma vez na entrada. */
export function EstudoHero({ continueHref, continueLabel }: { continueHref: string | null; continueLabel: string }) {
  const ref = useRef<HTMLElement>(null);
  const [frase, setFrase] = useState(0);
  const [leve, setLeve] = useState(false);
  const [rodada, setRodada] = useState(0); // toque no banner: a abertura toca de novo
  useParallax(ref);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setLeve(aparelhoLeve()));
    // As frases giram sozinhas uma única volta; depois, só pelo toque (nada fica animando para sempre).
    let voltas = 0;
    const id = window.setInterval(() => {
      if (document.hidden) return;
      voltas++;
      setFrase((f) => (f + 1) % FRASES.length);
      if (voltas >= FRASES.length) window.clearInterval(id);
    }, 6500);
    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(id);
    };
  }, []);
  return (
    <section ref={ref} className={`me-hero ae bv${leve ? " me-leve" : ""}`} aria-labelledby="me-titulo" onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button")) setRodada((r) => r + 1); }}>
      <div className="me-hero-arte" aria-hidden>
        <picture>
          <source media="(max-width: 639px)" srcSet="/estudo/hero-tatico-sm.webp" />
          <img src="/estudo/hero-tatico.webp" alt="" width={808} height={572} decoding="async" fetchPriority="high" />
        </picture>
      </div>
      <span className="me-hero-fumaca" aria-hidden />
      <span key={`h${rodada}`} className="ae-fx" aria-hidden>
        <span className="ae-grade" />
        <span className="ae-canto ae-c1" /><span className="ae-canto ae-c2" /><span className="ae-canto ae-c3" /><span className="ae-canto ae-c4" />
        <span className="ae-regua">{Array.from({ length: 22 }, (_, i) => <i key={i} style={{ "--k": i } as React.CSSProperties} />)}</span>
        <span className="ae-tag"><b />SESSÃO ATIVA</span>
        <span className="ae-flare" />
        <span className="ae-linha ae-l1" /><span className="ae-linha ae-l2" />
      </span>
      <span className="me-hero-faixa" aria-hidden />
      <span className="me-hero-luz" aria-hidden />
      {!leve && (
        <span className="me-hero-poeira" aria-hidden>
          <i /><i /><i /><i /><i /><i />
        </span>
      )}
      <div key={`t${rodada}`} className="me-hero-txt">
        <span className="me-chip"><Target size={15} aria-hidden /> CENTRAL DE ESTUDOS</span>
        <h1 id="me-titulo" aria-label="Meu Estudo"><Letras t="Meu" /> <span><Letras t="Estudo" base={4} /></span></h1>
        <p className="me-hero-sub" aria-label="Sua jornada rumo à aprovação, ainda mais focada."><Palavras t="Sua jornada rumo à aprovação, ainda mais focada." base={9} /></p>
        <div className="me-frase">
          <span className="me-frase-aspas" aria-hidden><Quote size={14} /></span>
          <blockquote key={frase} aria-live="off">
            “{FRASES[frase]}”
            <cite>APROVUM</cite>
          </blockquote>
        </div>
        <div className="me-hero-pe">
          <div className="me-pontos" role="tablist" aria-label="Frases">
            {FRASES.map((_, i) => (
              <button key={i} type="button" role="tab" aria-selected={i === frase} aria-label={`Frase ${i + 1}`} onClick={() => setFrase(i)} />
            ))}
          </div>
          {continueHref && <Link href={continueHref} className="me-continuar bv">{continueLabel} <ChevronRight size={15} aria-hidden /></Link>}
        </div>
      </div>
      <p className="me-lema" aria-hidden>ESTUDE.<br />EVOLUA.<br /><b>CONQUISTE.</b></p>
    </section>
  );
}
