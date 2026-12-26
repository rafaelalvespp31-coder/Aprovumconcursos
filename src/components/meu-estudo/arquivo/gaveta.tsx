"use client";
/* eslint-disable @next/next/no-img-element -- quadros próprios, já no tamanho de uso */
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from "react";
import { ChevronDown } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { isStudied } from "@/app/(app)/trilhas/folder-board";
import { plural } from "../base";
import { calmo, folhaVirarPagina, montar, type Folhear } from "./folhear";
import { SOLTAS, TOM, type NaGaveta } from "./dados";

/** A pasta como objeto: aba com etiqueta, a folha de dentro e a capa que tomba. Usada na gaveta e na prévia de criação. */
export function Pasta({ nome, cor, simbolo, pos = 0, children, folha }: { nome: string; cor: NaGaveta["cor"]; simbolo: string; pos?: number; children?: React.ReactNode; folha?: React.ReactNode }) {
  return (
    <span className="aq-pasta" data-cor={cor}>
      <span className="aq-aba" data-pos={pos % 3}><img src={`/estudo/arquivo/aba-${cor}.webp`} alt="" width={414} height={136} draggable={false} /><b>{nome}</b></span>
      <span className="aq-folha">{folha}</span>
      <span className="aq-capa"><img src={`/estudo/arquivo/capa-${cor}.webp`} alt="" width={860} height={653} draggable={false} /><img className="aq-simbolo" src={`/estudo/arquivo/s-${simbolo}.webp`} alt="" width={360} height={360} draggable={false} /><span className="aq-capa-txt">{children}</span></span>
    </span>
  );
}

/** Letras da palavra mais longa: o nome diminui para ela caber inteira ao lado do símbolo. */
export const maior = (nome: string) => ({ "--w": Math.max(8, ...nome.split(/\s+/).map((w) => w.length)) }) as React.CSSProperties;

/** Andamento em casas: cada parte de aula é uma (até 14). */
export function Casas({ feitas, partes }: { feitas: number; partes: number }) {
  const n = Math.min(14, Math.max(1, partes)), a = !partes ? 0 : feitas >= partes ? n : Math.min(n - 1, Math.max(feitas > 0 ? 1 : 0, Math.round((feitas / partes) * n)));
  return <span className="aq-casas" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} data-on={i < a ? "" : undefined} />)}</span>;
}

