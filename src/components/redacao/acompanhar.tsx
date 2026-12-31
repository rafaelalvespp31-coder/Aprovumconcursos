"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { RotateCcw } from "lucide-react";
import { reenviarAction } from "@/app/(app)/redacao/actions";
import { Letras } from "@/components/desempenho/letras";
import { Aviso } from "./ui";
import "@fontsource-variable/mona-sans/wdth.css";
import "./escrita/correcao.css";

const ETAPAS = ["Identificando a modalidade e os critérios", "Interpretando o tema e analisando estrutura, coesão e argumentação", "Revisando gramática, ortografia e pontuação linha por linha", "Aplicando a rubrica de avaliação", "Revisando a consistência da pontuação", "Elaborando o diagnóstico final e o plano de evolução"];

/**
 * Acompanhamento do processamento: atualiza a página até a correção concluir ou falhar. A câmera recuou da folha; a luz da análise para na
 * altura da etapa em que o servidor está de verdade (nada de porcentagem inventada).
 */
export function Acompanhar({ etapa, texto = "" }: { etapa: string | null; texto?: string }) {
  const router = useRouter();
  const [seg, setSeg] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setSeg((s) => s + 1), 1000);
    // Cada refresh renderiza a página inteira no servidor: 12 s e só com a aba visível, para poupar CPU.
    const r = setInterval(() => { if (document.visibilityState === "visible") router.refresh(); }, 12_000);
    return () => {
      clearInterval(t);
      clearInterval(r);
    };
  }, [router]);
  const i = etapa ? ETAPAS.indexOf(etapa) : -1;
  return (
    <section className="ac" role="status" aria-live="polite" data-testid="redacao-processando">
      <div className="ac-cena" aria-hidden>
        <div className="ac-folha" style={{ "--e": (Math.max(0, i) + 0.5) / ETAPAS.length } as React.CSSProperties}><p>{texto.slice(0, 900)}</p><i className="ac-luz" /></div>
      </div>
      <h2><Letras>Avaliando sua redação</Letras></h2>
      <p className="ac-agora"><b>{i >= 0 ? `Etapa ${i + 1} de ${ETAPAS.length}` : "Na fila"}</b><Letras>{i >= 0 ? ETAPAS[i]! : "O professor começa em instantes"}</Letras></p>
      <ol className="ac-etapas" aria-hidden>{ETAPAS.map((e, n) => <li key={e} data-e={n < i ? "feita" : n === i ? "agora" : undefined} />)}</ol>
      <p className="ac-nota">Pode levar alguns minutos ({seg} s). Você pode sair e voltar: a correção continua e fica no histórico.</p>
    </section>
  );
}

export function Falhou({ id, mensagem }: { id: string; mensagem: string | null }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <section className="pc flex flex-col gap-3 p-5" data-testid="redacao-falhou">
      <h2 className="text-[16px] font-extrabold text-[var(--rd-tx)]">A correção não foi concluída</h2>
      <Aviso tom="erro">{mensagem ?? "Ocorreu uma falha no processamento."}</Aviso>
      <p className="text-[15px] text-[var(--rd-tx2)]">Nenhuma nota foi gerada. Sua redação está salva.</p>
      {erro && <Aviso tom="erro">{erro}</Aviso>}
      <div>
        <button type="button" disabled={pend} className="pc-botao" onClick={() => start(async () => { const r = await reenviarAction(id).catch(() => null); if (!r || !r.ok) return setErro(r && !r.ok ? r.error : "Não foi possível reenviar."); router.refresh(); })}>
          <RotateCcw className="h-4 w-4" aria-hidden /> {pend ? "Reenviando…" : "Tentar de novo"}
        </button>
      </div>
    </section>
  );
}
