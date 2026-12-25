"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ArrowRight, BookOpen, Brain, ChevronRight, CircleAlert, PencilLine, Zap } from "lucide-react";
import type { PreparationTree } from "@/server/services/edital-view";
import { DeletePrep } from "./delete-prep";
import { orgImageFor } from "@/domain/edital/org-images";
import { orgInitials } from "./org-emblem";
import "./card-edital.css";

/** Divide o nome do órgão em "linha de apoio" + "destaque" (ex.: "Prefeitura Municipal de" + "Paulínia"). */
export function splitName(name: string): { apoio: string; destaque: string } {
  const w = name.trim().split(/\s+/).filter(Boolean);
  if (w.length <= 1) return { apoio: "", destaque: w[0] ?? "" };
  const prep = new Set(["de", "da", "do", "das", "dos"]);
  for (let i = w.length - 2; i >= 0; i--) {
    if (prep.has(w[i]!.toLowerCase()) && w.length - i - 1 <= 3) return { apoio: w.slice(0, i + 1).join(" "), destaque: w.slice(i + 1).join(" ") };
  }
  return { apoio: w.slice(0, -1).join(" "), destaque: w[w.length - 1]! };
}

/** Gabarito do progresso: cada bolha vale 5% do edital. */
const BOLHAS = 20;

type Props = {
  tree: PreparationTree;
  save: (f: FormData) => Promise<void>;
  start: (s: { error?: string }) => Promise<{ error?: string }>;
  editing?: boolean;
};

/** Card principal do edital: um cartão de convocação com canhoto. O corpo diz qual é o concurso e leva ao estudo; o canhoto mostra o progresso como um gabarito. */
export function CardEdital({ tree, save, start, editing = false }: Props) {
  const { prep, totals } = tree;
  const [startState, startAction, starting] = useActionState(start, {});
  const [edit, setEdit] = useState(editing);
  const started = !!(prep.stats as { studyFolderId?: string }).studyFolderId;
  const base = `/meu-concurso/${prep.id}`;
  const created = new Date(prep.createdAt).toLocaleDateString("pt-BR");
  const org = orgImageFor(prep.contestName, prep.roleName, prep.title);
  const nomeOrgao = org?.nome ?? prep.title;
  const sigla = orgInitials(prep.contestName ?? prep.title);
  const simbolo = prep.orgLogo ?? org?.logo;
  const pct = Math.max(0, Math.min(100, totals.pct));
  const semAulas = totals.lessonsAvailable === 0;
  const rotulo = starting ? "MONTANDO SEUS ESTUDOS…" : started ? "ABRIR MEUS ESTUDOS DESTE CONCURSO" : "COMEÇAR ESTUDO";
  const dados: Array<[string, string | number | null | undefined, string]> = [
    ["Cargo", prep.roleName, "Não informado"],
    ["Banca", prep.board, "Não informada"],
    ["Ano", prep.year, "Não informado"],
    ["Criada em", created, ""],
  ];

  return (
    <div className="vc-wrap" data-testid="card-edital">
      <article className="vc" data-tilt={edit ? undefined : "3.5"} aria-label={`Edital ${nomeOrgao}`}>
        <div className="vc-corpo">
          {org && <div className="vc-arte" aria-hidden style={{ backgroundImage: `url(${org.card})` }} />}

          <header className="vc-id">
            <span className="vc-brasao" data-oficial={!prep.orgLogo && org ? 1 : undefined}>
              {/* eslint-disable-next-line @next/next/no-img-element -- brasão do próprio edital (data URL) ou do órgão */}
              {simbolo ? <img src={simbolo} alt={`Símbolo de ${prep.contestName ?? prep.title}`} width={96} height={96} /> : <b aria-hidden style={{ ["--n" as string]: Math.max(2, sigla.length) }}>{sigla}</b>}
            </span>
            <div className="vc-nome">
              <span className="vc-sr">Concurso público</span>
              <h1 className="vc-orgao">{nomeOrgao}</h1>
            </div>
          </header>

          <dl className="vc-info">
            {dados.map(([nome, valor, vazio]) => (
              <div key={nome}><dt>{nome}</dt><dd data-vazio={valor ? undefined : 1}>{valor || vazio}</dd></div>
            ))}
          </dl>

          <form action={startAction} className="vc-form">
            <button type="submit" className="vc-cta" disabled={starting || semAulas} aria-busy={starting} data-testid="comecar-estudo">
              <BookOpen aria-hidden /><span>{rotulo}</span><ArrowRight aria-hidden />
            </button>
            <p className="vc-expl">
              {semAulas
                ? "Ainda não há aulas no catálogo para este edital."
                : started
                  ? <>Suas aulas deste edital estão numa pasta em <b>Meus estudos</b>, separadas por matéria.</>
                  : <>Reúne as {totals.lessonsAvailable} aulas deste edital numa pasta em <b>Meus estudos</b>, separadas por matéria.</>}
            </p>
            {startState.error && <p role="alert" className="vc-erro"><CircleAlert aria-hidden />{startState.error}</p>}
          </form>
        </div>

        <div className="vc-canhoto">
          <section className="vc-prog" aria-label="Seu progresso geral">
            <h2>Seu progresso geral</h2>
            <p className="vc-pct"><b>{pct}<small>%</small></b><span>concluído</span></p>
            <span className="vc-gabarito" role="progressbar" aria-label="Progresso geral do edital" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
              {Array.from({ length: BOLHAS }, (_, i) => (
                <i key={i} style={{ ["--i" as string]: i, ["--cheio" as string]: Math.max(0, Math.min(1, (pct * BOLHAS) / 100 - i)) }} />
              ))}
            </span>
            {totals.topics > 0 && <p className="vc-topicos">{totals.done} de {totals.topics} tópicos concluídos</p>}
          </section>

          <nav className="vc-atalhos" aria-label="Atalhos do edital">
            <Link href={`${base}?aba=raiox`}><Brain aria-hidden /><span><b>Estudo inteligente</b><small>Aproveite o conteúdo com a metodologia APROVUM</small></span><ChevronRight aria-hidden /></Link>
            <Link href={`${base}?aba=aulas`}><Zap aria-hidden /><span><b>Acesso rápido</b><small>Tudo em um só lugar</small></span><ChevronRight aria-hidden /></Link>
          </nav>

          <div className="vc-gestao">
            <button type="button" className="vc-btn" onClick={() => setEdit((v) => !v)} aria-expanded={edit}>
              <PencilLine aria-hidden /><span>{edit ? "Fechar edição" : "Corrigir informações"}</span>
            </button>
            <DeletePrep id={prep.id} redirectTo="/concursos" tatico />
          </div>
        </div>

        {edit && (
          <form action={async (f) => { await save(f); setEdit(false); }} className="vc-edit" aria-label="Corrigir informações">
            <label><span>Nome do concurso</span><input name="contestName" defaultValue={prep.contestName ?? ""} maxLength={160} /></label>
            <label><span>Cargo pretendido</span><input name="roleName" defaultValue={prep.roleName ?? ""} maxLength={160} placeholder="Ex: Guarda Civil Municipal" autoFocus={editing && !prep.roleName} /></label>
            <label><span>Banca</span><input name="board" defaultValue={prep.board ?? ""} maxLength={80} /></label>
            <label><span>Ano</span><input name="year" defaultValue={prep.year ?? ""} inputMode="numeric" maxLength={4} /></label>
            <button type="submit" className="vc-salvar">SALVAR</button>
          </form>
        )}
      </article>
    </div>
  );
}
