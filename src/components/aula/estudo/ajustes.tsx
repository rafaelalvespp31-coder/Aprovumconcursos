"use client";

import { useEffect, useRef } from "react";
import { ALargeSmall, X } from "lucide-react";
import { CHAVE_NIVEL, EVENTO_NIVEL, lerEscolha, type EscolhaNivel } from "@/domain/experiencia";
import { useStored } from "@/components/use-stored";

const LETRAS = [["menor", "Menor"], ["normal", "Normal"], ["maior", "Maior"], ["enorme", "Bem maior"]] as const;
const EFEITOS: ReadonlyArray<readonly [EscolhaNivel, string, string]> = [["auto", "Automático", "O app escolhe pelo seu aparelho."], ["performance", "Leve", "Só o essencial. Gasta menos bateria."], ["equilibrado", "Equilibrado", "Transições e profundidade moderadas."], ["cinematico", "Cinematográfico", "Todos os movimentos que o aparelho suporta."]];

/** "Ajustes de leitura": tamanho da letra da aula e nível dos efeitos visuais, guardados neste aparelho. */
export function Ajustes() {
  const caixa = useRef<HTMLDialogElement>(null), [letra, setLetra] = useStored<string>("na:letra-aula", "normal"), [efeito, setEfeito] = useStored<string>("na:efeitos", "auto");
  useEffect(() => { const h = document.documentElement; h.dataset.letra = letra; return () => { delete h.dataset.letra; }; }, [letra]);
  const mudar = (e: EscolhaNivel) => { setEfeito(e); try { if (e === "auto") localStorage.removeItem(CHAVE_NIVEL); else localStorage.setItem(CHAVE_NIVEL, e); } catch { /* sem armazenamento: vale só agora */ } window.dispatchEvent(new Event(EVENTO_NIVEL)); };
  return (
    <>
      <button type="button" className="ed-redondo" aria-label="Ajustes de leitura" onClick={() => caixa.current?.showModal()}><ALargeSmall size={21} aria-hidden /></button>
      <dialog ref={caixa} className="es-folha-b" aria-label="Ajustes de leitura" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        <div className="es-fb-in">
          <header><h2>Ajustes de leitura</h2><button type="button" className="ed-redondo" aria-label="Fechar ajustes" onClick={() => caixa.current?.close()}><X size={19} aria-hidden /></button></header>
          <fieldset><legend>Tamanho da letra</legend><div className="es-letras">{LETRAS.map(([v, n], i) => <button key={v} type="button" aria-pressed={letra === v} aria-label={`Letra ${n.toLowerCase()}`} onClick={() => setLetra(v)}><span style={{ fontSize: 16 + i * 4 }} aria-hidden>A</span>{n}</button>)}</div></fieldset>
          <fieldset><legend>Efeitos visuais</legend><div className="es-efeitos">{EFEITOS.map(([v, n, d]) => <button key={v} type="button" aria-pressed={lerEscolha(efeito) === v} onClick={() => mudar(v)}><b>{n}</b><span>{d}</span></button>)}</div></fieldset>
        </div>
      </dialog>
    </>
  );
}
