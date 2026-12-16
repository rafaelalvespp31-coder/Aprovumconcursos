import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { OFFERS, PROMO_ATE, installmentOf, promoAtiva } from "@/domain/plans/offers";
import { Contagem } from "./contagem";
import { AssinarProvider, BotaoAssinar } from "./assinar";
import "./vitrine.css";

/** Os sete pilares do app (textos da primeira vitrine; artes em /public/vitrine). */
const RECURSOS = [
  { k: "concursos", t: "Concursos", d: "Os principais concursos do país.", w: 484, h: 444 },
  { k: "materias", t: "Matérias", d: "Conteúdo completo e atualizado.", w: 440, h: 444 },
  { k: "mentor", t: "Mentor IA", d: "Seu mentor inteligente 24h.", w: 448, h: 420 },
  { k: "redacao", t: "Laboratório de Redação", d: "Escreva, receba correções e evolua na sua redação.", w: 464, h: 420 },
  { k: "aulas", t: "Minhas Aulas", d: "Estudo progressivo por módulos e visual.", w: 464, h: 376 },
  { k: "jogo", t: "Modo Jogo", d: "Aprender também pode ser divertido.", w: 464, h: 372 },
  { k: "questoes", t: "Questões e Simulados", d: "Pratique e teste seus conhecimentos.", w: 652, h: 304, largo: true },
] as const;

const Seta = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
);
const Escudo = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
);

/**
 * Primeira página pública. No topo, a arte oficial da oferta, 100% fiel, com o botão "ASSINAR AGORA" da própria arte como
 * área de clique (abre o popup de cadastro/login e pagamento). Abaixo dela (no desktop, ao lado, com a arte fixa), o que o
 * acesso inclui, a garantia de 7 dias e o fechamento com o preço. Preço e parcela vêm de OFFERS; nenhum dado inventado.
 */
