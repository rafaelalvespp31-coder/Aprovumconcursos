import Image from "next/image";
import Link from "next/link";
import { OFFERS, PROMO_ATE, installmentOf, promoAtiva } from "@/domain/plans/offers";
import { AssinarProvider, BotaoAssinar } from "./assinar";
import { Contagem } from "./contagem";
import "./vitrine.css";
import "./premium.css";

const BENEFICIOS = [
  "Mentor IA 24h, por voz e texto",
  "Questões e simulados sem limite",
  "Redação corrigida por IA",
  "Acesso para sempre, sem mensalidade",
] as const;

const Seta = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
);

/** Primeira página pública: uma oferta, um botão. Preço e prazo vêm da tabela oficial (OFFERS / PROMO_ATE). */
export function Vitrine({ publicKey = null, refCupom = null }: { publicKey?: string | null; refCupom?: string | null }) {
  const o = OFFERS.vitalicio;
  const inst = installmentOf("vitalicio");
  const promo = promoAtiva();
  const msg = encodeURIComponent(`Olha essa promoção do Aprovum Concursos: ${inst ? `${inst.count}x de ${inst.value}` : o.price} (ou ${o.price} à vista), acesso para sempre. aprovumconcursos.com.br`);
  return (
    <AssinarProvider publicKey={publicKey} refCupom={refCupom}>
      <main id="conteudo" className="vx">
        {promo && (
          <div className="vx-faixa">
            <span className="vx-ponto" aria-hidden="true" />
            <span>Promoção encerra em</span>
            <Contagem ate={PROMO_ATE} className="vx-tempo" />
          </div>
        )}
        <div className="vx-in">
          <header className="vx-topo">
            <Image src="/images/aprovum-lockup-claro.png" alt="Aprovum Concursos" width={1312} height={200} priority className="vx-logo" />
            <Link href="/entrar" className="vx-entrar">Entrar</Link>
          </header>

          <section className="vx-hero">
            <div className="vx-txt">
              <p className="vx-eyebrow">{promo ? "Oferta de lançamento · acesso vitalício" : "Acesso vitalício"}</p>
              <h1>Pague uma vez.<br /><em>Estude para sempre.</em></h1>
              <p className="vx-preco">
                {inst ? (<><small>{inst.count}x de</small><b>{inst.value}</b></>) : <b>{o.price}</b>}
              </p>
              <p className="vx-avista">ou <strong>{o.price}</strong> à vista · Pix ou cartão</p>
              <BotaoAssinar className="vx-cta">Assinar agora <Seta /></BotaoAssinar>
              <p className="vx-conf">Pagamento seguro · acesso imediato</p>
            </div>
            <div className="vx-arte" aria-hidden="true">
              <span className="vx-brilho" />
              <Image src="/hero/n/esfera.webp" alt="" width={444} height={436} priority className="vx-esfera" />
              <span className="vx-sombra" />
            </div>
          </section>

          <ul className="vx-lista" aria-label="O que está incluído">
            {BENEFICIOS.map((b) => (<li key={b}><i aria-hidden="true" />{b}</li>))}
          </ul>

          <p className="vx-rodape">
            <a href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer" className="vx-zap">Compartilhar no WhatsApp</a>
            <span aria-hidden="true">·</span>
            <Link href="/entrar">Já tenho conta</Link>
          </p>
        </div>
      </main>
    </AssinarProvider>
  );
}
