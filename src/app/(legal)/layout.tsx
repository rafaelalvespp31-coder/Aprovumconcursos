import { VoltarGlobal } from "@/components/voltar-global";

/** Páginas legais (termos, privacidade, reembolso, cookies): sempre com o botão Voltar. */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <VoltarGlobal destino="/" />
    </>
  );
}
