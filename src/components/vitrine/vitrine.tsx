import Image from "next/image";
import Link from "next/link";
import { OFFERS, installmentOf } from "@/domain/plans/offers";
import { AssinarProvider, BotaoAssinar } from "./assinar";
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
        <h1 className="sr-only">Aprovum Concursos: assine agora e garanta o curso completo da Polícia Civil de Minas Gerais</h1>
        <div className="of-arte">
          <Image
            src="/vitrine/oferta.webp"
            alt={`Assine agora e garanta. Concurso autorizado: Polícia Civil Minas Gerais, PCMG. Curso completo com mentoria, plano de estudo e Raio X. Apenas ${inst ? `${inst.value} em até ${inst.count}x` : o.price}, ou ${o.price} à vista. Compra segura, acesso imediato, sua aprovação em primeiro lugar.`}
            width={941}
            height={1672}
            priority
            sizes="(max-width: 600px) 100vw, 600px"
            quality={95}
            className="of-img"
          />
          <BotaoAssinar className="of-cta"><span className="sr-only">Assinar agora</span></BotaoAssinar>
        </div>
        <p className="of-rodape">
          <Link href="/entrar">Já tenho conta · Entrar</Link>
          <span aria-hidden="true">/</span>
          <a href={`https://wa.me/?text=${msg}`} target="_blank" rel="noreferrer">Compartilhar</a>
        </p>
      </main>
    </AssinarProvider>
  );
}
