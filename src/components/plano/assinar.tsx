"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { Crown } from "lucide-react";
import { FOR_SALE, OFFERS } from "@/domain/plans/offers";
import "./assinar.css";

// o checkout (SDK do Mercado Pago) só baixa quando o aluno demonstra interesse
const carregar = () => import("@/app/(app)/plano/pay").then((m) => m.PayBox);
const PayBox = dynamic(carregar, { ssr: false, loading: () => <p className="as-carregando" role="status">Abrindo o pagamento…</p> });

const oferta = FOR_SALE[0]!;
const assinarDesk = (f: () => void) => { const m = matchMedia("(min-width: 1000px)"); m.addEventListener("change", f); return () => m.removeEventListener("change", f); };

/**
 * "Assinar" no cabeçalho da página inicial: só para quem está no plano gratuito (a página decide no servidor).
 * Computador: entra na barra do topo, antes do sino. Celular: faixa de cabeçalho no alto da página. Abre o cartão de pagamento na hora.
 */
export function AssinarTopo({ mp }: { mp: { publicKey: string; email: string | null; refCupom: string | null } | null }) {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const barra = useSyncExternalStore<Element | null>(assinarDesk, () => (matchMedia("(min-width: 1000px)").matches ? document.querySelector(".tm-conta") : null), () => null);
  const noCliente = useSyncExternalStore(() => () => {}, () => true, () => false);

  const fechar = useCallback(() => { setAberto(false); botao.current?.focus(); }, []);
  useEffect(() => {
    if (!aberto) return;
    const antes = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    caixa.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") fechar(); };
    window.addEventListener("keydown", tecla);
    return () => { document.body.style.overflow = antes; window.removeEventListener("keydown", tecla); };
  }, [aberto, fechar]);

  const btn = (
    <button ref={botao} type="button" className={`as-btn ${barra ? "as-barra" : "as-movel"}`} aria-haspopup="dialog" onPointerEnter={() => { if (mp) void carregar(); }} onClick={() => (mp ? setAberto(true) : router.push("/plano"))} data-testid="assinar-topo">
      <Crown size={17} strokeWidth={2.4} aria-hidden /> Assinar
    </button>
  );
  return (
    <>
      {barra ? createPortal(btn, barra) : <div className="as-faixa"><p>Plano gratuito <span>Libere aulas e questões sem limite</span></p>{btn}</div>}
      {aberto && mp && noCliente && createPortal(
        <div className="plano-fundo as-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${OFFERS[oferta].label}`} data-testid="assinar-dialogo" onClick={(e) => { if (e.target === e.currentTarget) fechar(); }}>
          <div ref={caixa} tabIndex={-1} className="plano-caixa plano-caixa-pg ck-caixa">
            <PayBox offer={oferta} publicKey={mp.publicKey} email={mp.email} refCupom={mp.refCupom} onClose={fechar} onPaid={() => router.refresh()} />
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
