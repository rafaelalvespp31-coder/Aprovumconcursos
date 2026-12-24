import { publicEnv } from "@/lib/env";
import { ENDED_ELSEWHERE } from "@/lib/session";
import Link from "next/link";
import { LoginForm } from "@/components/login/login-form";
import { EntradaVidro } from "@/components/login/entrada-vidro";
import "@fontsource-variable/archivo/wdth.css";
import "@/components/login/entrada-vidro.css";

export const metadata = { title: "Entrar" };

const NOTICES: Record<string, string> = {
  saiu: "Você saiu da sua conta.",
  link: "O link é inválido ou expirou. Entre novamente ou solicite um novo link.",
  [ENDED_ELSEWHERE]: "Sua conta foi acessada em outro aparelho e esta sessão foi encerrada. Cada conta fica conectada em um aparelho por vez.",
};

/**
 * Tela de entrada: grafite líquido em tela cheia e, sobre ele, o card de vidro. Todo o formulário é HTML real, conectado ao login
 * existente (Supabase). Largo: marca e frase à esquerda, card à direita. Celular: marca no alto, card abaixo.
 */
export default async function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const notice = sp.saiu ? NOTICES.saiu : sp.erro === "link" ? NOTICES.link : sp.motivo === ENDED_ELSEWHERE ? NOTICES[ENDED_ELSEWHERE] : null;
  const configured = publicEnv().configured;
  return (
    <EntradaVidro
      lado={
        <>
          <Link href="/" aria-label="APROVUM — início" className="lg-logo">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/images/aprovum-logo-novo-claro.png" alt="APROVUM Concursos" width={1000} height={542} fetchPriority="high" />
          </Link>
          <p className="lg-frase"><span>Sua preparação.</span> <b>Seu próximo cargo.</b></p>
        </>
      }
    >
      <h1 id="login-titulo" className="lg-titulo">Que bom te ver <b>de novo.</b></h1>
      {!configured && (
        <p className="lg-aviso lg-aviso-erro" role="alert"><span>Autenticação não configurada: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.</span></p>
      )}
      <LoginForm next={sp.next} notice={notice} />
    </EntradaVidro>
  );
}