export function Vitrine({ publicKey = null, refCupom = null }: { publicKey?: string | null; refCupom?: string | null }) {
  const o = OFFERS.vitalicio;
  const inst = installmentOf("vitalicio");
  const msg = encodeURIComponent(`Olha essa oferta do Aprovum Concursos: curso completo com mentoria, plano de estudo e Raio X. ${inst ? `${inst.count}x de ${inst.value}` : o.price} ou ${o.price} à vista. aprovumconcursos.com.br`);
  return (
    <AssinarProvider publicKey={publicKey} refCupom={refCupom}>
      <main id="conteudo" className="of">
        <link rel="preload" as="image" href="/vitrine/oferta.webp" />
        {promoAtiva() && (
          <BotaoAssinar className="of-faixa">
            <span className="of-ponto" aria-hidden="true" />
            <span className="of-ft">Promoção acaba em</span>
            <Contagem ate={PROMO_ATE} className="of-tempo" />
            <span className="of-fs" aria-hidden="true">›</span>
          </BotaoAssinar>
        )}

        <header className="of-topo">
          <Link href="/" className="of-marca" aria-label="Aprovum Concursos, início">
            <Image src="/images/aprovum-lockup.png" alt="" width={1312} height={200} priority />
          </Link>
          <Link href="/entrar" className="of-entrar">Entrar</Link>
        </header>

        <div className="of-palco">
          <div className="of-col-arte">
            <h1 className="sr-only">Aprovum Concursos: assine agora e garanta o curso completo da Polícia Civil de Minas Gerais</h1>
            <div className="of-arte" role="img" aria-label={`Assine agora e garanta. Concurso autorizado: Polícia Civil Minas Gerais, PCMG. Curso completo com mentoria, plano de estudo e Raio X. Apenas ${inst ? `${inst.value} em até ${inst.count}x` : o.price}, ou ${o.price} à vista. Compra segura, acesso imediato, sua aprovação em primeiro lugar.`}>
              <div className="of-b topo" style={{ "--d": "0s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b card c" style={{ "--d": "0.12s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b curso" style={{ "--d": "0.3s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b preco p" style={{ "--d": "0.45s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b ou" style={{ "--d": "0.6s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b cta c" style={{ "--d": "0.75s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b t1" style={{ "--d": "0.95s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b t2" style={{ "--d": "1.05s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b t3" style={{ "--d": "1.15s" } as CSSProperties} aria-hidden="true" />
              <div className="of-b fim" style={{ "--d": "0s" } as CSSProperties} aria-hidden="true" />
              <BotaoAssinar className="of-cta"><span className="sr-only">Assinar agora</span></BotaoAssinar>
            </div>
          </div>

          <div className="of-conteudo">
            <section className="of-sec" aria-labelledby="of-recursos-t">
              <p className="of-kicker of-rv">Tudo incluído no acesso vitalício</p>
              <h2 id="of-recursos-t" className="of-h2 of-rv">O que você encontra no <span>Aprovum</span></h2>
              <ul className="of-grade">
                {RECURSOS.map((r) => (
                  <li key={r.k} className={`of-card of-rv${"largo" in r ? " largo" : ""}`}>
                    <Image src={`/vitrine/${r.k}.webp`} alt="" width={r.w} height={r.h} sizes="(max-width: 640px) 46vw, 280px" className="of-card-arte" />
                    <span className="of-card-txt">
                      <b>{r.t}</b>
                      <small>{r.d}</small>
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="of-garantia of-rv" aria-labelledby="of-garantia-t">
              <span className="of-garantia-icone"><Escudo /></span>
              <div>
                <h2 id="of-garantia-t">Garantia de 7 dias</h2>
                <p>Desistiu em até 7 dias corridos da compra? Devolvemos 100% do valor pago, pelo mesmo meio de pagamento, sem perguntar o motivo.</p>
                <Link href="/reembolso">Ver a política de reembolso</Link>
              </div>
            </section>

            <section className="of-fecho of-rv" aria-labelledby="of-fecho-t">
              <p className="of-kicker">Pague uma vez, estude para sempre</p>
              <h2 id="of-fecho-t" className="of-fecho-t">Acesso vitalício</h2>
              {inst ? (
                <p className="of-fecho-preco">
                  <small>{inst.count}x de</small> <b>{inst.value}</b>
                </p>
              ) : (
                <p className="of-fecho-preco"><b>{o.price}</b></p>
              )}
              <p className="of-fecho-vista">{inst ? `ou ${o.price} à vista · ` : ""}Pix ou cartão</p>
              <BotaoAssinar className="of-fecho-btn">Assinar agora <Seta /></BotaoAssinar>
            </section>

            <div className="of-fim">
              <a className="of-zap" href="https://wa.me/5521965706247" target="_blank" rel="noreferrer">
                <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M16.04 3C9.4 3 4 8.38 4 15.01c0 2.12.55 4.19 1.6 6.01L4 29l8.17-1.57a12.03 12.03 0 0 0 3.87.63h.01C22.68 28.06 28 22.68 28 16.05 28 9.4 22.68 3 16.04 3Zm0 22.03h-.01c-1.2 0-2.38-.32-3.4-.93l-.24-.15-4.85.93.96-4.73-.16-.25a9.9 9.9 0 0 1-1.52-5.3c0-5.5 4.5-9.97 10.04-9.97 5.5 0 9.95 4.47 9.95 9.97 0 5.5-4.45 10.43-9.95 10.43Zm5.46-7.46c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.88.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>
                Fale Conosco
              </a>
              <p className="of-rodape">
                <Link href="/entrar">Já tenho conta · Entrar</Link>
                <span aria-hidden="true">/</span>
                <a href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer">Compartilhar</a>
              </p>
              <nav className="of-legal" aria-label="Informações legais">
                <Link href="/termos">Termos de uso</Link>
                <Link href="/privacidade">Privacidade</Link>
                <Link href="/reembolso">Reembolso</Link>
                <Link href="/cookies">Cookies</Link>
              </nav>
            </div>
          </div>
        </div>
      </main>
    </AssinarProvider>
  );
}
