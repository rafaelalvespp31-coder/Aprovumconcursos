"use client";

import { useSyncExternalStore, type MouseEvent } from "react";
import { assinarTema, temaAtual, trocarTema, type Tema } from "./tema";

const servidor = (): Tema => "claro";

export function useTema(): Tema {
  return useSyncExternalStore(assinarTema, temaAtual, servidor);
}

const centro = (e: MouseEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  // clique de teclado chega com coordenadas 0: usa o centro do botão
  return e.clientX || e.clientY ? { x: e.clientX, y: e.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

function Sol() {
  return (
    <svg className="tema-sol" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="4.2" />
      <path d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6" />
    </svg>
  );
}
function Lua() {
  return (
    <svg className="tema-lua" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.2 14.6A8.4 8.4 0 0 1 9.4 3.8a8.4 8.4 0 1 0 10.8 10.8Z" />
    </svg>
  );
}

/** Botão redondo que alterna claro/escuro; o ícone gira e troca entre sol e lua. */
export function TemaToggle({ className = "" }: { className?: string }) {
  const escuro = useTema() === "escuro";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={escuro}
      aria-label="Modo escuro"
      title={escuro ? "Mudar para o tema claro" : "Mudar para o tema escuro"}
      className={`tema-btn ${className}`}
      onClick={(e) => trocarTema(escuro ? "claro" : "escuro", centro(e))}
    >
      <Sol />
      <Lua />
    </button>
  );
}

/** Linha com chave liga/desliga (folha "Mais" do celular). */
export function TemaLinha({ onTroca }: { onTroca?: () => void }) {
  const escuro = useTema() === "escuro";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={escuro}
      className="tema-linha"
      onClick={(e) => { trocarTema(escuro ? "claro" : "escuro", centro(e)); onTroca?.(); }}
    >
      <span className="tema-linha-ico" aria-hidden="true"><Sol /><Lua /></span>
      <span>Modo escuro</span>
      <i className="tema-chave" aria-hidden="true"><b /></i>
    </button>
  );
}

/** Escolha de aparência no Perfil: dois cartões com miniatura de cada tema. */
export function TemaSeletor() {
  const atual = useTema();
  const opcoes: Array<{ id: Tema; nome: string; desc: string }> = [
    { id: "claro", nome: "Claro", desc: "Fundo branco, ideal de dia" },
    { id: "escuro", nome: "Escuro", desc: "Fundo preto, descansa a vista" },
  ];
  return (
    <div className="tema-sel" role="radiogroup" aria-label="Aparência do aplicativo">
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          role="radio"
          aria-checked={atual === o.id}
          className="tema-op"
          data-tema-op={o.id}
          onClick={(e) => trocarTema(o.id, centro(e))}
        >
          <span className="tema-mini" aria-hidden="true"><i /><i /><i /></span>
          <b>{o.nome}</b>
          <small>{o.desc}</small>
        </button>
      ))}
    </div>
  );
}
