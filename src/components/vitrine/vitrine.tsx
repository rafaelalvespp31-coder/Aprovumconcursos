import type { CSSProperties } from "react";
import Link from "next/link";
import { OFFERS, PROMO_ATE, installmentOf, promoAtiva } from "@/domain/plans/offers";
import { Contagem } from "./contagem";
import { AssinarProvider, BotaoAssinar } from "./assinar";
import { DeskMotion } from "./desk-motion";
import { DiaDeEstudo } from "./dia-de-estudo";
import "@fontsource-variable/big-shoulders-display";
import "@fontsource-variable/inter-tight";
import "./vitrine.css";

/**
 * Primeira página pública: a arte oficial da oferta, 100% fiel, com o botão "ASSINAR AGORA" da própria arte como área de clique
 * (abre o popup de cadastro/login e pagamento). O texto fica também em leitura para leitores de tela e buscadores.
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
        <DeskMotion />
        <section className="of-desk" aria-label="Oferta Aprovum Concursos">
          <div className="of-rail"><div className="of-dwrap" data-g><div className="of-dcard" aria-hidden="true">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/vitrine/pcmg-card.webp" alt="" width={1500} height={782} decoding="async" /></div><span className="of-cap" aria-hidden="true">PCMG · Oferta</span></div></div>
          <div className="of-dtxt">
            <p data-g className="of-dk"><span />Assine agora e garanta</p>
            <p data-g className="of-dh">Curso completo</p>
            <p data-g className="of-dl"><span><b>+</b> Mentoria</span> <i /> <span><b>+</b> Plano de estudo</span> <i /> <span><b>+</b> Raio X</span></p>
            <div data-g className="of-dp">
              <p className="of-dpv"><small>Apenas</small><em>R$</em><i className="of-num" data-n={inst ? inst.value.replace("R$ ", "").split(",")[0] : "0"}>{inst ? inst.value.replace("R$ ", "").split(",")[0] : o.price}</i><sup>,{inst ? inst.value.split(",")[1] : "00"}</sup></p>
              {inst && <p className="of-dx"><small>Em até</small><b>{inst.count}x</b></p>}
            </div>
            <p data-g className="of-dou"><span>ou</span></p>
            <p data-g className="of-dav"><em>R$</em><b>{o.price.replace("R$ ", "").split(",")[0]}<sup>,{o.price.split(",")[1]}</sup></b><small>à vista</small></p>
            <BotaoAssinar className="of-dcta"><span>Assinar agora</span><svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m9 5 7 7-7 7" /></svg></BotaoAssinar>
            <ul className="of-dg">
              <li data-g><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="#e50918" strokeWidth="1.8" strokeLinejoin="round"><path d="M12 3 4.5 6v5.5c0 4.5 3 8 7.5 9.5 4.5-1.5 7.5-5 7.5-9.5V6L12 3Z" /><path d="m8.8 12 2.4 2.4 4-4.800" strokeLinecap="round" /></svg>Compra<br />segura</li>
              <li data-g><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="#e50918" strokeWidth="1.8" strokeLinejoin="round"><path d="M13.5 2.5 5 13.5h6l-1 8 8.500-11h-6l1-8Z" /></svg>Acesso<br />imediato</li>
              <li data-g><svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true" fill="none" stroke="#e50918" strokeWidth="1.8" strokeLinejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4v1.500A3.5 3.5 0 0 0 7.5 11M17 6h3v1.500a3.5 3.5 0 0 1-3.5 3.5M12 14v4M8.500 20h7" strokeLinecap="round" /></svg>Sua aprovação em<br />primeiro lugar</li>
            </ul>
          </div>
        </section>
        <section className="dp-cards" aria-labelledby="dp-t">
          <div className="dp-in">
            <div className="of-slot" aria-hidden="true" />
            <header className="dp-h">
              <p className="dp-k">O que vem no curso</p>
              <h2 id="dp-t">Três ferramentas. Um só plano.</h2>
              <p className="dp-s">Do edital da PCMG ao seu dia de estudo: o que cair, o que fazer hoje e quem responde suas dúvidas.</p>
            </header>
            <ul className="dp-grid">
              <li className="dp-card">
                <span className="dp-n" aria-hidden="true">01</span>
                <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><circle cx="24" cy="24" r="16" /><path d="M16 24h16M24 16v16" opacity=".35" /><circle cx="24" cy="24" r="5" fill="currentColor" stroke="none" /></svg>
                <h3>Mentoria</h3>
                <p>O Mentor IA responde suas dúvidas e diz o que estudar hoje, a qualquer hora.</p>
              </li>
              <li className="dp-card">
                <span className="dp-n" aria-hidden="true">02</span>
                <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="9" width="32" height="30" rx="5" /><path d="M8 18h32M16 5v8M32 5v8" /><path d="m17 28 5 5 9-10" /></svg>
                <h3>Plano de estudo</h3>
                <p>Blocos diários de aula, questões, revisão e simulado, montados para você.</p>
              </li>
              <li className="dp-card">
                <span className="dp-n" aria-hidden="true">03</span>
                <svg viewBox="0 0 48 48" width="44" height="44" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M6 40h36" /><rect x="10" y="24" width="7" height="16" rx="1.5" /><rect x="21" y="14" width="7" height="26" rx="1.5" /><rect x="32" y="6" width="7" height="34" rx="1.5" /></svg>
                <h3>Raio X do edital</h3>
                <p>Mostra os assuntos que mais caem e onde focar primeiro.</p>
              </li>
            </ul>
          </div>
        </section>
        <DiaDeEstudo rodape={
          <>
        <a className="of-zap" href="https://wa.me/5521965706247" target="_blank" rel="noreferrer">
          <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M16.04 3C9.4 3 4 8.38 4 15.01c0 2.12.55 4.19 1.6 6.01L4 29l8.17-1.57a12.03 12.03 0 0 0 3.87.63h.01C22.68 28.06 28 22.68 28 16.05 28 9.4 22.68 3 16.04 3Zm0 22.03h-.01c-1.2 0-2.38-.32-3.4-.93l-.24-.15-4.85.93.96-4.73-.16-.25a9.9 9.9 0 0 1-1.52-5.3c0-5.5 4.5-9.97 10.04-9.97 5.5 0 9.95 4.47 9.95 9.97 0 5.5-4.45 10.43-9.95 10.43Zm5.46-7.46c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.88.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>
          Fale Conosco
        </a>
        <p className="of-rodape">
          <Link href="/entrar">Já tenho conta · Entrar</Link>
          <span aria-hidden="true">/</span>
          <a href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer">Compartilhar</a>
        </p>
          </>
        } />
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
        </div>
      </main>
    </AssinarProvider>
  );
}
