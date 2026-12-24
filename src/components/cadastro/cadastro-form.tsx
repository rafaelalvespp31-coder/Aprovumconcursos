"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, CircleAlert, X } from "lucide-react";
import { signUp, type AuthState } from "@/app/(auth)/actions";
import { normalizeWhatsapp } from "@/domain/contact/whatsapp";
import { BotaoVidro, Gota, MioloBotao, OlhoSenha, Visto, assentarGota, moverGota, sacudirCard } from "@/components/login/pecas";
import { avisarCena } from "@/components/login/sinais";

type St = AuthState & { n?: number };
const initial: St = {};
/** Cada resposta do servidor ganha um número: o card volta a balançar mesmo com o mesmo erro. */
const submit = async (s: St, form: FormData): Promise<St> => ({ ...(await signUp(s, form)), n: (s.n ?? 0) + 1 });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** (31) 99999-9999 enquanto digita (só dígitos; até 11). */
export function maskPhone(v: string): string {
  const d = v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** Mesmas regras do servidor: 8 a 72 caracteres, com letras e números. */
export function passwordChecks(p: string) {
  return { tamanho: p.length >= 8 && p.length <= 72, letras: /[A-Za-z]/.test(p), numeros: /\d/.test(p) };
}

function Erro({ id, msg }: { id: string; msg: string | null }) {
  if (!msg) return null;
  return <p id={`${id}-erro`} className="lg-erro" role="alert"><CircleAlert aria-hidden />{msg}</p>;
}

/** Rola o campo para o centro quando o teclado do celular abre (para não cobrir o campo). */
function manterVisivel(el: HTMLElement) {
  if (window.innerWidth >= 900) return;
  window.setTimeout(() => {
    // Só rola se o teclado (área visível menor) estiver cobrindo o campo.
    const vv = window.visualViewport;
    const r = el.getBoundingClientRect();
    const bottom = vv ? vv.height + vv.offsetTop : window.innerHeight;
    if (r.bottom > bottom - 12 || r.top < 0) el.scrollIntoView({ block: "center", behavior: "smooth" });
  }, 320);
}

const CAMPOS = ["name", "gender", "whatsapp", "email", "password", "consent"] as const;
type Campo = (typeof CAMPOS)[number];
/** Aviso de cada campo no navegador (as mesmas regras do servidor, que continua conferindo tudo). */
const AVISO: Record<Campo, string> = {
  name: "Informe seu nome.",
  gender: "Escolha o gênero do seu avatar.",
  whatsapp: "Informe um WhatsApp válido com DDD ou deixe em branco.",
  email: "Informe um e-mail válido.",
  password: "Use pelo menos 8 caracteres, com letras e números.",
  consent: "É preciso aceitar os termos e a política de privacidade.",
};

/** Formulário de cadastro em vidro, ligado ao cadastro real (Supabase, ação `signUp`). */
export function CadastroForm({ refInicial = "" }: { refInicial?: string }) {
  const [state, action, pending] = useActionState(submit, initial);
  const [f, setF] = useState({ name: "", gender: "" as "" | "m" | "f", whatsapp: "", email: "", password: "", consent: false, referral: refInicial });
  const [show, setShow] = useState(false);
  // Avisos só depois da 1ª tentativa de envio (erro surgindo no blur desloca o botão sob o dedo).
  const [tried, setTried] = useState(false);
  const termos = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const gota = useRef<HTMLSpanElement>(null);

  const pw = passwordChecks(f.password);
  const pwScore = Number(pw.tamanho) + Number(pw.letras) + Number(pw.numeros);
  const valid: Record<Campo, boolean> = {
    name: f.name.trim().length >= 2,
    gender: f.gender !== "",
    whatsapp: f.whatsapp.trim() === "" || normalizeWhatsapp(f.whatsapp) !== null,
    email: EMAIL.test(f.email.trim()),
    password: pwScore === 3,
    consent: f.consent,
  };
  const done = !!state.message;
  const feitos = CAMPOS.filter((k) => k !== "whatsapp" && valid[k]).length;

  // Campo corrigido some com o aviso (a senha mantém o do servidor, que pode recusar senha fraca).
  const err = (k: Campo) => (k !== "password" && valid[k] ? null : state.fieldErrors?.[k] ?? (tried && !valid[k] ? AVISO[k] : null));
  const e = Object.fromEntries(CAMPOS.map((k) => [k, err(k)])) as Record<Campo, string | null>;
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));

  const irPara = (k: string | undefined) => {
    const el = k ? form.current?.querySelector<HTMLElement>(`[data-campo="${k}"]`) : null;
    el?.focus({ preventScroll: true });
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  };

  // Erro vindo do servidor: o card balança e o primeiro campo com erro recebe o foco.
  useEffect(() => {
    if (!state.error && !state.fieldErrors) return;
    sacudirCard(form.current);
    if (state.fieldErrors) irPara(Object.keys(state.fieldErrors)[0]);
    else form.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [state]);
  useEffect(() => { avisarCena({ tipo: "ocupado", sim: pending }); }, [pending]);
  useEffect(() => { assentarGota(gota.current, form.current); }, [e.name, e.gender, e.whatsapp, e.email, e.password, f.password]);
  useEffect(() => { if (done) { window.scrollTo({ top: 0 }); avisarCena({ tipo: "sinal", de: null }); } }, [done]);

  if (done) {
    return (
      <div className="cv-pronto" role="status">
        <svg viewBox="0 0 32 24" width="92" height="69" aria-hidden="true"><path d="M3 12.500 11 20.500 29 3" pathLength="1" /></svg>
        <h1 id="cd-titulo" className="lg-titulo">Conta criada. <b>Falta só confirmar!</b></h1>
        <p>{state.message}</p>
        <p className="cv-dica">Não chegou? Confira também a caixa de spam e as promoções.</p>
        <Link href="/entrar" className="lg-botao"><MioloBotao>Ir para o login</MioloBotao></Link>
      </div>
    );
  }

  return (
    <>
      <h1 id="cd-titulo" className="lg-titulo">Crie sua <b>conta.</b></h1>
      <p className="cv-sub">Comece agora sua jornada rumo à aprovação!</p>
      {/* fio de luz: avança a cada campo obrigatório certo */}
      <div className="cv-fio" aria-hidden="true"><i style={{ transform: `scaleX(${feitos / 5})` }} /></div>

      <form
        ref={form}
        action={action}
        noValidate
        className="lg-form"
        onSubmit={(ev) => {
          setTried(true);
          const ruim = CAMPOS.find((k) => !valid[k]);
          if (ruim) { ev.preventDefault(); sacudirCard(ev.currentTarget); irPara(ruim); }
          else avisarCena({ tipo: "sinal", de: (ev.nativeEvent as SubmitEvent).submitter });
        }}
      >
        {state.error && <p className="lg-aviso lg-aviso-erro" role="alert"><CircleAlert aria-hidden /> <span>{state.error}</span></p>}
        {/* Indicação só por link (?ref=): sem campo de ID para o aluno digitar. */}
        <input type="hidden" name="referral" value={f.referral} />

        <div
          className="lg-campos"
          onFocus={(ev) => {
            const c = (ev.target as Element).closest<HTMLElement>(".lg-campo");
            if (!c || !(ev.target instanceof HTMLInputElement)) return;
            moverGota(gota.current, c); avisarCena({ tipo: "sinal", de: c }); manterVisivel(c);
          }}
          onBlur={(ev) => { if (!ev.relatedTarget?.closest(".lg-campo")) moverGota(gota.current, null); }}
          onInput={(ev) => avisarCena({ tipo: "sinal", de: ev.target as Element })}
        >
          <Gota ref={gota} />

          <div>
            <div className="lg-campo" data-erro={e.name ? "" : undefined}>
              <input id="name" name="name" data-campo="name" autoComplete="name" required maxLength={80} placeholder=" " value={f.name} onChange={(ev) => set("name", ev.target.value)} aria-invalid={!!e.name} aria-describedby={e.name ? "name-erro" : undefined} />
              <label htmlFor="name">Nome</label>
              <Visto ok={valid.name} />
            </div>
            <Erro id="name" msg={e.name} />
          </div>

          <fieldset className="cv-genero" aria-describedby={e.gender ? "gender-erro" : undefined}>
            <legend><b>Gênero</b> (defina o seu avatar)</legend>
            <div className="cv-nichos" data-testid="cadastro-genero" data-sel={f.gender || undefined} data-erro={e.gender ? "" : undefined}>
              <span className="cv-luz" aria-hidden="true" />
              {([["m", "Masculino", "masculino", 517], ["f", "Feminino", "feminino", 365]] as const).map(([v, l, arq, w]) => (
                <label key={v} className="cv-nicho" data-sel={f.gender === v ? "" : undefined}>
                  <input type="radio" name="gender" value={v} required data-campo={v === "m" ? "gender" : undefined} checked={f.gender === v} onChange={() => set("gender", v)} />
                  {/* eslint-disable-next-line @next/next/no-img-element -- recorte fixo da arte oficial do avatar */}
                  <img src={`/cadastro/avatar-${arq}.webp`} alt="" width={w} height={560} decoding="async" />
                  <b>{l}</b>
                </label>
              ))}
            </div>
            <Erro id="gender" msg={e.gender} />
          </fieldset>

          <div className="cv-dupla">
            <div>
              <div className="lg-campo" data-erro={e.email ? "" : undefined}>
                <input id="email" name="email" data-campo="email" type="email" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} placeholder=" " required maxLength={254} value={f.email} onChange={(ev) => set("email", ev.target.value)} aria-invalid={!!e.email} aria-describedby={e.email ? "email-erro" : undefined} />
                <label htmlFor="email">E-mail</label>
                <Visto ok={valid.email} />
              </div>
              <Erro id="email" msg={e.email} />
            </div>
            <div>
              <div className="lg-campo" data-erro={e.whatsapp ? "" : undefined}>
                <input id="whatsapp" name="whatsapp" data-campo="whatsapp" type="tel" autoComplete="tel-national" inputMode="tel" placeholder=" " maxLength={16} value={f.whatsapp} onChange={(ev) => set("whatsapp", maskPhone(ev.target.value))} aria-invalid={!!e.whatsapp} aria-describedby={`whatsapp-dica${e.whatsapp ? " whatsapp-erro" : ""}`} data-testid="cadastro-whatsapp" />
                <label htmlFor="whatsapp">WhatsApp (opcional)</label>
                <Visto ok={valid.whatsapp && f.whatsapp.trim() !== ""} />
              </div>
              <Erro id="whatsapp" msg={e.whatsapp} />
            </div>
          </div>
          <p id="whatsapp-dica" className="cv-dica">WhatsApp com DDD. Só usamos para te adicionar ao grupo dos alunos.</p>

          <div>
            <div className="lg-campo" data-erro={e.password ? "" : undefined}>
              <input id="password" name="password" data-campo="password" type={show ? "text" : "password"} autoComplete="new-password" placeholder=" " required maxLength={72} value={f.password} onChange={(ev) => set("password", ev.target.value)} aria-invalid={!!e.password} aria-describedby={`password-regras${e.password ? " password-erro" : ""}`} />
              <label htmlFor="password">Senha</label>
              <OlhoSenha aberto={show} alternar={() => setShow((s) => !s)} />
            </div>
            <Erro id="password" msg={e.password} />
            <p id="password-regras" className="cv-regras">
              {([[pw.tamanho, "8+ caracteres"], [pw.letras, "letras"], [pw.numeros, "números"]] as const).map(([ok, t]) => (
                <span key={t} data-ok={ok ? "" : undefined}><i aria-hidden="true"><Check strokeWidth={4} /></i>{t}<span className="sr-only">{ok ? " (atendido)" : " (falta)"}</span></span>
              ))}
            </p>
          </div>
        </div>

        <div className="cv-termos" data-erro={e.consent ? "" : undefined}>
          <label>
            <input type="checkbox" name="consent" data-campo="consent" checked={f.consent} onChange={(ev) => { set("consent", ev.target.checked); avisarCena({ tipo: "sinal", de: ev.target }); }} aria-invalid={!!e.consent} aria-describedby={e.consent ? "consent-erro" : undefined} />
            <i aria-hidden="true"><Check strokeWidth={3.6} /></i>
            <span>Li e aceito os <a href="/termos" target="_blank" rel="noopener">termos de uso</a> e a <a href="/privacidade" target="_blank" rel="noopener">política de privacidade</a>.</span>
          </label>
          <p>Meus dados são usados para fornecer o serviço e posso pedir a exclusão a qualquer momento. <button type="button" onClick={() => termos.current?.showModal()}>Ver termos</button></p>
        </div>
        <Erro id="consent" msg={e.consent} />

        <BotaoVidro pendente={pending} rotulo="Criar conta" rotuloPendente="Criando conta…" />
        <span className="sr-only" role="status">{pending ? "Criando sua conta" : ""}</span>
        <p className="lg-criar">Já tem conta? <Link href="/entrar">Entrar</Link></p>
      </form>

      <dialog ref={termos} className="cv-dialogo" aria-labelledby="cd-termos-titulo" onClick={(ev) => ev.target === ev.currentTarget && termos.current?.close()}>
        <div>
          <button type="button" className="cv-fechar" onClick={() => termos.current?.close()} aria-label="Fechar"><X aria-hidden /></button>
          <h2 id="cd-termos-titulo">Termos de uso <b>e privacidade</b></h2>
          <p><a href="/termos" target="_blank" rel="noopener">Termos de uso</a> · <a href="/privacidade" target="_blank" rel="noopener">Política de privacidade</a> · <a href="/cookies" target="_blank" rel="noopener">Cookies</a> · <a href="/reembolso" target="_blank" rel="noopener">Reembolso</a></p>
          <p>Ao criar sua conta no APROVUM, você concorda com o uso dos dados informados neste cadastro apenas para fornecer o serviço:</p>
          <ul>
            <li><b>Nome e e-mail:</b> identificar sua conta, entrar na plataforma e recuperar a senha.</li>
            <li><b>Gênero:</b> definir o seu avatar.</li>
            <li><b>WhatsApp (opcional):</b> te adicionar ao grupo dos alunos.</li>
            <li><b>Seu estudo</b> (aulas, questões e progresso): acompanhar a sua preparação.</li>
          </ul>
          <p>Cada conta é pessoal e fica conectada em um aparelho por vez. Você pode pedir a exclusão dos seus dados a qualquer momento.</p>
          <button type="button" className="lg-botao" onClick={() => { set("consent", true); termos.current?.close(); }}><MioloBotao>Li e aceito</MioloBotao></button>
        </div>
      </dialog>
    </>
  );
}
