/** Cada troca de aba remonta só este bloco: entrada suave do conteúdo, com o palco e as abas parados. */
export default function PlanoTemplate({ children }: { children: React.ReactNode }) {
  return <div className="ip-pagina">{children}</div>;
}
