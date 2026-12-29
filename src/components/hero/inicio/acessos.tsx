"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useRef, useSyncExternalStore } from "react";
import { CARREIRAS } from "@/domain/concursos-busca";
import { FilmeCard } from "./filme-card";
import { montarLaca } from "./laca";
import { Card4D, type Item4D } from "./quarta/card-4d";

/** O que a página inicial sabe do aluno: o nome e a aula em andamento (null = ainda não começou nenhuma). */
export interface AgoraDoAluno { nome: string | null; aula: { href: string; titulo: string; estudo: string; feitas: number; total: number; minutos: number } | null }

const Seta = ({ t = 18 }: { t?: number }) => <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const EXTRAS = [{ nome: "Desempenho", href: "/desempenho" }, { nome: "Plano", rotulo: "Plano de estudos", href: "/meu-plano-de-estudo" }, { nome: "Relatórios", href: "/meu-plano-de-estudo/desempenho" }];

const AULA = { pasta: "aula", quadros: 24, w: 720, h: 450, cartaz: 12 }, PASTAS = { pasta: "pastas", quadros: 18, w: 800, h: 218, cartaz: 9 };

// cada passo do sólido é um destino de verdade: a lista já filtrada pela carreira ou pela disciplina
const CARREIRAS_4D: Item4D[] = CARREIRAS.filter((c) => c.id !== "outras").map((c) => ({ nome: c.label, href: `/concursos/lista?carreira=${c.id}` }));
const MATERIAS_4D: Item4D[] = ["Direito Penal", "Processual Penal", "Direito Constitucional", "Direito Administrativo", "Língua Portuguesa", "Raciocínio Lógico", "Informática", "Direitos Humanos"].map((nome) => ({ nome, href: `/materias?busca=${encodeURIComponent(nome)}` }));

const nada = () => () => {};
const saudacao = () => { const h = new Date().getHours(); return h >= 5 && h < 12 ? "Bom dia" : h >= 12 && h < 18 ? "Boa tarde" : "Boa noite"; };

function Titulo({ dados }: { dados: Promise<AgoraDoAluno> }) {
  const { nome, aula } = use(dados), oi = useSyncExternalStore(nada, saudacao, () => "Olá");
  return <h2 id="in-t">{oi}{nome ? `, ${nome}` : ""}. <b>{aula ? "Sua aula está te esperando." : "Por onde você quer começar?"}</b></h2>;
}

/** A régua: cada traço é uma parte da aula; aceso = estudada. */
function Regua({ feitas, total }: { feitas: number; total: number }) {
  const n = Math.min(24, Math.max(1, total)), a = Math.min(feitas >= total ? n : n - 1, Math.max(feitas ? 1 : 0, Math.round((feitas / Math.max(1, total)) * n)));
  return <span className="in-regua" aria-hidden="true">{Array.from({ length: n }, (_, i) => <i key={i} data-ok={i < a ? "" : undefined} data-vez={i === a ? "" : undefined} />)}</span>;
}

function Agora({ dados }: { dados: Promise<AgoraDoAluno> }) {
  const { aula: a } = use(dados);
  if (!a) return <><p className="in-agora-t">Monte seu primeiro estudo</p><p className="in-agora-s">Diga o assunto e a banca: suas aulas ficam aqui.</p><Link href="/nova-trilha" className="in-cobre" aria-label="Montar meu primeiro estudo" data-testid="inicio-agora" /></>;
  return (
    <>
      <p className="in-agora-t" data-pagina={(a.feitas / Math.max(1, a.total)).toFixed(3)}>{a.titulo}</p>
      <p className="in-agora-s">{a.estudo}</p>
      <div className="in-agora-pe"><Regua feitas={a.feitas} total={a.total} /><span>{a.feitas} de {a.total}{a.minutos > 0 && ` · ${a.minutos} min`}</span></div>
      <Link href={a.href} className="in-cobre" aria-label={`Continuar: ${a.titulo}`} data-testid="inicio-agora" />
    </>
  );
}

/** Página inicial abaixo da esfera: primeiro o que fazer agora, depois os três destinos. Cada card tem um filme em 3D que responde à rolagem e ao dedo; Concursos e Matérias são sólidos vivos em quatro dimensões, e o livro da aula abre na página em que o aluno parou. */
export function Acessos({ dados }: { dados: Promise<AgoraDoAluno> }) {
  const grade = useRef<HTMLDivElement>(null);
  useEffect(() => (grade.current ? montarLaca(grade.current) : undefined), []);
  return (
    <section className="in-acessos" id="acessos" aria-labelledby="in-t">
      <Suspense fallback={<h2 id="in-t" className="in-espera">Olá. <b>Carregando seu estudo.</b></h2>}><Titulo dados={dados} /></Suspense>
      <div ref={grade} className="in-grade">
        <article className="in-cel in-agora" data-cel="folhas">
          <FilmeCard filme={AULA} />
          <div className="in-t in-agora-c"><Suspense fallback={<span className="in-sr" role="status">Carregando sua aula</span>}><Agora dados={dados} /></Suspense></div>
          <i className="in-lente in-t" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.200v13.600a1 1 0 0 0 1.530.850l10.900-6.800a1 1 0 0 0 0-1.700L9.530 4.350A1 1 0 0 0 8 5.200z" /></svg></i>
        </article>
        <Card4D forma="cubo" titulo="Concursos" href="/concursos" itens={CARREIRAS_4D} cartaz="/inicio/4d/cubo.webp" />
        <Card4D forma="fibras" titulo="Matérias" href="/materias" itens={MATERIAS_4D} cartaz="/inicio/4d/fibras.webp" />
        <article className="in-cel in-largo" data-cel="laminas">
          <FilmeCard filme={PASTAS} />
          <h3 className="in-t"><Link href="/trilhas" className="in-link">Meu Estudo</Link></h3>
          <div className="in-extras in-t">{EXTRAS.map((x) => <Link key={x.href} href={x.href} aria-label={x.rotulo}>{x.nome}</Link>)}</div>
          <i className="in-lente in-t" aria-hidden="true"><Seta /></i>
        </article>
      </div>
    </section>
  );
}
