"use client";

import Link from "next/link";
import { Suspense, use, useEffect, useRef, useSyncExternalStore } from "react";
import { FilmeCard } from "./filme-card";
import { montarLaca } from "./laca";

/** O que a página inicial sabe do aluno: o nome e a aula em andamento (null = ainda não começou nenhuma). */
export interface AgoraDoAluno { nome: string | null; aula: { href: string; titulo: string; estudo: string; feitas: number; total: number; minutos: number } | null }

const Seta = ({ t = 18 }: { t?: number }) => <svg viewBox="0 0 24 24" width={t} height={t} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
const EXTRAS = [{ nome: "Desempenho", href: "/desempenho" }, { nome: "Plano", rotulo: "Plano de estudos", href: "/meu-plano-de-estudo" }, { nome: "Relatórios", href: "/meu-plano-de-estudo/desempenho" }];

const SIRENE = { pasta: "sirene", quadros: 18, volta: true }, LIVROS = { pasta: "livros", quadros: 24 };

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
      <p className="in-agora-t">{a.titulo}</p>
      <p className="in-agora-s">{a.estudo}</p>
      <div className="in-agora-pe"><Regua feitas={a.feitas} total={a.total} /><span>{a.feitas} de {a.total}{a.minutos > 0 && ` · ${a.minutos} min`}</span></div>
      <Link href={a.href} className="in-cobre" aria-label={`Continuar: ${a.titulo}`} data-testid="inicio-agora" />
    </>
  );
}

/** A cena que preenche a placa e o reflexo da luz de estúdio, que corre com a rolagem. */
const Cena = ({ src }: { src: string }) => (
  <span className="in-cena" aria-hidden="true">
    {/* eslint-disable-next-line @next/next/no-img-element -- arte decorativa, já em WebP no tamanho de uso */}
    <img src={src} alt="" loading="lazy" decoding="async" draggable={false} />
    <i />
  </span>
);

/** Página inicial abaixo da esfera: primeiro o que fazer agora, depois os três destinos. Concursos e Matérias são dois cards altos com um filme em 3D que responde à rolagem e ao dedo. */
export function Acessos({ dados }: { dados: Promise<AgoraDoAluno> }) {
  const grade = useRef<HTMLDivElement>(null);
  useEffect(() => (grade.current ? montarLaca(grade.current) : undefined), []);
  return (
    <section className="in-acessos" id="acessos" aria-labelledby="in-t">
      <Suspense fallback={<h2 id="in-t" className="in-espera">Olá. <b>Carregando seu estudo.</b></h2>}><Titulo dados={dados} /></Suspense>
      <div ref={grade} className="in-grade">
        <article className="in-cel in-agora" data-cel="folhas">
          <Cena src="/inicio/laca-aula.webp" />
          <div className="in-t in-agora-c"><Suspense fallback={<span className="in-sr" role="status">Carregando sua aula</span>}><Agora dados={dados} /></Suspense></div>
          <i className="in-lente in-t" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 5.200v13.600a1 1 0 0 0 1.530.850l10.900-6.800a1 1 0 0 0 0-1.700L9.530 4.350A1 1 0 0 0 8 5.200z" /></svg></i>
        </article>
        <article className="in-cel in-q" data-cel="sirene">
          <FilmeCard filme={SIRENE} />
          <h3 className="in-t"><Link href="/concursos" className="in-link">Concursos</Link></h3><p className="in-t">Policiais</p>
          <i className="in-lente in-t" aria-hidden="true"><Seta /></i>
        </article>
        <article className="in-cel in-q" data-cel="livros">
          <FilmeCard filme={LIVROS} />
          <h3 className="in-t"><Link href="/materias" className="in-link">Matérias</Link></h3><p className="in-t">Por disciplina</p>
          <i className="in-lente in-t" aria-hidden="true"><Seta /></i>
        </article>
        <article className="in-cel in-largo" data-cel="laminas">
          <Cena src="/inicio/laca-pasta.webp" />
          <h3 className="in-t"><Link href="/trilhas" className="in-link">Meu Estudo</Link></h3>
          <div className="in-extras in-t">{EXTRAS.map((x) => <Link key={x.href} href={x.href} aria-label={x.rotulo}>{x.nome}</Link>)}</div>
          <i className="in-lente in-t" aria-hidden="true"><Seta /></i>
        </article>
      </div>
    </section>
  );
}
