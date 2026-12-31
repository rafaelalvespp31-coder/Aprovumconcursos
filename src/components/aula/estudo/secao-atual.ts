"use client";
import { useEffect, useState } from "react";
/** Índice da seção que está sendo lida (a última cujo título já passou do terço de cima da tela). */
export function useSecaoAtual(ids: string[]): number {
  const [i, setI] = useState(0), chave = ids.join("|");
  useEffect(() => {
    const lista = chave ? chave.split("|") : []; let raf = 0;
    const ler = () => { raf = 0; const linha = innerHeight * 0.36; let a = 0; lista.forEach((id, k) => { const e = document.getElementById(id); if (e && e.getBoundingClientRect().top <= linha) a = k; }); setI(a); };
    const pedir = () => { if (!raf) raf = requestAnimationFrame(ler); }; pedir(); window.addEventListener("scroll", pedir, { passive: true }); window.addEventListener("resize", pedir);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("scroll", pedir); window.removeEventListener("resize", pedir); };
  }, [chave]);
  return ids.length ? Math.min(i, ids.length - 1) : 0;
}
