"use client";
import { useEffect, useRef, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ArrowUp, FileText, LoaderCircle, Redo2, Undo2 } from "lucide-react";
import { tocar } from "./som";

/** Ação de vidro: não rouba o foco do texto (o teclado do celular continua aberto). */
function Tecla({ rotulo, children, onClick, disabled, btRef, ativo, testId }: { rotulo: string; children: ReactNode; onClick: () => void; disabled?: boolean; btRef?: RefObject<HTMLButtonElement | null>; ativo?: boolean; testId?: string }) {
  return <button ref={btRef} type="button" className="fd-t" aria-label={rotulo} title={rotulo} aria-pressed={ativo} disabled={disabled} data-testid={testId} onPointerDown={(e) => e.preventDefault()} onClick={() => { tocar("tecla"); onClick(); }}>{children}</button>;
}
export interface PropsBarra { palavras: number; minimo: number; linhas: number; estado: string; tomEstado: "ok" | "erro" | "espera"; desfazer: () => void; refazer: () => void; podeDesfazer: boolean; podeRefazer: boolean; abrirProposta: () => void; propostaRef: RefObject<HTMLButtonElement | null>; anexar: () => void; anexoRef: RefObject<HTMLButtonElement | null>; lendo: boolean; salvar: () => void; enviar: () => void; ocupado: boolean; rotuloEnviar: string; rotuloCurto: string; aviso: ReactNode }

/** A barra flutuante: fica sobre o teclado do celular e mostra contagem e salvamento. */
export function Barra(p: PropsBarra) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const vv = window.visualViewport, el = ref.current; if (!vv || !el) return;
    const por = () => { const k = Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop)); el.style.setProperty("--kb", `${k}px`); el.toggleAttribute("data-teclado", k > 120); };
    por(); vv.addEventListener("resize", por); vv.addEventListener("scroll", por); return () => { vv.removeEventListener("resize", por); vv.removeEventListener("scroll", por); };
  }, []);
  return createPortal(
    <div ref={ref} className="fd" data-testid="redacao-barra" role="toolbar" aria-label="Ferramentas da folha">
      {p.aviso}
      <div className="fd-vidro">
        <div className="fd-conta" id="redacao-contagem" data-testid="redacao-contagem">
          <span className="fd-med" style={{ "--q": Math.min(1, p.palavras / p.minimo) } as React.CSSProperties} aria-hidden />
          <span><b>{p.palavras}</b> {p.palavras === 1 ? "palavra" : "palavras"}{p.palavras < p.minimo && <small> de {p.minimo} no mínimo</small>}</span>
          <span title="Estimativa: não é a contagem oficial de linhas de nenhuma prova"><b>~{p.linhas}</b> {p.linhas === 1 ? "linha" : "linhas"}</span>
          <button type="button" className="fd-salvo" data-tom={p.tomEstado} disabled={p.ocupado} onPointerDown={(e) => e.preventDefault()} onClick={p.salvar} aria-label={`${p.estado}. Salvar agora`} data-testid="redacao-salvar">{p.estado}</button>
        </div>
        <div className="fd-teclas">
          <Tecla rotulo="Desfazer" onClick={p.desfazer} disabled={!p.podeDesfazer}><Undo2 aria-hidden /></Tecla>
          <Tecla rotulo="Refazer" onClick={p.refazer} disabled={!p.podeRefazer}><Redo2 aria-hidden /></Tecla>
          <Tecla rotulo="Proposta e avaliação" btRef={p.propostaRef} onClick={p.abrirProposta} testId="redacao-abrir-proposta"><FileText aria-hidden /></Tecla>
          <Tecla rotulo="Anexar arquivo" btRef={p.anexoRef} onClick={p.anexar} disabled={p.ocupado} ativo={p.lendo} testId="redacao-anexar">
            {/* eslint-disable-next-line @next/next/no-img-element -- clipe em 3D */}
            <img src="/redacao/abertura/clipe.webp" alt="" width={145} height={200} className="fd-clipe" /></Tecla>
          <button type="button" className="fd-enviar" onClick={p.enviar} disabled={p.ocupado} data-testid="redacao-enviar" aria-label={p.rotuloEnviar}><span className="fd-longo">{p.rotuloEnviar}</span><span className="fd-curto">{p.rotuloCurto}</span>{p.ocupado ? <LoaderCircle className="fd-gira" aria-hidden /> : <ArrowUp aria-hidden />}</button>
        </div>
      </div>
    </div>, document.body);
}
