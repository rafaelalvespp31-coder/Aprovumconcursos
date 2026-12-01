"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Check, X } from "lucide-react";
import { lockScroll } from "@/lib/scroll-lock";
import "./oferta-pmsp.css";

/** Concurso do curso à venda: a oferta é sempre da PM SP. */
export const RX_PMSP = /\bpm ?sp\b|policia militar (do estado )?de sao paulo/;

/** Card do curso da PM SP, mostrado a contas gratuitas e em degustação. Fechar (ou "Agora não") segue o que o aluno ia fazer. */
export function OfertaPmsp({ imagem, aoFechar }: { imagem: string | null; aoFechar: () => void }) {
  const botao = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    const solta = lockScroll();
    botao.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => { solta(); window.removeEventListener("keydown", tecla); };
  }, [aoFechar]);

  return (
    <div className="op-fundo" role="dialog" aria-modal="true" aria-labelledby="op-titulo" onClick={(e) => { if (e.target === e.currentTarget) aoFechar(); }}>
      <div className="op-card">
        <button type="button" className="op-x" onClick={aoFechar} aria-label="Fechar"><X size={18} aria-hidden /></button>
        <div className="op-arte" style={imagem ? { backgroundImage: `url("${imagem.replace(/"/g, "%22")}")` } : undefined} aria-hidden />
        <div className="op-corpo">
          <p className="op-tag">Curso completo</p>
          <h2 id="op-titulo" className="op-titulo">PM SP</h2>
          <p className="op-sub">Polícia Militar do Estado de São Paulo</p>
          <ul className="op-lista">
            <li><Check size={15} aria-hidden />Edital estruturado matéria por matéria</li>
            <li><Check size={15} aria-hidden />Aulas, questões e plano de estudo para a prova</li>
          </ul>
          <div className="op-preco">
            <span className="op-parcela"><small>12x de</small> <b>R$ 27,90</b></span>
            <span className="op-vista">ou R$ 300,00 à vista</span>
          </div>
          <Link ref={botao} href="/plano?oferta=pmsp" className="op-cta">Quero o curso da PM SP</Link>
          <button type="button" className="op-agora" onClick={aoFechar}>Agora não</button>
        </div>
      </div>
    </div>
  );
}
