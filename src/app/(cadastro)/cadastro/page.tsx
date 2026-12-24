import { publicEnv } from "@/lib/env";
import { normalizeReferralCode } from "@/domain/referral/code";
import { CadastroForm } from "@/components/cadastro/cadastro-form";
import { EntradaVidro } from "@/components/login/entrada-vidro";
import { MarcaVidro } from "@/components/login/marca";
import "@fontsource-variable/archivo/wdth.css";
import "@/components/login/entrada-vidro.css";
import "@/components/cadastro/cadastro-vidro.css";

export const metadata = { title: "Criar conta" };

/** Criar conta: a mesma cena da tela de entrada (grafite líquido + card de vidro). O formulário é HTML real ligado ao cadastro existente. */
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ ref?: string }> }) {
  const { ref } = await searchParams;
  return (
    <EntradaVidro larga titulo="cd-titulo" lado={<MarcaVidro />}>
      {!publicEnv().configured && (
        <p className="lg-aviso lg-aviso-erro lg-config" role="alert"><span>Autenticação não configurada: defina NEXT_PUBLIC_SUPABASE_URL e NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.</span></p>
      )}
      <CadastroForm refInicial={normalizeReferralCode(ref) ?? ""} />
    </EntradaVidro>
  );
}
