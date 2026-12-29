"use client";

import Link from "next/link";
import { useDeferredValue, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Search, X } from "lucide-react";
import { FundoArte } from "@/components/fundo/fundo-arte";
import { filtrarMaterias, type MateriaCatalogo } from "@/domain/missao/materias";
import { acharAssuntos, dobrar, encadernar, filtrosUteis, passa, plural, type Filtro, type Volume } from "./dados";
import { Estante } from "./estante";
import { LivroAberto } from "./livro-aberto";
import "./biblioteca.css";

/** Página Matérias: uma biblioteca. A busca acha a matéria e também o assunto; a estante traz o livro; o livro se abre no sumário. */
export function Biblioteca({ materias, busca = "" }: { materias: MateriaCatalogo[]; /** termo já buscado ao chegar por um atalho */ busca?: string }) {
  const [termo, setTermo] = useState(busca), [filtro, setFiltro] = useState<Filtro>("todas"), [aberto, setAberto] = useState<{ v: Volume; de: DOMRect | null; assunto?: string } | null>(null), t = useDeferredValue(termo);
  const todos = useMemo(() => encadernar(materias), [materias]), uteis = useMemo(() => filtrosUteis(materias), [materias]);
  const vols = useMemo(() => { const ok = new Set(filtrarMaterias(materias, t).map((m) => m.slug)); return todos.filter((v) => ok.has(v.m.slug) && passa(v.m, filtro)); }, [materias, todos, t, filtro]);
  const achados = useMemo(() => acharAssuntos(materias, t), [materias, t]), exato = vols.findIndex((v) => dobrar(v.m.nome) === dobrar(t)), inicial = exato >= 0 ? exato : t ? 0 : Math.min(vols.length - 1, 1);
  const aulas = materias.reduce((s, m) => s + m.aulas, 0);
  return (
    <main className="bb" data-testid="biblioteca">
      <FundoArte arte="sala" centro=".bb-palco" />
      <header className="bb-topo">
        <Link href="/painel" className="bb-voltar" aria-label="Voltar para a tela inicial"><ArrowLeft aria-hidden /></Link>
        <h1>Matérias</h1>
        <p>{materias.length ? `${plural(materias.length, "livro", "livros")} e ${plural(aulas, "aula", "aulas")} na sua estante.` : "Sua estante ainda está vazia."}</p>
      </header>
      {materias.length > 0 && (
        <div className="bb-acha" role="search">
          <label className="bb-busca"><Search aria-hidden /><input type="search" value={termo} onChange={(e) => setTermo(e.target.value)} placeholder="Matéria ou assunto" aria-label="Buscar matéria ou assunto" enterKeyHint="search" />{termo && <button type="button" onClick={() => setTermo("")} aria-label="Limpar a busca"><X aria-hidden /></button>}</label>
          {uteis.length > 1 && <div className="bb-filtros" role="group" aria-label="Filtrar a estante">{uteis.map(([k, nome]) => <button key={k} type="button" aria-pressed={filtro === k} onClick={() => setFiltro(k)}>{nome}</button>)}</div>}
          {achados.length > 0 && (
            <div className="bb-achados">
              <h2>{plural(achados.length, "assunto encontrado", "assuntos encontrados")}</h2>
              <ul>{achados.map((a) => <li key={`${a.materia.slug}${a.assunto.titulo}`}><button type="button" onClick={() => setAberto({ v: todos.find((v) => v.m.slug === a.materia.slug)!, de: null, assunto: a.assunto.titulo })}><span><b>{a.assunto.titulo}</b><small>{a.materia.nome}, {plural(a.assunto.aulas, "aula", "aulas")}</small></span><ArrowRight aria-hidden /></button></li>)}</ul>
            </div>
          )}
        </div>
      )}
      {vols.length ? <Estante key={`${filtro}|${t}`} vols={vols} inicial={Math.max(0, inicial)} fora={aberto?.de ? aberto.v.m.slug : null} aoAbrir={(v, de) => setAberto({ v, de })} />
        : <div className="bb-vazio" role="status"><p>{materias.length ? "Nenhum livro com esse filtro." : "Não consegui carregar as matérias agora. Tente de novo em instantes."}</p>{materias.length ? <button type="button" onClick={() => { setTermo(""); setFiltro("todas"); }}>Ver a estante inteira</button> : null}</div>}
      {aberto && <LivroAberto key={aberto.v.m.slug + (aberto.assunto ?? "")} v={aberto.v} de={aberto.de} assunto={aberto.assunto} aoFechar={() => setAberto(null)} />}
    </main>
  );
}
