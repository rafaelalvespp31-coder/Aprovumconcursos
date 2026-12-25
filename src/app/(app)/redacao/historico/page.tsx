import Link from "next/link";
import { requireUser } from "@/server/auth";
import { listHistory } from "@/server/services/redacao";
import { MODALIDADE_LABEL, Secao, dataBR } from "@/components/redacao/ui";

export const metadata = { title: "Histórico de redações" };
export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { rascunho: "Rascunho", enviada: "Enviada", processando: "Corrigindo…", concluida: "Corrigida", falhou: "Falhou" };

export default async function HistoricoPage() {
  const user = await requireUser("/redacao/historico");
  const itens = await listHistory(user.id);
  return (
    <Secao titulo="Suas redações">
      {itens.length === 0 ? (
        <p className="text-[16px] text-[var(--rd-tx2)]">Você ainda não escreveu nenhuma redação. <Link href="/redacao/escrever" className="font-semibold text-[var(--rd-vm)]">Começar agora</Link></p>
      ) : (
        <ul className="flex flex-col divide-y divide-[var(--rd-fio)]" data-testid="redacao-historico">
          {itens.map((i) => (
            <li key={i.id}>
              <Link href={i.status === "rascunho" ? `/redacao/escrever?id=${i.id}` : `/redacao/${i.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0">
                  <span className="block text-[16px] font-bold text-[var(--rd-tx)] [overflow-wrap:anywhere]">{i.title}{i.parentId ? " · reescrita" : ""}</span>
                  <span className="text-[14px] text-[var(--rd-tx2)]">{MODALIDADE_LABEL[i.modality] ?? i.modality} · {i.wordCount} palavras · {dataBR(i.createdAt)} · {STATUS[i.status] ?? i.status}</span>
                </span>
                {i.score !== null && i.max !== null ? <span className="shrink-0 text-[16px] font-extrabold text-[var(--rd-tx)]">{i.score}<span className="text-[14px] text-[var(--rd-tx3)]">/{i.max}</span></span> : null}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Secao>
  );
}
