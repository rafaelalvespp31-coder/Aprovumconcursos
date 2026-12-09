"use client";

import { createContext, useActionState, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signInCheckout, signUp, type AuthState } from "@/app/(auth)/actions";
import { PayBox } from "@/app/(app)/plano/pay";
import { OFFERS, installmentOf } from "@/domain/plans/offers";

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
  const [cad, cadAction, cadPend] = useActionState(enviar, {} as St);
  const [ent, entAction, entPend] = useActionState(entrar, {} as St);
  const state = modo === "tenho" ? ent : cad;
  const pending = modo === "tenho" ? entPend : cadPend;
  const email = state.ready ? (state.email ?? null) : null;
  const router = useRouter();
  const gatilho = useRef<HTMLElement | null>(null);
  const passo: "conta" | "pagar" = state.ready && email && !state.jaPago ? "pagar" : "conta";
  const o = OFFERS.vitalicio;
  const inst = installmentOf("vitalicio");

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
      {aberto && (
        <div className="plano-fundo" role="dialog" aria-modal="true" aria-label={`Assinar ${o.label}`} data-testid="assinar-dialogo" onClick={(e) => e.target === e.currentTarget && passo === "conta" && setAberto(false)}>
          <div className={`plano-caixa ${passo === "pagar" ? "plano-caixa-pg ck-caixa" : "vt-conta"}`}>
            {passo === "pagar" && publicKey ? (
              <PayBox offer="vitalicio" publicKey={publicKey} email={email} refCupom={refCupom} onClose={fechar} onPaid={() => router.push("/painel")} />
            ) : passo === "pagar" ? (
              <>
                <p className="plano-k">CONTA CRIADA</p>
                <p className="plano-s">O pagamento online não está disponível agora. Entre na sua conta e tente de novo em instantes.</p>
                <button type="button" className="plano-b" onClick={() => router.push("/painel")}>Ir ao painel</button>
              </>
            ) : (
              <div>
                <div className="vt-abas" role="tablist" aria-label="Como assinar">
                  <button type="button" role="tab" aria-selected={modo === "nova"} onClick={() => setModo("nova")}>Criar conta</button>
                  <button type="button" role="tab" aria-selected={modo === "tenho"} onClick={() => setModo("tenho")}>Já tenho conta</button>
                </div>
                <p className="plano-t">{o.label} · acesso para sempre</p>
                <p className="plano-s vt-valor">{o.price} à vista{inst ? <> ou em até <b>{inst.count}x de {inst.value}</b></> : null}</p>
                {modo === "tenho" ? (
                  <form action={entAction} key="tenho">
                    <label className="vt-c">E-mail ou WhatsApp cadastrado<input name="ident" autoComplete="username" required maxLength={254} placeholder="seuemail@exemplo.com ou (31) 99999-9999" aria-invalid={!!fe.ident} />{fe.ident && <em role="alert">{fe.ident}</em>}</label>
                    <label className="vt-c">Senha<input name="password" type="password" autoComplete="current-password" required maxLength={72} placeholder="Sua senha" aria-invalid={!!fe.password} />{fe.password && <em role="alert">{fe.password}</em>}</label>
                    {state.error && <p role="alert" className="plano-e">{state.error}</p>}
                    <button type="submit" className="plano-b" disabled={pending}>{pending ? "Entrando…" : "Assinar agora"}</button>
                    <p className="vt-ent"><a href="/recuperar-senha">Esqueci a senha</a></p>
                  </form>
                ) : (
                  <form action={cadAction} key="nova">
                    <input type="hidden" name="checkout" value="1" />
                    <label className="vt-c">Nome<input name="name" autoComplete="name" required maxLength={80} placeholder="Seu nome completo" aria-invalid={!!fe.name} />{fe.name && <em role="alert">{fe.name}</em>}</label>
                    <label className="vt-c">E-mail<input name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} placeholder="seuemail@exemplo.com" aria-invalid={!!fe.email} />{fe.email && <em role="alert">{fe.email}</em>}</label>
                    <label className="vt-c">Senha<input name="password" type="password" autoComplete="new-password" required maxLength={72} placeholder="Crie uma senha forte" aria-invalid={!!fe.password} />{fe.password && <em role="alert">{fe.password}</em>}</label>
                    <fieldset className="vt-g"><legend>Avatar</legend>
                      <label><input type="radio" name="gender" value="m" defaultChecked /> Masculino</label>
                      <label><input type="radio" name="gender" value="f" /> Feminino</label>
                    </fieldset>
                    <label className="vt-ok"><input type="checkbox" name="consent" required /><span>Li e aceito os <a href="/termos" target="_blank" rel="noreferrer">termos</a> e a <a href="/privacidade" target="_blank" rel="noreferrer">política de privacidade</a>.</span></label>
                    {fe.consent && <em role="alert" className="vt-er">{fe.consent}</em>}
                    {fe.gender && <em role="alert" className="vt-er">{fe.gender}</em>}
                    {state.error && <p role="alert" className="plano-e">{state.error}</p>}
                    {state.message && <p role="status" className="plano-s">{state.message}</p>}
                    <button type="submit" className="plano-b" disabled={pending}>{pending ? "Criando conta…" : "Continuar para o pagamento"}</button>
                  </form>
                )}
                <button type="button" className="plano-c" onClick={() => setAberto(false)}>Voltar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </Ctx.Provider>
  );
}
