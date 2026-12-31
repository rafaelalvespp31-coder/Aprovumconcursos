"use client";
import { useSyncExternalStore } from "react";
/** O lugar da barra de ferramentas onde a aula encaixa o anel de progresso. A barra e a leitura são peças separadas da página. */
let vaga: HTMLElement | null = null; const ouvintes = new Set<() => void>();
export const abrirVaga = (el: HTMLElement | null) => { if (vaga === el) return; vaga = el; queueMicrotask(() => ouvintes.forEach((f) => f())); };
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export const useVaga = () => useSyncExternalStore(assinar, () => vaga, () => null);
