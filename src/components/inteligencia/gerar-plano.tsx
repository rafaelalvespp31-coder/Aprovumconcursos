"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Sparkles } from "lucide-react";
import { gerarPlanoAction } from "@/app/(app)/meu-plano-de-estudo/actions";

/** Gera (ou refaz) o cronograma e mostra o que o motor considerou, com avisos claros do que é provisório. */
export function GerarPlano({ rotulo = "Gerar meu cronograma" }: { rotulo?: string }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  const [avisos, setAvisos] = useState<string[]>([]);
  const gerar = () => start(async () => {
    setErro(null);
    const r = await gerarPlanoAction();
    if (!r.ok) return setErro(r.error);
    setAvisos(r.resultado.avisos);
    router.refresh();
  });
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <button type="button" onClick={gerar} disabled={pend} data-testid="gerar-plano" className="ip-btn ip-bloco">
        {pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />} {pend ? "Montando seu cronograma…" : rotulo}
      </button>
      {erro && <p role="alert" className="ip-erro">{erro}</p>}
      {avisos.length > 0 && <ul className="ip-mini" style={{ paddingLeft: 18 }}>{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
    </div>
  );
}
