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
    <div className="flex flex-col gap-2">
      <button type="button" onClick={gerar} disabled={pend} data-testid="gerar-plano" className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-[#E10600] px-5 text-[15px] font-extrabold text-white active:scale-[0.98] disabled:opacity-60">
        {pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />} {pend ? "Montando seu cronograma…" : rotulo}
      </button>
      {erro && <p role="alert" className="text-[13px] font-semibold text-[#C40500]">{erro}</p>}
      {avisos.length > 0 && <ul className="list-disc space-y-1 pl-5 text-[12.5px] text-[#52525B]">{avisos.map((a) => <li key={a}>{a}</li>)}</ul>}
    </div>
  );
}
