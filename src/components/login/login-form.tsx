"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { CircleAlert, Info } from "lucide-react";
import { signIn, type AuthState } from "@/app/(auth)/actions";
import { BotaoVidro, Gota, OlhoSenha, Visto, assentarGota, moverGota, sacudirCard } from "./pecas";
import { avisarCena } from "./sinais";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Formulário de acesso. Conectado ao login real (Supabase, ação `signIn`): validação no navegador antes de enviar, erros do
 * servidor exibidos como vieram, estado de carregamento e redirecionamento só quando o servidor confirma.
 * O foco é uma gota de vidro que escorre de um campo ao outro; cada tecla solta uma onda no fundo (./sinais).
 */
export function LoginForm({ next, notice }: { next?: string; notice?: string | null }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signIn, {});
  const [show, setShow] = useState(false);
  const [remember, setRemember] = useState(true);
  const [local, setLocal] = useState<{ email?: string; password?: string }>({});
  const [email, setEmail] = useState(""); // controlado: o e-mail digitado permanece se o servidor recusar a senha
  const [caps, setCaps] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const gota = useRef<HTMLSpanElement>(null);

  const emailError = local.email ?? state.fieldErrors?.email;
  const passwordError = local.password ?? state.fieldErrors?.password;
  const recusado = !pending && !!(state.error || state.fieldErrors);

  useEffect(() => { avisarCena({ tipo: "ocupado", sim: pending }); }, [pending]);
  useEffect(() => { if (recusado) sacudirCard(form.current); }, [recusado, state]);

  // Um erro novo empurra os campos: a gota acompanha o campo em foco
  useEffect(() => {
    assentarGota(gota.current, form.current);
  }, [emailError, passwordError, caps]);

  return (
    <form
      ref={form}
      action={action}
      noValidate
      className="lg-form"
      onSubmit={(e) => {
        const f = new FormData(e.currentTarget);
        const email = String(f.get("email") ?? "").trim();
        const password = String(f.get("password") ?? "");
        const errs = {
          email: !email ? "Informe seu e-mail." : !EMAIL.test(email) ? "Informe um e-mail válido." : undefined,
          password: !password ? "Informe a senha." : undefined,
        };
        setLocal(errs);
        if (errs.email || errs.password) {
          e.preventDefault();
          sacudirCard(e.currentTarget);
          (e.currentTarget.querySelector(errs.email ? "#login-email" : "#login-senha") as HTMLInputElement | null)?.focus();
        } else avisarCena({ tipo: "sinal", de: (e.nativeEvent as SubmitEvent).submitter });
      }}
    >
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="rememberField" value="1" />

      {notice && <p className="lg-aviso" role="status"><Info aria-hidden /> <span>{notice}</span></p>}
      {state.error && <p className="lg-aviso lg-aviso-erro" role="alert"><CircleAlert aria-hidden /> <span>{state.error}</span></p>}

      <div
        className="lg-campos"
        onFocus={(e) => { if (!(e.target instanceof HTMLInputElement)) return; const c = e.target.closest<HTMLElement>(".lg-campo"); moverGota(gota.current, c); avisarCena({ tipo: "sinal", de: c }); }}
        onBlur={(e) => { setCaps(false); if (!e.relatedTarget?.closest(".lg-campo")) moverGota(gota.current, null); }}
      >
        <Gota ref={gota} />

        <div className="lg-campo" data-erro={emailError ? "" : undefined}>
          <input
            id="login-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            placeholder=" "
            required
            aria-invalid={!!emailError}
            aria-describedby={emailError ? "login-email-erro" : undefined}
            value={email}
            onChange={(e) => { setEmail(e.currentTarget.value); avisarCena({ tipo: "sinal", de: e.currentTarget }); if (local.email) setLocal((l) => ({ ...l, email: undefined })); }}
          />
          <label htmlFor="login-email">E-mail</label>
          <Visto ok={EMAIL.test(email.trim())} />
        </div>
        {emailError && <p id="login-email-erro" className="lg-erro" role="alert"><CircleAlert aria-hidden />{emailError}</p>}

        <div className="lg-campo" data-erro={passwordError ? "" : undefined}>
          <input
            id="login-senha"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder=" "
            required
            aria-invalid={!!passwordError}
            aria-describedby={[passwordError && "login-senha-erro", caps && "login-caps"].filter(Boolean).join(" ") || undefined}
            onKeyUp={(e) => setCaps(e.getModifierState?.("CapsLock") ?? false)}
            onInput={(e) => { avisarCena({ tipo: "sinal", de: e.currentTarget }); if (local.password) setLocal((l) => ({ ...l, password: undefined })); }}
          />
          <label htmlFor="login-senha">Senha</label>
          <OlhoSenha aberto={show} alternar={() => setShow((s) => !s)} />
        </div>
        {passwordError && <p id="login-senha-erro" className="lg-erro" role="alert"><CircleAlert aria-hidden />{passwordError}</p>}
        {caps && <p id="login-caps" className="lg-erro lg-caps" role="status"><Info aria-hidden />Caps Lock ativado</p>}
      </div>

      <div className="lg-linha">
        <label className="lg-manter">
          <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <i aria-hidden="true" />
          Manter conectado
        </label>
        <Link href="/recuperar-senha" className="lg-link">Esqueci minha senha</Link>
      </div>

      <BotaoVidro pendente={pending} rotulo="Entrar" rotuloPendente="Entrando…" />
      <span className="sr-only" role="status">{pending ? "Entrando na sua conta" : ""}</span>

      <p className="lg-criar">Ainda não tem conta? <Link href="/cadastro">Criar conta</Link></p>
    </form>
  );
}
