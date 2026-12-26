"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";
import { tempo } from "../base";
import { calmo } from "./folhear";

const ha = (d: number) => (d === 0 ? "Esta semana" : d === 1 ? "Semana passada" : `Há ${d} semanas`);
/** Número que rola do valor anterior ao novo quando o aluno escolhe outra semana. */
function Rola({ valor, formato }: { valor: number; formato: (n: number) => string }) {
  const el = useRef<HTMLSpanElement>(null), de = useRef(0);
  useEffect(() => { const x = el.current; if (!x) return; if (calmo()) { x.textContent = formato(valor); return; } const o = { n: de.current }; const t = gsap.to(o, { n: valor, duration: 0.6, ease: "power3.out", onUpdate: () => { de.current = o.n; x.textContent = formato(Math.round(o.n)); } }); return () => { t.kill(); }; }, [valor, formato]);
  return <><span className="patio-sr">{formato(valor)}</span><span ref={el} aria-hidden="true">{formato(valor)}</span></>;
}

/** O tempo de estudo em quatro blocos físicos, um por semana. Tocar ou arrastar escolhe a semana. */
export function Ritmo({ semanas, total, aulas, concluidas, aulasPct30, tempoVariacao }: { semanas: number[]; total: number; aulas: number; concluidas: number; aulasPct30?: number | null; tempoVariacao?: number | null }) {
  const n = semanas.length, [k, setK] = useState(n - 1), max = Math.max(...semanas, 1), raiz = useRef<HTMLElement>(null), barras = useRef<HTMLDivElement>(null), tem = semanas.some((s) => s >= 60);
  useEffect(() => {
    const r = raiz.current; if (!r || !tem || calmo()) return;
    const ctx = gsap.context(() => { gsap.fromTo(".aq-bloco i", { scaleY: 0.02 }, { scaleY: 1, duration: 1, stagger: 0.09, ease: "back.out(1.5)", clearProps: "transform", scrollTrigger: { trigger: r, start: "top 78%", once: true } }); }, r);
    return () => ctx.revert();
  }, [tem]);
  const aoToque = (x: number) => { const r = barras.current!.getBoundingClientRect(); setK(Math.max(0, Math.min(n - 1, Math.floor(((x - r.left) / r.width) * n)))); };
  const v = k === n - 1 ? tempoVariacao : semanas[k - 1] ? Math.round(((semanas[k]! - semanas[k - 1]!) / semanas[k - 1]!) * 100) : null;
  return (
    <section ref={raiz} className="aq-ritmo" aria-labelledby="aq-ritmo-t">
      <h2 id="aq-ritmo-t">Seu ritmo</h2>
      {tem && (
        <div className="aq-semanas">
          <p className="aq-tempo" aria-live="polite"><b><Rola valor={semanas[k] ?? 0} formato={tempo} /></b><span>{ha(n - 1 - k)}{v ? <em>{v > 0 ? "+" : "−"}{Math.abs(v)}% que na anterior</em> : null}</span></p>
          <div ref={barras} className="aq-blocos" role="radiogroup" aria-label="Tempo de estudo por semana" onPointerMove={(e) => { if (e.buttons) aoToque(e.clientX); }}>
            {semanas.map((s, i) => (
              <button key={i} type="button" role="radio" aria-checked={i === k} tabIndex={i === k ? 0 : -1} className="aq-bloco" onClick={() => setK(i)} aria-label={`${ha(n - 1 - i)}: ${tempo(s)}`} style={{ "--h": Math.max(0.05, s / max) } as React.CSSProperties}
                onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const j = Math.max(0, Math.min(n - 1, i + d)); setK(j); (e.currentTarget.parentElement!.children[j] as HTMLElement).focus(); }}><i /></button>
            ))}
          </div>
        </div>
      )}
      <dl className="aq-numeros">
        <div data-testid="kpi-tempo"><dt>de estudo no total</dt><dd>{tempo(total)}</dd></div>
        <div data-testid="kpi-total"><dt>{aulas === 1 ? "aula" : "aulas"}{aulasPct30 ? <em>{aulasPct30 > 0 ? "+" : "−"}{Math.abs(aulasPct30)}% em 30 dias</em> : null}</dt><dd>{aulas.toLocaleString("pt-BR")}</dd></div>
        <div data-testid="kpi-concluidas"><dt>{concluidas === 1 ? "concluída" : "concluídas"}</dt><dd>{concluidas.toLocaleString("pt-BR")}</dd></div>
      </dl>
    </section>
  );
}