export type ControleGaveta = { abrir: (id: string, pronto: () => void) => void };
/** A gaveta aberta do arquivo, com as pastas do aluno. Arrastar folheia; tocar na da frente abre; tocar numa de trás traz para a frente. */
export function Gaveta({ pastas, inicial, fechando, onEscolher, onAbrir, ref, ganhou }: { pastas: NaGaveta[]; inicial: number; /** voltou desta pasta: a capa se fecha */ fechando: string | null; onEscolher: (i: number) => void; onAbrir: (id: string) => void; ganhou: ReadonlySet<string>; ref?: Ref<ControleGaveta> }) {
  const palco = useRef<HTMLDivElement>(null), motor = useRef<Folhear | null>(null), [i, setI] = useState(inicial), [entrou] = useState(fechando), [partida] = useState(inicial);
  const vivo = useRef({ onEscolher, onAbrir, pastas, i }); useEffect(() => { vivo.current = { onEscolher, onAbrir, pastas, i }; });
  const chave = pastas.map((p) => p.id).join(), antes = useRef<string | null>(null);
  useLayoutEffect(() => {
    const el = palco.current; if (!el) return; const v = vivo.current, de = antes.current ? Math.min(v.i, v.pastas.length - 1) : partida;
    const m = montar(el, { inicial: de, entrada: !antes.current && !entrou, aoMudar: (k) => { setI(k); vivo.current.onEscolher(k); }, aoAbrir: () => { const p = vivo.current.pastas[vivo.current.i]; if (p) vivo.current.onAbrir(p.id); } });
    motor.current = m; antes.current = chave;
    if (entrou && !calmo()) { const p = el.querySelectorAll<HTMLElement>("[data-pasta]")[de]; if (p) gsap.fromTo(p.querySelector(".aq-capa"), { rotationX: -152 }, { rotationX: 0, duration: 0.62, delay: 0.08, ease: "power3.inOut", clearProps: "transform" }); }
    return () => m.off();
  }, [chave, partida, entrou]);
  const abrir = useCallback((id: string, pronto: () => void) => {
    const k = vivo.current.pastas.findIndex((p) => p.id === id), el = palco.current, m = motor.current; if (k < 0 || !el || !m) return pronto();
    const r = el.getBoundingClientRect(); if (r.bottom < 260) return pronto(); // a gaveta está fora da tela: abre direto
    m.sobe(k, () => folhaVirarPagina(el.querySelectorAll<HTMLElement>("[data-pasta]")[k]?.querySelector<HTMLElement>(".aq-folha") ?? null, pronto));
  }, []);
  useImperativeHandle(ref, () => ({ abrir }), [abrir]);
  const p = pastas[Math.min(i, pastas.length - 1)];
  return (
    <div className="aq-gaveta">
      <picture className="aq-sala aq-claro"><source media="(min-width:480px)" srcSet="/estudo/arquivo/sala-g-claro.webp" /><img src="/estudo/arquivo/sala-p-claro.webp" alt="" fetchPriority="high" /></picture>
      <picture className="aq-sala aq-escuro"><source media="(min-width:480px)" srcSet="/estudo/arquivo/sala-g-escuro.webp" /><img src="/estudo/arquivo/sala-p-escuro.webp" alt="" loading="lazy" /></picture>
      <div ref={palco} className="aq-palco">
        {pastas.map((x, k) => (
          <button key={x.id} type="button" data-pasta="" data-testid="card-pasta" tabIndex={k === i ? 0 : -1} aria-hidden={k < i ? true : undefined} data-frente={k === i ? "" : undefined}
            aria-label={k === i ? `Abrir a pasta ${x.nome}, ${plural(x.aulas.length, "aula", "aulas")}, ${x.pct}% concluído${x.proxima ? `, a seguir: ${x.proxima.title}` : ""}` : `Trazer para a frente: ${x.nome}`}>
            <Pasta nome={x.nome} cor={x.cor} simbolo={x.simbolo} pos={k}
              folha={x.aulas.slice(0, 5).map((t) => <span key={t.id} data-ok={isStudied(t) ? "" : undefined}>{t.title}</span>)}>
              <strong data-longo={x.nome.length > 17 ? "" : undefined} style={maior(x.nome)}>{x.nome}</strong>
              <span className="aq-capa-prox">{!x.aulas.length ? "Ainda sem aulas" : x.proxima ? x.proxima.title : "Tudo concluído"}</span>
              <span className="aq-capa-pe"><Casas feitas={x.feitas} partes={x.partes} /><b>{ganhou.has(x.id) && <i />}{x.pct}%</b></span>
            </Pasta>
          </button>
        ))}
        {!pastas.length && <p className="aq-oca">Gaveta vazia</p>}
      </div>
      <picture className="aq-frente aq-claro"><img src="/estudo/arquivo/frente-claro.webp" alt="" /></picture><picture className="aq-frente aq-escuro"><img src="/estudo/arquivo/frente-escuro.webp" alt="" loading="lazy" /></picture>
      {p && (
        <div className="aq-etiqueta">
          <span aria-hidden="true"><b key={i}>{i + 1}</b> de {pastas.length} <ChevronDown /></span>
          <select aria-label="Ir para a pasta" value={p.id} onChange={(e) => motor.current?.ir(pastas.findIndex((x) => x.id === e.target.value))}>{pastas.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}</select>
        </div>
      )}
      {pastas.length > 1 && <input className="aq-guia" type="range" min={0} max={pastas.length - 1} step={1} value={i} onChange={(e) => motor.current?.ir(Number(e.target.value))} aria-label="Folhear as pastas" aria-valuetext={p ? `${p.nome}, ${p.pct}% concluído` : undefined} />}
    </div>
  );
}
export { SOLTAS, TOM };
