"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { CircleAlert, Info } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { signIn, type AuthState } from "@/app/(auth)/actions";
import { avisarCena } from "./sinais";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
  const [emailOk, setEmailOk] = useState(false);
  const [caps, setCaps] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const gota = useRef<HTMLSpanElement>(null);

  const emailError = local.email ?? state.fieldErrors?.email;
  const passwordError = local.password ?? state.fieldErrors?.password;
  const recusado = !pending && !!(state.error || state.fieldErrors);

  useEffect(() => { avisarCena({ tipo: "ocupado", sim: pending }); }, [pending]);
  // Recusa: o card balança uma vez, como quem diz não, e para
  const sacudir = () => {
    const c = form.current?.closest(".lg-card");
    if (c && !calmo()) gsap.fromTo(c, { x: 0 }, { keyframes: { x: [0, -11, 9, -6, 3, 0] }, duration: 0.5, ease: "power2.out", clearProps: "transform" });
  };
  useEffect(() => { if (recusado) sacudir(); }, [recusado, state]);

  // A gota de foco: estica na direção do campo novo e assenta
  const focar = (el: HTMLElement | null) => {
    const g = gota.current;
    if (!g) return;
    if (!el) { gsap.to(g, { autoAlpha: 0, duration: 0.22, overwrite: true }); return; }
    const y = el.offsetTop, h = el.offsetHeight, visivel = Number(gsap.getProperty(g, "opacity")) > 0.1, de = Number(gsap.getProperty(g, "y"));
    if (!visivel || calmo()) { gsap.killTweensOf(g); gsap.set(g, { y, height: h, scaleX: 1, scaleY: 1 }); gsap.fromTo(g, { autoAlpha: 0, scale: calmo() ? 1 : 0.96 }, { autoAlpha: 1, scale: 1, duration: 0.24, ease: "power3.out" }); return; }
    const estica = Math.min(0.5, Math.abs(y - de) / 220);
    gsap.timeline({ defaults: { overwrite: "auto" } }).set(g, { height: h, autoAlpha: 1 })
      .to(g, { y, duration: 0.55, ease: "elastic.out(1,0.72)" }, 0)
      .to(g, { scaleY: 1 + estica, scaleX: 1 - estica * 0.22, duration: 0.12, ease: "power2.out" }, 0)
      .to(g, { scaleY: 1, scaleX: 1, duration: 0.5, ease: "elastic.out(1,0.6)" }, 0.12);
  };
  // Um erro novo empurra os campos: a gota acompanha o campo em foco
  useEffect(() => {
    const el = document.activeElement?.closest<HTMLElement>(".lg-campo");
    if (el && gota.current && form.current?.contains(el)) gsap.set(gota.current, { y: el.offsetTop });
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
          sacudir();
          (e.currentTarget.querySelector(errs.email ? "#login-email" : "#login-senha") as HTMLInputElement | null)?.focus();
        } else avisarCena({ tipo: "sinal", campo: 2 });
      }}
    >
      <input type="hidden" name="next" value={next ?? ""} />
      <input type="hidden" name="rememberField" value="1" />

      {notice && <p className="lg-aviso" role="status"><Info aria-hidden /> <span>{notice}</span></p>}
      {state.error && <p className="lg-aviso lg-aviso-erro" role="alert"><CircleAlert aria-hidden /> <span>{state.error}</span></p>}

      <div
        className="lg-campos"
        onFocus={(e) => { if (!(e.target instanceof HTMLInputElement)) return; focar(e.target.closest<HTMLElement>(".lg-campo")); avisarCena({ tipo: "sinal", campo: e.target.name === "email" ? 0 : 1 }); }}
        onBlur={(e) => { setCaps(false); if (!e.relatedTarget?.closest(".lg-campo")) focar(null); }}
      >
        <span ref={gota} className="lg-gota" aria-hidden="true"><i /></span>

        <div className="lg-campo" data-campo="email" data-erro={emailError ? "" : undefined}>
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
            onInput={(e) => { setEmailOk(EMAIL.test(e.currentTarget.value.trim())); avisarCena({ tipo: "sinal", campo: 0 }); if (local.email) setLocal((l) => ({ ...l, email: undefined })); }}
          />
          <label htmlFor="login-email">E-mail</label>
          {/* o visto da marca se desenha quando o endereço está completo */}
          <svg className="lg-visto" data-ok={emailOk ? "" : undefined} viewBox="0 0 32 24" width="26" height="20" aria-hidden="true"><path d="M3 12.500 11 20.500 29 3" pathLength="1" /></svg>
        </div>
        {emailError && <p id="login-email-erro" className="lg-erro" role="alert"><CircleAlert aria-hidden />{emailError}</p>}

        <div className="lg-campo" data-campo="senha" data-erro={passwordError ? "" : undefined}>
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
            onInput={() => { avisarCena({ tipo: "sinal", campo: 1 }); if (local.password) setLocal((l) => ({ ...l, password: undefined })); }}
          />
          <label htmlFor="login-senha">Senha</label>
          <button type="button" className="lg-olho" data-aberto={show ? "" : undefined} onClick={() => setShow((s) => !s)} aria-label={show ? "Ocultar senha" : "Mostrar senha"} aria-pressed={show}>
            <svg viewBox="0 0 32 32" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path className="lg-palp" d="M4 16c3.400-5.300 7.400-8 12-8s8.600 2.700 12 8" />
              <path d="M4 16c3.400 5.300 7.400 8 12 8s8.600-2.700 12-8" />
              <circle className="lg-iris" cx="16" cy="16" r="4" fill="currentColor" stroke="none" />
              <path className="lg-cilio" d="m8.500 21.500-2 3M16 24v3.500m7.500-6 2 3" />
            </svg>
          </button>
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

      <button
        type="submit"
        disabled={pending}
        data-campo="entrar"
        data-indo={pending ? "" : undefined}
        className="lg-botao"
        onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`); e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`); }}
      >
        <span className="lg-botao-luz" aria-hidden="true" />
        <span className="lg-botao-t">{pending ? "Entrando…" : "Entrar"}</span>
        <span className="lg-pino" aria-hidden="true">
          <svg className="lg-seta" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          <svg className="lg-gira" viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round"><circle cx="24" cy="24" r="19" pathLength="1" /></svg>
        </span>
      </button>
      <span className="sr-only" role="status">{pending ? "Entrando na sua conta" : ""}</span>

      <p className="lg-criar">Ainda não tem conta? <Link href="/cadastro">Criar conta</Link></p>
    </form>
  );
}
