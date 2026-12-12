"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { signInCheckout, signUp, type AuthState } from "@/app/(auth)/actions";
import { PayBox } from "@/app/(app)/plano/pay";
import { OFFERS } from "@/domain/plans/offers";
import { BotaoPrincipal, Campo, Cantos, I, Olho } from "./assinar-ui";
import "./assinar-card.css";

/**
 * "Assinar agora" da página pública: abre um popup. Visitante sem conta: cadastro rápido (nome, e-mail, senha) e, com a sessão
 * aberta, o pagamento do plano APROVUM na própria janela. Quem já está logado nunca chega aqui (a página redireciona ao painel).
 */
const Ctx = createContext<() => void>(() => undefined);
export const useAssinar = () => useContext(Ctx);

export function BotaoAssinar({ className, children }: { className?: string; children: ReactNode }) {
  const abrir = useAssinar();
  return <button type="button" className={className} onClick={abrir}>{children}</button>;
}

type St = AuthState & { n?: number };
const enviar = async (s: St, form: FormData): Promise<St> => ({ ...(await signUp(s, form)), n: (s.n ?? 0) + 1 });
const entrar = async (s: St, form: FormData): Promise<St> => ({ ...(await signInCheckout(s, form)), n: (s.n ?? 0) + 1 });

