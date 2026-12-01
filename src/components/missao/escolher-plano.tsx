"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, Loader2, Trash2 } from "lucide-react";
import type { PlanoAluno } from "@/server/services/planos-aluno";
import "./escolher-plano.css";

type Resultado = { ok: true; destino: string } | { ok: false; error: string };
type Exclusao = { ok: true; restantes: number } | { ok: false; error: string };

export function EscolherPlano({ planos: inicial, continuar, excluir }: { planos: PlanoAluno[]; continuar: (editalId: string) => Promise<Resultado>; excluir: (editalId: string) => Promise<Exclusao> }) {
  const router = useRouter();
  const [planos, setPlanos] = useState(inicial);
  const [indo, setIndo] = useState<string | null>(null);
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [apagando, setApagando] = useState<string | null>(null);
  const [erro, setErro] = useState("");

  const ir = async (id: string) => {
    if (indo || apagando) return;
    setIndo(id);
    setErro("");
    const r = await continuar(id).catch((): Resultado => ({ ok: false, error: "Sem conexão. Tente de novo." }));
    if (!r.ok) { setErro(r.error); setIndo(null); return; }
    router.push(r.destino);
  };

  const apagar = async (id: string) => {
    setApagando(id);
    setErro("");
    const r = await excluir(id).catch((): Exclusao => ({ ok: false, error: "Sem conexão. Tente de novo." }));
    setApagando(null);
    setConfirmando(null);
    if (!r.ok) { setErro(r.error); return; }
    if (r.restantes === 0) { router.push("/painel"); return; }
    setPlanos((l) => l.filter((p) => p.editalId !== id).map((p, i) => (planos.find((x) => x.editalId === id)?.ativo ? { ...p, ativo: i === 0 } : p)));
    router.refresh();
  };

  return (
    <main className="ep-pag">
      <p className="ep-tag">Planos de estudo ativos</p>
      <h1 className="ep-tit">Qual concurso você quer estudar agora?</h1>
      <p className="ep-sub">Escolha um plano para continuar. Os outros ficam guardados, com o seu progresso, e você troca quando quiser.</p>
      <ul className="ep-lista">
        {planos.map((p) => (
          <li key={p.editalId} className="ep-item">
            {confirmando === p.editalId ? (
              <div className="ep-confirma" role="alertdialog" aria-label={`Excluir o plano ${p.nome}?`}>
                <p><b>Excluir o plano de {p.nome}?</b><small>O cronograma e o andamento deste plano serão apagados. Isso não pode ser desfeito.</small></p>
                <div className="ep-confirma-bt">
                  <button type="button" className="ep-nao" onClick={() => setConfirmando(null)} disabled={apagando === p.editalId}>Cancelar</button>
                  <button type="button" className="ep-sim" onClick={() => void apagar(p.editalId)} disabled={apagando === p.editalId} data-testid="confirmar-excluir-plano">
                    {apagando === p.editalId ? <Loader2 size={16} className="ep-gira" aria-hidden /> : <Trash2 size={16} aria-hidden />} Excluir
                  </button>
                </div>
              </div>
            ) : (
              <>
                <button type="button" className="ep-plano" data-ativo={p.ativo || undefined} onClick={() => void ir(p.editalId)} disabled={!!indo || !!apagando} aria-busy={indo === p.editalId} data-testid="escolher-plano-item">
                  <span className="ep-info">
                    <b>{p.nome}</b>
                    {p.cargo ? <small>{p.cargo}</small> : null}
                    {p.ativo ? <em><Check size={12} aria-hidden /> Plano atual</em> : null}
                  </span>
                  <span className="ep-ir" aria-hidden>{indo === p.editalId ? <Loader2 size={18} className="ep-gira" /> : <ArrowRight size={18} />}</span>
                </button>
                <button type="button" className="ep-lixo" onClick={() => setConfirmando(p.editalId)} disabled={!!indo || !!apagando} aria-label={`Excluir o plano ${p.nome}`} data-testid="excluir-plano">
                  <Trash2 size={18} aria-hidden />
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      {erro ? <p className="ep-erro" role="alert">{erro}</p> : null}
    </main>
  );
}
