import Link from "next/link";
import { OFFERS, PROMO_ATE, installmentOf, promoAtiva } from "@/domain/plans/offers";
import { Contagem } from "./contagem";
import { AssinarProvider, BotaoAssinar } from "./assinar";
import { Tomada } from "./tomada/tomada";
import { Puxador } from "./tomada/puxador";
import { Entrada } from "./tomada/entrada";
import "@fontsource-variable/archivo/wdth.css";
import "@fontsource-variable/source-serif-4";
import "@fontsource-variable/inter-tight";
import "./tomada/tomada.css";

const Seta = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
/** Rótulo de botão que rola no hover (a cópia é só visual). */
const Rotulo = ({ t }: { t: string }) => <span className="bt-t"><span data-t={t}>{t}</span></span>;

/**
 * Primeira página pública: a oferta, uma tomada só do edital ao dia de estudo (./tomada) e o fecho com o botão de puxar.
 * Preços vêm de domain/plans/offers. O popup de cadastro e pagamento é o de ./assinar.
 */
export function Vitrine({ publicKey = null, refCupom = null }: { publicKey?: string | null; refCupom?: string | null }) {
  const o = OFFERS.vitalicio;
  const inst = installmentOf("vitalicio");
  const [real, cent] = (inst?.value ?? o.price).replace("R$ ", "").split(",");
  const msg = encodeURIComponent(`Olha essa oferta do Aprovum Concursos: curso completo com mentoria, plano de estudo e Raio X. ${inst ? `${inst.count}x de ${inst.value}` : o.price} ou ${o.price} à vista. aprovumconcursos.com.br`);
  const preco = (
    <>
      <span className="pr-l">{inst && <span><b>{inst.count}x</b> de </span>}<span>R$ </span></span>
      <span className="pr-v">{real}<sup>,{cent}</sup></span>
    </>
  );
  return (
    <AssinarProvider publicKey={publicKey} refCupom={refCupom}>
      <main id="conteudo" className="en">
        <link rel="preload" as="image" href="/vitrine/pcmg-cartao.webp" />
        {promoAtiva() && (
          <BotaoAssinar className="en-faixa"><span>Promoção acaba em</span><Contagem ate={PROMO_ATE} className="en-tempo" /></BotaoAssinar>
        )}
        <header className="en-topo">
          <span className="en-marca"><span className="tm-orbe-img" aria-hidden="true" />Aprovum <em>Concursos</em></span>
          <Link href="/entrar" className="bt bt-2 en-entrar">Entrar</Link>
        </header>
        <Entrada />
        <section className="en-hero" aria-labelledby="en-t">
          <h1 id="en-t"><span className="en-l en-calma"><span>Pague uma vez.</span></span><span className="en-l"><span>Estude para</span></span><span className="en-l"><span className="en-sempre">sempre.</span></span></h1>
          <div className="en-vaga">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/vitrine/pcmg-cartao.webp" alt="Concurso autorizado: Polícia Civil de Minas Gerais, PCMG" width={1600} height={760} fetchPriority="high" />
          </div>
          <div className="en-oferta">
            <p className="en-inclui"><b>Curso completo</b> com Mentoria, Plano de estudo e Raio X.</p>
            <p className="pr">{preco}</p>
            <p className="en-avista">ou <b>{o.price}</b> à vista</p>
            <BotaoAssinar className="bt bt-1"><Rotulo t="Assinar agora" /><span className="bt-p" aria-hidden="true"><Seta /><Seta /></span></BotaoAssinar>
          </div>
        </section>

        <Tomada />

        <section className="fe" aria-labelledby="fe-t">
          <h2 id="fe-t"><em>Assine agora</em><br />e garanta.</h2>
          <div className="fe-acao">
            <p className="pr pr-g">{preco}</p>
            <p className="en-avista">ou <b>{o.price}</b> à vista, com acesso para sempre</p>
            <Puxador />
            <ul className="fe-l"><li>Compra segura</li><li>Acesso imediato</li><li>Curso completo</li></ul>
          </div>
          <footer className="fe-p">
            <a className="bt bt-2 fe-zap" href="https://wa.me/5521965706247" target="_blank" rel="noreferrer">
              <svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true" fill="currentColor"><path d="M16.04 3C9.4 3 4 8.38 4 15.01c0 2.12.55 4.19 1.6 6.01L4 29l8.17-1.57a12.03 12.03 0 0 0 3.87.63h.01C22.68 28.06 28 22.68 28 16.05 28 9.4 22.68 3 16.04 3Zm0 22.03h-.01c-1.2 0-2.38-.32-3.4-.93l-.24-.15-4.85.93.96-4.73-.16-.25a9.9 9.9 0 0 1-1.52-5.3c0-5.5 4.5-9.97 10.04-9.97 5.5 0 9.95 4.47 9.95 9.97 0 5.5-4.45 10.43-9.95 10.43Zm5.46-7.46c-.3-.15-1.77-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.4-1.48-.89-.79-1.49-1.77-1.66-2.07-.17-.3-.02-.46.13-.61.14-.13.3-.35.45-.52.15-.18.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.8.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.22 3.08c.15.2 2.1 3.2 5.08 4.49.71.3 1.26.49 1.7.63.71.23 1.36.2 1.88.12.57-.09 1.77-.72 2.02-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z"/></svg>
              Fale Conosco
            </a>
            <Link href="/entrar" className="bt bt-2">Já tenho conta</Link>
            <a href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer" className="bt bt-2">Compartilhar</a>
          </footer>
        </section>
      </main>
    </AssinarProvider>
  );
}
