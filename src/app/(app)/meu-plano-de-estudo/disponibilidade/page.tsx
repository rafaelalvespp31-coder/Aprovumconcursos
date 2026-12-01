import { requireUser } from "@/server/auth";
import { carregarDisponibilidade } from "@/server/services/inteligencia";
import { FormDisponibilidade } from "@/components/inteligencia/form-disponibilidade";

export const metadata = { title: "Disponibilidade semanal" };
export const dynamic = "force-dynamic";

export default async function DisponibilidadePage({ searchParams }: { searchParams: Promise<{ gerar?: string }> }) {
  const { gerar } = await searchParams;
  const user = await requireUser("/meu-plano-de-estudo/disponibilidade");
  const d = await carregarDisponibilidade(user.id);
  return (
    <>
      <div className="ip-top" style={{ padding: "0 4px" }}>
        <h1 className="ip-h1">{gerar ? "Antes do seu plano: quando você pode estudar?" : "Quando você pode estudar?"}</h1>
        <p className="ip-sub">Informe seus horários reais. O cronograma só usa estas janelas, com pausas entre os blocos. Dia sem horário é dia de descanso.</p>
      </div>
      <FormDisponibilidade inicial={d} gerarDepois={!!gerar} />
    </>
  );
}
