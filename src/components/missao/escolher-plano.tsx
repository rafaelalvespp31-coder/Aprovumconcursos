"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import type { PlanoAluno } from "@/server/services/planos-aluno";
import "./escolher-plano.css";

type Resultado = { ok: true; destino: string } | { ok: false; error: string };

export function EscolherPlano({ planos, continuar }: { planos: PlanoAluno[]; continuar: (editalId: string) => Promise<Resultado> }) {
  const router = useRouter();
  const [indo, setIndo] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  const ir = async (id: string) => {
    if (indo) return;
    setIndo(id);
    setErro("");
    const r = await continuar(id).catch((): Resultado => ({ ok: false, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) { setErro(r.error); setIndo(null); return; }
    router.push(r.destino);
  };

  return (
    <main className="ep-pag">
      <p className="ep-tag">Seus planos de estudo</p>
      <h1 className="ep-tit">Qual plano você quer continuar estudando?</h1>
      <p className="ep-sub">Você montou mais de um plano. O que você não escolher fica guardado, com o seu progresso, e você troca quando quiser.</p>
      <ul className="ep-lista">
        {planos.map((p) => (
          <li key={p.editalId}>
            <button type="button" className="ep-plano" data-ativo={p.ativo || undefined} onClick={() => void ir(p.editalId)} disabled={!!indo} aria-busy={indo === p.editalId} data-testid="escolher-plano-item">
              <span className="ep-info">
                <b>{p.nome}</b>
                {p.cargo ? <small>{p.cargo}</small> : null}
                {p.ativo ? <em><Check size={12} aria-hidden /> Plano atual</em> : null}
              </span>
              <span className="ep-ir" aria-hidden>{indo === p.editalId ? <Loader2 size={18} className="ep-gira" /> : <ArrowRight size={18} />}</span>
            </button>
          </li>
        ))}
      </ul>
      {erro ? <p className="ep-erro" role="alert">{erro}</p> : null}
    </main>
  );
}
