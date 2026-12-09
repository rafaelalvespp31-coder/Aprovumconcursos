import Image from "next/image";
import Link from "next/link";
import { OFFERS, installmentOf } from "@/domain/plans/offers";
import { AssinarProvider, BotaoAssinar } from "./assinar";
import "./vitrine.css";

/**
 * Página pública (aprovumconcursos.com.br): promessa, os 7 pilares do app e preço, tudo leve e claro.
 * As artes dos cartões saem da arte oficial; textos e preço são reais (preço vem de OFFERS).
 */
const CARTOES = [
  { k: "concursos", t: "Concursos", d: "Os principais concursos do país." },
  { k: "materias", t: "Matérias", d: "Conteúdo completo e atualizado." },
  { k: "mentor", t: "Mentor IA", d: "Seu mentor inteligente 24h." },
  { k: "redacao", t: "Laboratório de Redação", d: "Escreva, receba correções e evolua na sua redação." },
  { k: "aulas", t: "Minhas Aulas", d: "Estudo progressivo por módulos e visual." },
  { k: "jogo", t: "Modo Jogo", d: "Aprender também pode ser divertido." },
  { k: "questoes", t: "Questões e Simulados", d: "Pratique e teste seus conhecimentos.", largo: true },
] as const;

const Seta = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
);

export function Vitrine({ publicKey = null, refCupom = null }: { publicKey?: string | null; refCupom?: string | null }) {
  const o = OFFERS.vitalicio;
  const inst = installmentOf("vitalicio");
  return (
    <AssinarProvider publicKey={publicKey} refCupom={refCupom}>
    <main id="conteudo" className="vt">
      <div className="vt-in">
        <header className="vt-topo">
          <Image src="/images/aprovum-lockup.png" alt="Aprovum Concursos" width={1312} height={200} priority className="vt-logo" />
          <nav className="vt-acesso" aria-label="Acesso à conta">
            <span className="vt-ec"><Link href="/entrar">Entrar</Link><i aria-hidden="true">/</i><Link href="/cadastro">Cadastrar</Link></span>
            <BotaoAssinar className="vt-cta vt-cta-s vt-cta-topo">Assinar agora <Seta /></BotaoAssinar>
          </nav>
        </header>

        <section className="vt-hero">
          <i className="vt-traco" aria-hidden="true" />
          <h1>
            <span className="l">Sua aprovação</span>
            <span className="b">começa <em>aqui.</em></span>
          </h1>
          <p className="vt-lema">Estude. Evolua. <em>Conquiste.</em></p>
          <p className="vt-sub">A plataforma completa para você se preparar com inteligência, foco e <strong>resultado</strong>.</p>
        </section>

        <section className="vt-grade" aria-label="O que você encontra no Aprovum">
          {CARTOES.map((c) => (
            <Link key={c.k} href="/cadastro" className={`vt-card${"largo" in c ? " largo" : ""}`}>
              <Image src={`/vitrine/${c.k}.webp`} alt="" width={660} height={450} className="vt-arte" sizes="(max-width:700px) 40vw, 260px" />
              <span className="vt-txt">
                <i aria-hidden="true" />
                <b>{c.t}</b>
                <small>{c.d}</small>
              </span>
              <span className="vt-go" aria-hidden="true"><Seta /></span>
            </Link>
          ))}
        </section>

        <p className="vt-ja">Já tem conta? <Link href="/entrar">Entrar</Link></p>
      </div>

      <div className="vt-barra">
        <div className="vt-barra-in">
          <p className="vt-preco"><span>{inst ? "" : "R$"}</span><b>{inst ? inst.value : o.price}</b><small>{inst ? `em até ${inst.count}x · ou ${o.price} à vista` : o.per}</small></p>
          <BotaoAssinar className="vt-cta vt-cta-g">Assinar agora <Seta /></BotaoAssinar>
        </div>
      </div>
    </main>
    </AssinarProvider>
  );
}
