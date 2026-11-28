"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Stethoscope } from "lucide-react";
import { criarDiagnosticoAction } from "@/app/(app)/meu-plano-de-estudo/actions";

export function IniciarDiagnostico({ rotulo, tipo = "diagnostico" }: { rotulo: string; tipo?: "diagnostico" | "simulado" }) {
  const router = useRouter();
  const [pend, start] = useTransition();
  const [erro, setErro] = useState<string | null>(null);
  return (
    <div className="mt-3">
      <button type="button" disabled={pend} onClick={() => start(async () => { setErro(null); const r = await criarDiagnosticoAction(tipo); if (!r.ok) return setErro(r.error); router.push(`/questoes/cadernos/${r.id}`); })}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#E10600] px-4 text-[14.5px] font-extrabold text-white active:scale-95 disabled:opacity-60">
        {pend ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Stethoscope className="h-4 w-4" aria-hidden />} {rotulo}
      </button>
      {erro && <p role="alert" className="mt-2 text-[12.5px] font-semibold text-[#C40500]">{erro}</p>}
    </div>
  );
}
