"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronRight, FolderInput, ListChecks, SlidersHorizontal } from "lucide-react";
import { isStudied, TrailRow } from "@/app/(app)/trilhas/folder-board";
import { moveTrailAction, type FolderResult } from "@/app/(app)/trilhas/folder-actions";
import { dataCurta, plural, type EstudoFolder, type EstudoTrail } from "./base";
import { Viva } from "@/components/concursos-palco/viva";
import { gsap } from "@/motion/gsap";
import { Casas } from "./arquivo/gaveta";
import { calmo } from "./arquivo/folhear";
import { corDaPasta, porcento, simboloDe, somar, TOM } from "./arquivo/dados";

interface Props {
  /** null = área "Sem pasta". */
  pasta: EstudoFolder | null;
  aulas: EstudoTrail[];
  folders: EstudoFolder[];
  pending: boolean;
  modoInicial?: Modo;
  act: (fn: () => Promise<FolderResult>, after?: () => void) => void;
  onVoltar: () => void;
  /** Aula em andamento e o endereço que continua direto nela. */
  atual: string | null;
  continueHref: string | null;
}
type Modo = "ver" | "organizar" | "selecionar";

/** Visão interna da pasta: resumo, lista de aulas e os modos de organização (mesmas ações de sempre). */
export function PastaAberta({ pasta, aulas, folders, pending, modoInicial = "ver", act, onVoltar, atual, continueHref }: Props) {
  const [modo, setModo] = useState<Modo>(modoInicial);
  const [marcadas, setMarcadas] = useState<Set<string>>(new Set());
  const [destino, setDestino] = useState("");
  const proxima = aulas.find((t) => !isStudied(t)), cor = corDaPasta(pasta), nome = pasta?.name ?? "Sem pasta", { feitas, partes } = somar(aulas), prontas = aulas.filter(isStudied).length;
  const raiz = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const r = raiz.current; if (!r || calmo()) return;
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power4.out" } })
        .fromTo(".aq-dorso-simbolo", { rotation: -24, scale: 1.35, opacity: 0 }, { rotation: 0, scale: 1, opacity: 1, duration: 1.1, clearProps: "transform,opacity" }, 0.1)
        .fromTo(".aq-dorso-pe>*", { y: 34, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, stagger: 0.07, clearProps: "transform,opacity" }, 0.3)
        .fromTo(".aq-maco", { y: 90 }, { y: 0, duration: 0.85, clearProps: "transform" }, 0.12)
        .fromTo(".aq-maco li", { y: 40, rotationX: -38, opacity: 0, transformOrigin: "50% 0" }, { y: 0, rotationX: 0, opacity: 1, duration: 0.62, stagger: { each: 0.06, amount: 0.4 }, clearProps: "transform,opacity" }, 0.26);
    }, r);
    return () => ctx.revert();
  }, []);
  const destinos = folders.filter((f) => f.id !== pasta?.id);
  const marcar = (id: string) =>
    setMarcadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const moverMarcadas = () => {
    const ids = [...marcadas];
    const alvo = destino === "__fora" ? null : destino;
    act(
      async () => {
        for (const id of ids) {
          const r = await moveTrailAction(id, alvo);
          if (!r.ok) return r;
        }
        return { ok: true };
      },
      () => {
        setMarcadas(new Set());
        setDestino("");
        setModo("ver");
      },
    );
  };
  const trocar = (m: Modo) => {
    setModo(modo === m ? "ver" : m);
    setMarcadas(new Set());
  };

  return (
    <section ref={raiz} className="aq-aberta" style={{ "--pc": TOM[cor].c, "--pl": TOM[cor].l } as React.CSSProperties} aria-label={pasta ? `Pasta ${pasta.name}` : "Aulas sem pasta"} data-testid="pasta-aberta">
      <header className="aq-dorso">
        {/* eslint-disable-next-line @next/next/no-img-element -- quadro próprio */}
        <img className="aq-dorso-simbolo" src={`/estudo/arquivo/s-${pasta ? simboloDe(pasta.name, pasta.icon) : "livro"}.webp`} alt="" width={360} height={360} />
        <button type="button" className="aq-voltar" onClick={onVoltar}><ArrowLeft aria-hidden /> Todas as pastas</button>
        <h1 style={{ "--letras": Math.max(...nome.split(/\s+/).map((x) => x.length), 7) } as React.CSSProperties}><Viva texto={nome} de={52} ponto={false} /></h1>
        <div className="aq-dorso-pe">
          {partes > 0 && <p className="aq-dorso-pct"><b>{porcento(feitas, partes)}%</b><span>{feitas} de {plural(partes, "parte estudada", "partes estudadas")}<br />{prontas} de {plural(aulas.length, "aula concluída", "aulas concluídas")}</span></p>}
          {partes > 0 && <Casas feitas={feitas} partes={partes} />}
          {proxima && <Link href={proxima.id === atual && continueHref ? continueHref : `/trilhas/${proxima.id}`} className="aq-tecla aq-osso aq-larga" data-testid="pasta-continuar"><b>{proxima.progress.done > 0 ? "Continuar" : "Começar"}</b><span>{proxima.title}</span></Link>}
        </div>
      </header>

      <div className="aq-maco">
      {aulas.length > 0 && (
        <div className="aq-modos" role="group" aria-label="Opções de organização">
          <button type="button" className="aq-tecla aq-osso" aria-pressed={modo === "organizar"} onClick={() => trocar("organizar")}><SlidersHorizontal aria-hidden /> Organizar</button>
          <button type="button" className="aq-tecla aq-osso" aria-pressed={modo === "selecionar"} onClick={() => trocar("selecionar")}><ListChecks aria-hidden /> Selecionar várias</button>
        </div>
      )}

      {aulas.length === 0 ? (
        <p className="aq-aviso">
          {pasta ? "Nenhuma aula aqui ainda. Abra “Sem pasta” e mova as aulas para cá, ou use “Mover para…” em qualquer aula." : "Tudo organizado: nenhuma aula fora de uma pasta."}
        </p>
      ) : modo === "organizar" ? (
        <ol className="aq-organizar" data-testid="lista-aulas">
          {aulas.map((t, i) => (
            <TrailRow key={t.id} trail={t} folders={folders} pending={pending} act={act} order={pasta ? { i, total: aulas.length } : undefined} />
          ))}
        </ol>
      ) : (
        <ol className="aq-aulas" data-testid="lista-aulas">
          {aulas.map((t, i) => {
            const feito = isStudied(t);
            const conteudo = (
              <>
                <span className="aq-linha-txt">
                  <b>{t.title}</b>
                  <small>{t.bancaLabel}, {t.lastStudiedAt ? `estudada em ${dataCurta(t.lastStudiedAt)}` : "ainda não estudada"}{!feito && t.status.tone !== "verde" ? `, ${t.status.label.toLowerCase()}` : ""}</small>
                  <Casas feitas={t.progress.done} partes={t.progress.total} />
                </span>
                <span className="aq-linha-n">{feito ? <><Check size={18} strokeWidth={3} aria-hidden /> Concluída</> : t.progress.total ? <><b>{t.progress.done}</b> de {t.progress.total}</> : "Nova"}</span>
              </>
            );
            return (
              <li key={t.id} style={{ "--i": Math.min(i, 10) } as React.CSSProperties} data-seguir={t.id === proxima?.id ? "" : undefined} data-estudado={feito ? "sim" : undefined}>
                {modo === "selecionar" ? (
                  <label className="aq-linha">
                    <input type="checkbox" checked={marcadas.has(t.id)} onChange={() => marcar(t.id)} />
                    <span className="aq-caixa" aria-hidden><Check size={14} strokeWidth={3.5} /></span>
                    {conteudo}
                  </label>
                ) : (
                  <Link href={`/trilhas/${t.id}`} className="aq-linha">
                    {conteudo}
                    <ChevronRight size={18} className="aq-linha-seta" aria-hidden />
                  </Link>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {modo === "selecionar" && aulas.length > 0 && (
        <div className="aq-lote" data-testid="mover-lote">
          <span>{plural(marcadas.size, "selecionada", "selecionadas")}</span>
          <button type="button" className="aq-lote-todas" onClick={() => setMarcadas(marcadas.size === aulas.length ? new Set() : new Set(aulas.map((t) => t.id)))}>
            {marcadas.size === aulas.length ? "Limpar" : "Todas"}
          </button>
          <select value={destino} onChange={(e) => setDestino(e.target.value)} aria-label="Mover para">
            <option value="">Mover para…</option>
            {destinos.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            {pasta && <option value="__fora">Tirar da pasta</option>}
          </select>
          <button type="button" className="aq-tecla aq-verm" disabled={pending || !marcadas.size || !destino} onClick={moverMarcadas}>
            <FolderInput size={16} aria-hidden /> {pending ? "Movendo…" : "Mover"}
          </button>
        </div>
      )}
      </div>
    </section>
  );
}
