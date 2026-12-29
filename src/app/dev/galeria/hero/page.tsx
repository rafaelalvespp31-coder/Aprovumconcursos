import { HeroOperador } from "@/components/hero/hero-operador";
import { mentorPanelDemos } from "../mentor-fixtures";
import { AssinarTopo } from "@/components/plano/assinar";

/** Galeria: a página inicial. `?gratis=1` mostra o botão "Assinar" do plano gratuito (chave de pagamento de exemplo). `?mentor=completo|sem_dados|sessao|erro` muda o estado do Mentor. */
export default async function Page({ searchParams }: { searchParams: Promise<{ gratis?: string; vazio?: string; mentor?: string }> }) {
  const { gratis, vazio, mentor } = await searchParams;
  return (
    <>
      {gratis && <AssinarTopo mp={{ publicKey: "TEST-exemplo", email: "aluno@exemplo.com", refCupom: null }} />}
      <HeroOperador demo={mentorPanelDemos[mentor ?? "ok"] ?? mentorPanelDemos.ok} base="/dev/galeria" dados={Promise.resolve({ nome: "Rafael", aula: vazio ? null : { href: "/dev/galeria/aula", titulo: "Tipicidade e resultado", estudo: "Teoria do crime: fato típico", feitas: 7, total: 12, minutos: 15 } })} />
    </>
  );
}
