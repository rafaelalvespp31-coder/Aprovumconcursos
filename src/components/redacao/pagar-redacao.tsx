"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { initMercadoPago } from "@mercadopago/sdk-react";
import { Check, Copy, Loader2, QrCode } from "lucide-react";
import { isValidCpf, maskCpf } from "@/domain/payments/mercadopago";
import { REDACAO_PRICE_TEXT } from "@/domain/payments/redacao";
import { reenviarAction } from "@/app/(app)/redacao/actions";
import { Aviso } from "./ui";

interface Pay {
  id: string;
  status: "pendente" | "aprovado" | "recusado" | "cancelado" | "reembolsado";
  amountCents: number;
  pix: { qrCode: string; qrBase64: string | null; expiresAt: string | null } | null;
}

const CPF_KEY = "na:cpf-pix";
const campo = "w-full rounded-[10px] border border-[#D9DBE0] bg-white px-3 py-2 text-[15px] text-[#08090B] outline-none focus:border-[#E50914] focus:ring-2 focus:ring-[#E50914]/15";
let sdkKey: string | null = null;
const deviceId = () => (typeof window === "undefined" ? undefined : (window as unknown as { MP_DEVICE_SESSION_ID?: string }).MP_DEVICE_SESSION_ID);

/** Pagamento de R$ 5,00 da correção: o QR Code PIX é gerado na hora em que a página abre (o CPF fica lembrado neste aparelho). */
export function PagarRedacao({ id, titulo, palavras, jaPaga, disponivel, publicKey }: { id: string; titulo: string; palavras: number; jaPaga: boolean; disponivel: boolean; publicKey: string }) {
  const router = useRouter();
  const [cpf, setCpf] = useState("");
  const [pay, setPay] = useState<Pay | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [agora, setAgora] = useState(() => Date.now());
  const busy = useRef(false);
  const enviou = useRef(false);

  // Device ID do Mercado Pago (antifraude): o SDK cria o identificador ao iniciar.
  useEffect(() => {
    if (publicKey && sdkKey !== publicKey) {
      initMercadoPago(publicKey, { locale: "pt-BR" });
      sdkKey = publicKey;
    }
  }, [publicKey]);

  const gerar = useCallback(
    async (numero: string) => {
      if (busy.current) return;
      busy.current = true;
      setGerando(true);
      setErro(null);
      try {
        window.localStorage.setItem(CPF_KEY, numero);
      } catch {
        /* sem armazenamento: só não lembra o CPF */
      }
      try {
        const r = await fetch("/api/payments/create", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ offer: "redacao", submissionId: id, formData: { payment_method_id: "pix", payer: { identification: { type: "CPF", number: numero } } }, deviceId: deviceId() }) });
        const j = (await r.json().catch(() => ({}))) as { payment?: Pay; error?: string };
        if (!r.ok || !j.payment) setErro(j.error ?? "Não foi possível gerar o PIX agora. Tente novamente.");
        else setPay(j.payment);
      } catch {
        setErro("Sem conexão. Tente novamente.");
      } finally {
        busy.current = false;
        setGerando(false);
      }
    },
    [id],
  );

  // Ao abrir: se o CPF já está lembrado, o QR Code sai na hora. Senão, sai assim que o CPF for digitado.
  useEffect(() => {
    if (!disponivel) return;
    let salvo = "";
    try {
      salvo = window.localStorage.getItem(CPF_KEY) ?? "";
    } catch {
      /* ignora */
    }
    if (isValidCpf(salvo)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- o CPF lembrado só existe no navegador (localStorage)
      setCpf(maskCpf(salvo));
      void gerar(salvo.replace(/\D/g, ""));
    }
  }, [disponivel, gerar]);

  const digitar = (v: string) => {
    const m = maskCpf(v);
    setCpf(m);
    if (isValidCpf(m) && !pay) void gerar(m.replace(/\D/g, ""));
  };

  // Enquanto pendente, o servidor confirma no Mercado Pago a cada 4 s.
  useEffect(() => {
    if (!pay || pay.status !== "pendente") return;
    const t = setInterval(async () => {
      try {
        const r = await fetch(`/api/payments/status/${pay.id}`, { cache: "no-store" });
        if (!r.ok) return;
        const { payment } = (await r.json()) as { payment: Pay };
        if (payment.status !== "pendente") setPay(payment);
      } catch {
        /* tenta no próximo ciclo */
      }
    }, 4000);
    return () => clearInterval(t);
  }, [pay]);

  const aprovado = jaPaga || pay?.status === "aprovado";

  // Pago: envia a redação para correção sozinho.
  useEffect(() => {
    if (!aprovado || enviou.current) return;
    enviou.current = true;
    setEnviando(true);
    reenviarAction(id)
      .then((r) => {
        if (r.ok) router.push(`/redacao/${id}`);
        else {
          enviou.current = false;
          setEnviando(false);
          setErro(r.error);
        }
      })
      .catch(() => {
        enviou.current = false;
        setEnviando(false);
        setErro("Pagamento confirmado, mas não foi possível enviar agora. Toque em Enviar para correção.");
      });
  }, [aprovado, id, router]);

  const exp = pay?.pix?.expiresAt ? Date.parse(pay.pix.expiresAt) : NaN;
  useEffect(() => {
    if (!Number.isFinite(exp) || pay?.status !== "pendente") return;
    const t = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(t);
  }, [exp, pay?.status]);
  const falta = Number.isFinite(exp) ? Math.max(0, exp - agora) : null;
  const mmss = falta === null ? null : `${String(Math.floor(falta / 60000)).padStart(2, "0")}:${String(Math.floor((falta % 60000) / 1000)).padStart(2, "0")}`;
  const expirou = falta === 0 || pay?.status === "cancelado" || pay?.status === "recusado";

  const copiar = () => {
    if (!pay?.pix) return;
    void navigator.clipboard?.writeText(pay.pix.qrCode).then(() => {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    });
  };
  const novo = () => {
    setPay(null);
    const n = cpf.replace(/\D/g, "");
    if (isValidCpf(n)) void gerar(n);
  };

  return (
    <section className="pc mx-auto flex w-full max-w-[520px] flex-col gap-4 p-5" data-testid="redacao-pagar">
      <header className="flex flex-col gap-1">
        <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[#64666D]">Correção por IA</p>
        <h1 className="text-[20px] font-extrabold leading-tight text-[#08090B]">{REDACAO_PRICE_TEXT} para corrigir esta redação</h1>
        <p className="text-[13px] text-[#64666D]"><b className="text-[#2B2D33]">{titulo}</b> · {palavras} palavras. No plano gratuito cada correção é paga por PIX; a liberação é automática.</p>
      </header>

      {!disponivel && <Aviso tom="erro">O pagamento online ainda não está disponível. Tente mais tarde.</Aviso>}
      {erro && <Aviso tom="erro">{erro}</Aviso>}

      {aprovado ? (
        <div className="flex items-center gap-3 rounded-[12px] border border-[#BFE5CC] bg-[#F1FBF5] p-3 text-[14px] font-semibold text-[#0E6B34]" role="status" data-testid="redacao-pago">
          {enviando ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : <Check className="h-5 w-5" aria-hidden />}
          Pagamento confirmado. Enviando sua redação para correção…
        </div>
      ) : (
        <>
          {!pay && !gerando && disponivel && (
            <label className="block">
              <span className="mb-1 block text-[12px] font-bold uppercase tracking-[0.05em] text-[#64666D]">CPF do pagador (o QR Code sai assim que você digitar)</span>
              <input className={campo} inputMode="numeric" autoComplete="off" placeholder="000.000.000-00" value={cpf} maxLength={14} onChange={(e) => digitar(e.target.value)} data-testid="redacao-cpf" aria-invalid={cpf.length === 14 && !isValidCpf(cpf)} />
              {cpf.length === 14 && !isValidCpf(cpf) && <span className="mt-1 block text-[12px] text-[#B42318]">CPF inválido.</span>}
            </label>
          )}
          {gerando && (
            <p className="flex items-center gap-2 text-[14px] font-semibold text-[#3A3C42]" role="status"><Loader2 className="h-4 w-4 animate-spin" aria-hidden />Gerando o QR Code PIX…</p>
          )}
          {pay?.pix && pay.status === "pendente" && !expirou && (
            <div className="flex flex-col items-center gap-3" data-testid="redacao-pix">
              {pay.pix.qrBase64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={`data:image/png;base64,${pay.pix.qrBase64}`} alt="QR Code do PIX" width={220} height={220} className="rounded-[12px] border border-[#E6E7EB] bg-white p-2" />
              ) : (
                <QrCode className="h-16 w-16 text-[#64666D]" aria-hidden />
              )}
              <p className="text-[13px] text-[#3A3C42]">Aponte a câmera do celular ou use o PIX Copia e Cola. Valor: <b>{REDACAO_PRICE_TEXT}</b></p>
              <textarea readOnly className={`${campo} h-20 resize-none text-[12px]`} value={pay.pix.qrCode} aria-label="PIX Copia e Cola" onFocus={(e) => e.currentTarget.select()} />
              <button type="button" className="pc-botao" onClick={copiar} data-testid="redacao-copiar">
                {copiado ? <><Check className="h-4 w-4" aria-hidden /> Código copiado!</> : <><Copy className="h-4 w-4" aria-hidden /> Copiar código PIX</>}
              </button>
              {mmss && <p className="text-[12px] text-[#64666D]">QR Code válido por <b>{mmss}</b></p>}
              <p className="flex items-center gap-2 text-[12.5px] text-[#64666D]" role="status"><Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />Aguardando a confirmação do pagamento…</p>
            </div>
          )}
          {pay && expirou && (
            <div className="flex flex-col gap-2">
              <Aviso tom="alerta">O PIX expirou ou não foi concluído. Gere um novo para continuar.</Aviso>
              <button type="button" className="pc-botao" onClick={novo} disabled={gerando}>Gerar novo PIX</button>
            </div>
          )}
        </>
      )}

      <Link href={`/redacao/escrever?id=${id}`} className="text-center text-[13px] font-semibold text-[#E50914]">← Voltar para a redação</Link>
    </section>
  );
}
