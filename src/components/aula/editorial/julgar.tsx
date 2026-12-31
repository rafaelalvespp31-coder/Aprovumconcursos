"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, ChevronLeft, ChevronRight, LayoutList, RotateCcw, SquareStack, X } from "lucide-react";
import { palavrasDecisivas, type Afirmacao, type Veredito } from "@/domain/content/blocos";
import { useStored } from "@/components/use-stored";

const VAZIO: Record<string, Veredito> = {};

/**
 * As pegadinhas da aula como treino: o aluno julga a afirmação antes de ver o gabarito e o motivo, que são os do catálogo. As palavras
 * que decidem a questão (sempre, só, salvo, não…) aparecem marcadas depois do julgamento. "Ver em lista" mostra tudo de uma vez.
 */
export function Julgar({ itens, chave, texto }: { itens: Afirmacao[]; chave: string; texto: (md: string) => ReactNode }) {
  const [feitas, setFeitas] = useStored<Record<string, Veredito>>(`na:julgar:${chave}`, VAZIO), [lista, setLista] = useState(false);
  const pendente = itens.findIndex((_, i) => !feitas[i]), [aqui, setAqui] = useState<number | null>(null), i = Math.min(aqui ?? Math.max(0, pendente), itens.length - 1);
  const certas = itens.filter((a, k) => feitas[k] === a.veredito).length, respondidas = itens.filter((_, k) => feitas[k]).length, palco = useRef<HTMLDivElement>(null), mudou = useRef(false);
  const ir = (k: number) => { mudou.current = true; setAqui(k); }, responder = (k: number, v: Veredito) => { setAqui(k); setFeitas({ ...feitas, [k]: v }); };
  useEffect(() => { if (!mudou.current) return; mudou.current = false; palco.current?.querySelector<HTMLElement>(".ju-af")?.focus({ preventScroll: true }); }, [i]);
  const fim = respondidas === itens.length;

  return (
    <div className="ed-ju" data-testid="julgar" data-lista={lista ? "" : undefined}>
      <div className="ju-topo">
        <p><b>Certo ou errado?</b> <span role="status">{respondidas ? `${certas} de ${respondidas} no alvo` : `${itens.length} afirmações para julgar`}</span></p>
        <button type="button" className="ed-mini" onClick={() => setLista((v) => !v)} aria-pressed={lista}>{lista ? <SquareStack size={17} aria-hidden /> : <LayoutList size={17} aria-hidden />}{lista ? "Uma por vez" : "Ver em lista"}</button>
      </div>
      {lista ? <ol className="ju-lista">{itens.map((a, k) => <li key={k}><Cartao a={a} n={k} total={itens.length} escolha={feitas[k]} responder={(v) => responder(k, v)} texto={texto} aberto /></li>)}</ol> : (
        <>
          <div className="ju-pontos" aria-hidden>{itens.map((a, k) => <i key={k} data-aqui={k === i ? "" : undefined} data-r={feitas[k] ? (feitas[k] === a.veredito ? "ok" : "no") : undefined} />)}</div>
          <div ref={palco} className="ju-palco"><Cartao key={i} a={itens[i]!} n={i} total={itens.length} escolha={feitas[i]} responder={(v) => responder(i, v)} texto={texto} /></div>
          <div className="ju-nav">
            <button type="button" className="ed-redondo" onClick={() => ir(i - 1)} disabled={i === 0} aria-label="Afirmação anterior"><ChevronLeft size={20} aria-hidden /></button>
            {fim && i === itens.length - 1
              ? <button type="button" className="ed-bt" onClick={() => { setFeitas(null); ir(0); }}><RotateCcw size={18} aria-hidden /> Refazer</button>
              : <button type="button" className="ed-bt" data-forte={feitas[i] ? "" : undefined} onClick={() => ir(i + 1)} disabled={i === itens.length - 1}>{feitas[i] ? "Próxima" : "Pular"} <ChevronRight size={18} aria-hidden /></button>}
          </div>
        </>
      )}
    </div>
  );
}

function Cartao({ a, n, total, escolha, responder, texto, aberto }: { a: Afirmacao; n: number; total: number; escolha: Veredito | undefined; responder: (v: Veredito) => void; texto: (md: string) => ReactNode; aberto?: boolean }) {
  const mostra = !!escolha || aberto, acertou = escolha === a.veredito;
  return (
    <article className="ju-c" data-r={escolha ? (acertou ? "ok" : "no") : undefined}>
      <p className="ju-n">{/^\d+$/.test(a.rotulo) ? `Afirmação ${n + 1} de ${total}` : a.rotulo}</p>
      <p className="ju-af" tabIndex={-1}>{mostra ? palavrasDecisivas(a.texto).map((p, k) => (p.chave ? <mark key={k}>{p.t}</mark> : p.t)) : a.texto}</p>
      {!aberto && (
        <div className="ju-op" role="group" aria-label="Seu julgamento">
          {(["certo", "errado"] as const).map((v) => <button key={v} type="button" data-v={v} aria-pressed={escolha === v} disabled={!!escolha} data-gab={escolha && a.veredito === v ? "" : undefined} onClick={() => responder(v)}>{v === "certo" ? <Check size={20} aria-hidden /> : <X size={20} aria-hidden />}{v === "certo" ? "Certo" : "Errado"}</button>)}
        </div>
      )}
      {mostra && (
        <div className="ju-res" role={aberto ? undefined : "status"}>
          <p className="ju-gab" data-v={a.veredito}>{!aberto && <span>{acertou ? "Você acertou." : "Não foi dessa vez."} </span>}Gabarito: {a.veredito}</p>
          {a.motivo && <div className="ju-mot">{texto(a.motivo)}</div>}
        </div>
      )}
    </article>
  );
}
