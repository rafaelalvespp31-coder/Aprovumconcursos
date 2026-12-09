import { requireUser } from "@/server/auth";
import { EquipePopup } from "@/components/mentor/equipe-popup";
import { Suspense } from "react";
import { MentorFloat } from "@/components/mentor/mentor-float";
import { DesafioWatcher } from "@/components/tatico/desafio-watcher";
import { MenuApp } from "@/components/menu/menu-app";
import { getProfile } from "@/server/queries";
import { effectivePlan } from "@/domain/plans/limits";
import { TopoDesktop } from "@/components/menu/topo-desktop";

/** Layout enxuto da Central de Missão: o menu inferior único do app. Mantém só o aviso da Equipe e a presença/convites do Desafio Tático. */
export default async function MissaoLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/painel");
  const { subscription } = await getProfile();
  const sub = subscription as unknown as { plan_id: string; status: string; current_period_end?: string | null } | null;
  const pago = effectivePlan(sub ? { planId: sub.plan_id, status: sub.status, currentPeriodEnd: sub.current_period_end ?? null } : null).paid;
  return (
    <>
      <TopoDesktop nome={user.email?.split("@")[0] ?? null} />
      {children}
      <MenuApp semPlano={pago} />
      <Suspense fallback={null}><MentorFloat loginId={user.signedInAt ?? "s"} /></Suspense>
      <EquipePopup />
      <DesafioWatcher />
    </>
  );
}
