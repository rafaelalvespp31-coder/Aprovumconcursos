"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import type { ItemDominio } from "@/domain/content/blocos";
import { useStored } from "@/components/use-stored";

const VAZIO: Record<string, boolean> = {};

/** Checklist da aula: o aluno marca o que já domina; fica guardado neste aparelho. */
export function Dominio({ itens, chave, texto }: { itens: ItemDominio[]; chave: string; texto: (md: string) => ReactNode }) {
  const [marcas, setMarcas] = useStored<Record<string, boolean>>(`na:dominio:${chave}`, VAZIO), feito = (i: number) => marcas[i] ?? itens[i]!.feito, n = itens.filter((_, i) => feito(i)).length;
  return (
    <div className="ed-dm" data-testid="dominio">
      <div className="dm-topo"><p role="status"><b>{n}</b> de {itens.length} que você já domina</p><span className="dm-barra" aria-hidden><i style={{ transform: `scaleX(${n / itens.length})` }} /></span></div>
      <ul>{itens.map((it, i) => <li key={i}><button type="button" role="checkbox" aria-checked={feito(i)} onClick={() => setMarcas({ ...marcas, [i]: !feito(i) })}><i aria-hidden><Check size={16} strokeWidth={3} /></i><span>{texto(it.md)}</span></button></li>)}</ul>
    </div>
  );
}
