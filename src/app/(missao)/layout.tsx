import { requireUser } from "@/server/auth";
import { EquipePopup } from "@/components/mentor/equipe-popup";
import { Suspense } from "react";
import { MentorFloat } from "@/components/mentor/mentor-float";
import { DesafioWatcher } from "@/components/tatico/desafio-watcher";
import { MenuApp } from "@/components/menu/menu-app";
import { TopoDesktop } from "@/components/menu/topo-desktop";

/** Layout enxuto da Central de Missão: o menu inferior único do app. Mantém só o aviso da Equipe e a presença/convites do Desafio Tático. */
export default async function MissaoLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/painel");
  return (
    <>
      <TopoDesktop nome={user.email?.split("@")[0] ?? null} />
      {children}
      <MenuApp />
      <Suspense fallback={null}><MentorFloat loginId={user.signedInAt ?? "s"} /></Suspense>
      <EquipePopup />
      <DesafioWatcher />
    </>
  );
}
