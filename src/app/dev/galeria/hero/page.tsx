import { HeroOperador } from "@/components/hero/hero-operador";
import { AssinarTopo } from "@/components/plano/assinar";

/** Galeria: a página inicial. `?gratis=1` mostra o botão "Assinar" do plano gratuito (chave de pagamento de exemplo). */
export default async function Page({ searchParams }: { searchParams: Promise<{ gratis?: string }> }) {
  const { gratis } = await searchParams;
  return (
    <>
      {gratis && <AssinarTopo mp={{ publicKey: "TEST-exemplo", email: "aluno@exemplo.com", refCupom: null }} />}
      <HeroOperador />
    </>
  );
}
