import Link from "next/link";
import { requireUser } from "@/server/auth";
import { listExercises, weakCategories } from "@/server/services/redacao";
import { categoriaLabel } from "@/domain/redacao/rubricas";
import { GerarExercicio } from "@/components/redacao/exercicio";
import { Secao, dataBR } from "@/components/redacao/ui";

export const metadata = { title: "Exercícios de redação" };
export const dynamic = "force-dynamic";

export default async function ExerciciosPage() {
  const user = await requireUser("/redacao/exercicios");
  const [lista, fracas] = await Promise.all([listExercises(user.id), weakCategories(user.id)]);
  return (
    <div className="flex flex-col gap-4">
      <Secao titulo="Novo exercício personalizado">
        {fracas.length === 0 ? (
          <p className="text-[16px] text-[var(--rd-tx2)]">Os exercícios são criados a partir dos seus erros reais. <Link href="/redacao/escrever" className="font-semibold text-[var(--rd-vm)]">Envie uma redação</Link> para receber exercícios sob medida.</p>
        ) : (
          <>
            <p className="mb-3 text-[15px] text-[var(--rd-tx2)]">Escolha a dificuldade que mais apareceu nas suas redações:</p>
            <GerarExercicio fracas={fracas} />
          </>
        )}
      </Secao>
      <Secao titulo="Seus exercícios">
        {lista.length === 0 ? <p className="text-[15px] text-[var(--rd-tx2)]">Nenhum exercício ainda.</p> : (
          <ul className="flex flex-col divide-y divide-[var(--rd-fio)]">
            {lista.map((e) => (
              <li key={e.id}>
                <Link href={`/redacao/exercicios/${e.id}`} className="flex items-center justify-between gap-3 py-3">
                  <span><span className="block text-[16px] font-bold text-[var(--rd-tx)]">{categoriaLabel(e.category)}</span><span className="text-[14px] text-[var(--rd-tx2)]">{dataBR(e.createdAt)} · {e.status === "corrigido" ? "corrigido" : "em aberto"}</span></span>
                  {e.score !== null && e.max !== null && <span className="font-extrabold">{e.score}/{e.max}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Secao>
    </div>
  );
}
