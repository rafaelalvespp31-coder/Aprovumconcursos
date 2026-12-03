"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import type { Filtros, Opcao, OpcoesFiltro } from "@/domain/concursos-busca";

type Chave = "uf" | "carreira" | "escolaridade" | "faixa" | "banca" | "situacao";
const CAMPOS: Array<{ k: Chave; label: string; todos: string }> = [
  { k: "uf", label: "Estado", todos: "Todos os estados" },
  { k: "carreira", label: "Área de atuação", todos: "Todas as áreas" },
  { k: "escolaridade", label: "Escolaridade", todos: "Qualquer escolaridade" },
  { k: "faixa", label: "Faixa salarial", todos: "Qualquer faixa" },
  { k: "banca", label: "Banca organizadora", todos: "Todas as bancas" },
  { k: "situacao", label: "Situação do edital", todos: "Todas as situações" },
];

/** Seis filtros que funcionam em conjunto. As opções vêm só do que existe no catálogo, com a contagem. */
export function FilterFields({ f, set, opcoes, prefix }: { f: Filtros; set: <K extends keyof Filtros>(k: K, v: Filtros[K]) => void; opcoes: OpcoesFiltro; prefix: string }) {
  return (
    <div className="cx-campos">
      {CAMPOS.map(({ k, label, todos }) => {
        const list: Opcao[] = opcoes[k];
        return (
          <label key={k} className="cx-sel" data-ativo={f[k] ? "" : undefined}>
            <span>{label}</span>
            <select id={`${prefix}-${k}`} value={f[k]} onChange={(e) => set(k, e.target.value)} data-testid={`filtro-${k}`} disabled={list.length === 0}>
              <option value="">{todos}</option>
              {list.map((o) => <option key={o.value} value={o.value}>{o.label} ({o.n})</option>)}
            </select>
          </label>
        );
      })}
    </div>
  );
}

/** <dialog> nativo: foco preso, Esc fecha e o foco volta ao botão que abriu. Clicar fora fecha. */
export function ModalDialog({ open, onClose, label, className = "", children }: { open: boolean; onClose: () => void; label: string; className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`cx-dlg ${className}`}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      {open && (
        <div className="cx-dlg-in">
          <button type="button" className="cx-dlg-x" onClick={onClose} aria-label="Fechar"><X aria-hidden /></button>
          {children}
        </div>
      )}
    </dialog>
  );
}
