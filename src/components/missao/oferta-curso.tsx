"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { lockScroll } from "@/lib/scroll-lock";
import { PayBox } from "@/app/(app)/plano/pay";
import { cursoParaCompraAction, type CursoParaCompra } from "@/app/(missao)/painel/curso-actions";
import "./oferta-curso.css";

/** Concurso do curso da oferta geral: a PM SP. */
export const RX_PMSP = /\bpm ?sp\b|policia militar (do estado )?de sao paulo/;

const brl = (c: number) => `R$ ${(c / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Card do curso de um concurso (sem `contestId`, o da PM SP), mostrado a contas gratuitas e em degustação.
 * "Quero o curso" abre o pagamento (PIX ou cartão) no próprio card; pago, o curso é liberado na hora.
 * Fechar ou "Agora não" só fecha; `aoComprado` roda quando o pagamento é aprovado.
 */
export function OfertaCurso({ contestId = null, imagem, aoFechar, aoComprado }: { contestId?: string | null; imagem: string | null; aoFechar: () => void; aoComprado?: () => void }) {
  const router = useRouter();
  const [dados, setDados] = useState<CursoParaCompra | null>(null);
  const [pagando, setPagando] = useState(false);

  useEffect(() => {
    const solta = lockScroll();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => { solta(); window.removeEventListener("keydown", tecla); };
  }, [aoFechar]);

  useEffect(() => {
    let vivo = true;
    cursoParaCompraAction(contestId).then((r) => vivo && setDados(r)).catch(() => vivo && setDados({ ok: false, error: "Sem conexão. Tente de novo." }));
    return () => { vivo = false; };
  }, [contestId]);

  // PayBox dispara onPaid num efeito: a função precisa ser estável, e só vale uma vez.
  const jaAvisou = useRef(false);
  const aoPagar = useCallback(() => {
    if (jaAvisou.current) return;
    jaAvisou.current = true;
    aoComprado?.();
    router.refresh();
  }, [aoComprado, router]);
  const fecharPay = useCallback(() => setPagando(false), []);

  const chave = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim() ?? "";
  const o = dados?.ok ? dados.oferta : null;

  return (
    <div className="op-fundo" role="dialog" aria-modal="true" aria-labelledby="op-titulo" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className="op-card" data-pagando={pagando || undefined}>
        <button type="button" className="op-x" onClick={aoFechar} aria-label="Fechar"><X size={18} aria-hidden /></button>
        {pagando && o ? (
          <div className="op-pay">
            <PayBox
              offer="curso"
              curso={o}
              publicKey={chave}
              email={dados?.ok ? dados.email : null}
              onClose={fecharPay}
              onPaid={aoPagar}
            />
          </div>
        ) : (
          <>
            <div className="op-arte" style={imagem ? { backgroundImage: `url("${imagem.replace(/"/g, "%22")}")` } : undefined} aria-hidden />
            <div className="op-corpo">
              {!dados && <p className="op-sub"><Loader2 size={18} className="op-gira" aria-hidden /> Carregando…</p>}
              {dados && !dados.ok && <p className="op-sub" role="alert">{dados.error}</p>}
              {o && (
                <>
                  <p className="op-tag">Curso completo</p>
                  <h2 id="op-titulo" className="op-titulo">{o.nome}</h2>
                  {o.cargo && <p className="op-sub">{o.cargo}</p>}
                  <ul className="op-lista">
                    <li><Check size={15} aria-hidden />Edital estruturado matéria por matéria</li>
                    <li><Check size={15} aria-hidden />Aulas, questões e plano de estudo para a prova</li>
                  </ul>
                  {dados?.ok && dados.jaTem ? (
                    <p className="op-sub" role="status">Você já tem este curso.</p>
                  ) : (
                    <>
                      <div className="op-preco">
                        <span className="op-parcela"><small>{o.installments}x de</small> <b>{brl(o.installmentCents)}</b></span>
                        <span className="op-vista">ou {brl(o.priceCents)} à vista</span>
                      </div>
                      <button type="button" className="op-cta" onClick={() => setPagando(true)} disabled={!chave} data-testid="quero-o-curso">Quero o curso</button>
                    </>
                  )}
                </>
              )}
              <button type="button" className="op-agora" onClick={aoFechar}>Agora não</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