export function AssinarProvider({ publicKey, refCupom = null, children }: { publicKey: string | null; refCupom?: string | null; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const [modo, setModo] = useState<"nova" | "tenho">("nova");
  const [ver, setVer] = useState(false);
  const [cad, cadAction, cadPend] = useActionState(enviar, {} as St);
  const [ent, entAction, entPend] = useActionState(entrar, {} as St);
  const state = modo === "tenho" ? ent : cad;
  const pending = modo === "tenho" ? entPend : cadPend;
  const email = state.ready ? (state.email ?? null) : null;
  const router = useRouter();
  const gatilho = useRef<HTMLElement | null>(null);
  const passo: "conta" | "pagar" = state.ready && email && !state.jaPago ? "pagar" : "conta";
  const o = OFFERS.vitalicio;

  useEffect(() => {
    if (state.ready && state.jaPago) router.push("/painel");
  }, [state.ready, state.jaPago, router]);

  useEffect(() => {
    if (!aberto) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && passo === "conta" && setAberto(false);
    document.addEventListener("keydown", k);
    const ov = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ov; };
  }, [aberto, passo]);

  const abrir = () => {
    gatilho.current = document.activeElement as HTMLElement | null;
    setAberto(true);
  };
  const fechar = () => {
    setAberto(false);
    if (passo === "pagar") router.refresh(); // a conta já existe: ao fechar, a página leva ao painel
    gatilho.current?.focus?.();
  };
  const fe = state.fieldErrors ?? {};

  return (
    <Ctx.Provider value={abrir}>
      {children}
      {aberto && passo === "conta" && (
        <div className="ac-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${o.label}`} data-testid="assinar-dialogo" onClick={(e) => e.target === e.currentTarget && setAberto(false)}>
          <div className="ac-wrap">
            <div className="ac-card" key={modo}>
              <Cantos />
              <button type="button" className="ac-x" aria-label="Fechar" onClick={() => setAberto(false)}><I.X /></button>
              <div className="ac-in">
                <Image src="/vitrine/logo-card.webp" alt="Aprovum Concursos" width={420} height={268} priority className="ac-logo ac-s" style={{ "--i": 0 } as CSSProperties} />
                <h2 className="ac-tit">
                  <span className="ac-l1">{(modo === "tenho" ? ["Entre", "na"] : ["Crie", "sua", "conta", "na"]).map((w, k) => (<span className="ac-pal" key={w + k}><span style={{ "--k": k } as CSSProperties}>{w}</span></span>))}</span>
                  <span className="ac-l2"><i aria-hidden="true" /><em>Aprovum</em><i aria-hidden="true" /></span>
                </h2>
                <p className="ac-sub ac-s" style={{ "--i": 3 } as CSSProperties}>{modo === "tenho" ? <>Use seu e-mail ou WhatsApp<br />para assinar agora!</> : <>Acesso rápido e seguro para você<br />começar a estudar agora!</>}</p>

                {modo === "tenho" ? (
                  <form action={entAction} className="ac-form">
                    <Campo i={4} icone={<I.User />} erro={fe.ident}><input name="ident" autoComplete="username" required maxLength={254} placeholder="E-mail ou WhatsApp" aria-label="E-mail ou WhatsApp cadastrado" aria-invalid={!!fe.ident} /></Campo>
                    <Campo i={5} icone={<I.Lock />} erro={fe.password} fim={<Olho on={ver} toggle={() => setVer((v) => !v)} />}><input name="password" type={ver ? "text" : "password"} autoComplete="current-password" required maxLength={72} placeholder="Sua senha" aria-label="Senha" aria-invalid={!!fe.password} /></Campo>
                    {state.error && <p role="alert" className="ac-erro">{state.error}</p>}
                    <p className="ac-esq ac-s" style={{ "--i": 6 } as CSSProperties}><a href="/recuperar-senha">Esqueci a senha</a></p>
                    <BotaoPrincipal pend={pending} i={7} texto="Assinar agora" pendTexto="Entrando…" />
                  </form>
                ) : (
                  <form action={cadAction} className="ac-form">
                    <input type="hidden" name="checkout" value="1" />
                    <input type="hidden" name="gender" value="m" />
                    <Campo i={4} icone={<I.User />} erro={fe.name}><input name="name" autoComplete="name" required maxLength={80} placeholder="Seu nome completo" aria-label="Nome" aria-invalid={!!fe.name} /></Campo>
                    <Campo i={5} icone={<I.Mail />} erro={fe.email}><input name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} placeholder="Seu e-mail" aria-label="E-mail" aria-invalid={!!fe.email} /></Campo>
                    <Campo i={6} icone={<I.Lock />} erro={fe.password} fim={<Olho on={ver} toggle={() => setVer((v) => !v)} />}><input name="password" type={ver ? "text" : "password"} autoComplete="new-password" required maxLength={72} placeholder="Crie uma senha forte" aria-label="Senha" aria-invalid={!!fe.password} /></Campo>
                    <label className="ac-ok ac-s" style={{ "--i": 7 } as CSSProperties}>
                      <input type="checkbox" name="consent" required />
                      <span className="ac-chk" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12.5l4.6 4.6L19 7.6" /></svg></span>
                      <span>Li e aceito os <a href="/termos" target="_blank" rel="noreferrer">termos</a> e a <a href="/privacidade" target="_blank" rel="noreferrer">política de privacidade</a>.</span>
                    </label>
                    {(fe.consent || fe.gender || state.error) && <p role="alert" className="ac-erro">{fe.consent ?? fe.gender ?? state.error}</p>}
                    {state.message && <p role="status" className="ac-msg">{state.message}</p>}
                    <BotaoPrincipal pend={pending} i={8} texto="Continuar para o pagamento" pendTexto="Criando conta…" />
                  </form>
                )}

                <p className="ac-div ac-s" style={{ "--i": 9 } as CSSProperties}><i /><span>{modo === "tenho" ? "Ainda não tem conta?" : "Já tenho conta"}</span><i /></p>
                <button type="button" className="ac-sec ac-s" style={{ "--i": 10 } as CSSProperties} onClick={() => setModo(modo === "tenho" ? "nova" : "tenho")}>
                  {modo === "tenho" ? <I.User /> : <I.Entrar />}<span>{modo === "tenho" ? "Criar conta" : "Entrar para assinar"}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {aberto && passo === "pagar" && (
        <div className="plano-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${o.label}`} data-testid="assinar-dialogo">
          <div className="plano-caixa plano-caixa-pg ck-caixa">
            {publicKey ? (
              <PayBox offer="vitalicio" publicKey={publicKey} email={email} refCupom={refCupom} onClose={fechar} onPaid={() => router.push("/painel")} />
            ) : (
              <>
                <p className="plano-k">CONTA CRIADA</p>
                <p className="plano-s">O pagamento online não está disponível agora. Entre na sua conta e tente de novo em instantes.</p>
                <button type="button" className="plano-b" onClick={() => router.push("/painel")}>Ir ao painel</button>
              </>
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
