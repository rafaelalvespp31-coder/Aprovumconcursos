import { requireUser } from "@/server/auth";
import { VoltarGlobal } from "@/components/voltar-global";
import { EquipePopup } from "@/components/mentor/equipe-popup";
import { Suspense } from "react";
import { MentorFloat } from "@/components/mentor/mentor-float";
import { DesafioWatcher } from "@/components/tatico/desafio-watcher";

/** Layout enxuto da Central de Missão: sem menu do app. Mantém só o aviso da Equipe e a presença/convites do Desafio Tático. */
export default async function MissaoLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/painel");
  return (
    <>
      {children}
      <Suspense fallback={null}><MentorFloat loginId={user.signedInAt ?? "s"} /></Suspense>
      <VoltarGlobal />
      <EquipePopup />
      <DesafioWatcher />
    </>
  );
}
