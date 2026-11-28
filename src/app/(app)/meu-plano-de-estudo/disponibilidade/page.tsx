import { requireUser } from "@/server/auth";
import { carregarDisponibilidade } from "@/server/services/inteligencia";
import { NavInteligencia } from "@/components/inteligencia/nav";
import { FormDisponibilidade } from "@/components/inteligencia/form-disponibilidade";

export const metadata = { title: "Disponibilidade semanal" };
export const dynamic = "force-dynamic";

export default async function DisponibilidadePage() {
  const user = await requireUser("/meu-plano-de-estudo/disponibilidade");
  const d = await carregarDisponibilidade(user.id);
  return (
    <div className="mx-auto max-w-xl">
      <NavInteligencia ativa="disp" />
      <h1 className="text-[22px] font-extrabold">Quando você pode estudar?</h1>
      <p className="mb-4 mt-1 text-[13.5px] text-[#52525B]">Informe seus horários reais. O cronograma só usa estas janelas, com pausas entre os blocos. Dia sem horário é dia de descanso.</p>
      <FormDisponibilidade inicial={d} />
    </div>
  );
}
