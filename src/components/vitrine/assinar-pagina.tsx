"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PayBox } from "@/app/(app)/plano/pay";
import { OFFERS, installmentOf } from "@/domain/plans/offers";
import "./assinar-pagina.css";

/** Página de pagamento do plano APROVUM (valor oficial): para onde o "Assinar agora" leva depois do login/cadastro. */
export function AssinarPagina({ publicKey, email, refCupom }: { publicKey: string | null; email: string | null; refCupom: string | null }) {
  const router = useRouter();
  const o = OFFERS.vitalicio;
  const inst = installmentOf("vitalicio");
  return (
    <main className="ap" id="conteudo">
      <div className="ap-in">
        <header className="ap-topo">
          <Link href="/painel" aria-label="Aprovum Concursos"><Image src="/images/aprovum-lockup-claro.png" alt="Aprovum Concursos" width={1312} height={200} priority className="ap-logo" /></Link>
          <Link href="/painel" className="ap-voltar">Agora não</Link>
        </header>
        <section className="ap-resumo" aria-label="Resumo da assinatura">
          <p className="ap-k">Assinatura APROVUM</p>
          <h1>Acesso para <em>sempre.</em></h1>
          <p className="ap-preco">
            {inst ? <><small>{inst.count}x de</small><b>{inst.value}</b></> : <b>{o.price}</b>}
          </p>
          <p className="ap-avista">ou {o.price} à vista · Pix ou cartão</p>
          <ul className="ap-lista"><li>Mentor IA 24h</li><li>Questões e simulados</li><li>Redação corrigida</li><li>Sem mensalidade</li></ul>
        </section>
        {publicKey ? (
          <div className="plano-caixa plano-caixa-pg ck-caixa ap-caixa">
            <PayBox offer="vitalicio" publicKey={publicKey} email={email} refCupom={refCupom} onClose={() => router.push("/painel")} onPaid={() => router.push("/painel")} />
          </div>
        ) : (
          <div className="ap-aviso" role="status">
            <p>O pagamento online não está disponível agora. Tente novamente em instantes.</p>
            <Link href="/painel" className="ap-btn">Ir ao painel</Link>
          </div>
        )}
        <p className="ap-conf">Pagamento seguro · acesso imediato após a confirmação</p>
      </div>
    </main>
  );
}
