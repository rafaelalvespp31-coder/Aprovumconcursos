"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { linhaDoCursor, soltarEspelho } from "./cursor";

/** Altura de cada linha da folha. Texto, pauta e numeração usam o mesmo valor. */
export const PAUTA = 34;
/**
 * A área de escrita: uma textarea de verdade sobre a pauta. A numeração acompanha as linhas VISUAIS (o que quebra na largura atual); não é a
 * contagem oficial de nenhuma prova. A marca vermelha na margem segue a linha do cursor, e a página rola para ele nunca ficar atrás da barra.
 */
export function Pauta({ valor, aoMudar, minimo, limite, taRef, descritoPor }: { valor: string; aoMudar: (v: string, avulso: boolean) => void; minimo: number; limite: number | null; taRef: RefObject<HTMLTextAreaElement | null>; descritoPor: string }) {
  const [n, setN] = useState(minimo), [linha, setLinha] = useState<number | null>(null), colou = useRef(false), raf = useRef(0);
  useLayoutEffect(() => { const el = taRef.current; if (!el) return; const medir = () => { el.style.height = "auto"; const h = Math.max(minimo, Math.round(el.scrollHeight / PAUTA)); el.style.height = `${h * PAUTA}px`; setN(h); }; medir(); let l = el.clientWidth; const ro = new ResizeObserver(() => { if (el.clientWidth !== l) { l = el.clientWidth; medir(); } }); ro.observe(el); void document.fonts?.ready.then(medir); return () => ro.disconnect(); }, [valor, minimo, taRef]);
  const seguir = useCallback((rolar: boolean) => {
    cancelAnimationFrame(raf.current); raf.current = requestAnimationFrame(() => {
      const el = taRef.current; if (!el || document.activeElement !== el) { setLinha(null); return; } const i = linhaDoCursor(el, PAUTA); setLinha(i); if (!rolar) return;
      const vv = window.visualViewport, topo = (vv?.offsetTop ?? 0) + 74, barra = document.querySelector<HTMLElement>(".fd")?.offsetHeight ?? 0, base = Math.min(innerHeight, (vv?.offsetTop ?? 0) + (vv?.height ?? innerHeight)) - barra - 14, y = el.getBoundingClientRect().top + i * PAUTA;
      if (y + PAUTA > base) scrollBy({ top: y + PAUTA - base, behavior: "instant" }); else if (y < topo) scrollBy({ top: y - topo, behavior: "instant" });
    });
  }, [taRef]);
  useEffect(() => {
    const sel = () => { if (document.activeElement === taRef.current) seguir(false); }, vv = window.visualViewport, teclado = () => { if (document.activeElement === taRef.current) seguir(true); };
    document.addEventListener("selectionchange", sel); vv?.addEventListener("resize", teclado); return () => { document.removeEventListener("selectionchange", sel); vv?.removeEventListener("resize", teclado); cancelAnimationFrame(raf.current); soltarEspelho(); };
  }, [seguir, taRef]);
  useEffect(() => { seguir(true); }, [valor, seguir]);
  return (
    <div className="fr-pauta" data-testid="redacao-folha" style={{ "--l": `${PAUTA}px` } as React.CSSProperties}>
      <ol aria-hidden>{Array.from({ length: n }, (_, i) => <li key={i} data-aqui={i === linha ? "" : undefined} data-fora={limite && i >= limite ? "" : undefined}>{String(i + 1).padStart(2, "0")}</li>)}</ol>
      {linha !== null && <i className="fr-aqui" aria-hidden style={{ transform: `translateY(${linha * PAUTA}px)` }} />}
      <textarea ref={taRef} rows={1} value={valor} spellCheck autoCapitalize="sentences" aria-label="Sua redação" aria-describedby={descritoPor} placeholder="Comece a escrever aqui." data-testid="redacao-texto" onPaste={() => { colou.current = true; }} onChange={(e) => { aoMudar(e.target.value, colou.current); colou.current = false; }} onFocus={() => seguir(false)} onBlur={() => setLinha(null)} />
    </div>
  );
}
