"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Shuffle, X } from "lucide-react";
import type { QuizTopicSummary } from "@/server/services/quiz";
import type { TipoPergunta } from "@/domain/quiz/tipos";
import { dominio, Tema, Tipos } from "@/components/jogo/tema";

/** Escolher matéria e tema. Tocar num tema começa a rodada na hora. */
export function EscolherAlvo(props: Props) {
  // O conteúdo só existe com o painel aberto: cada abertura começa com o tipo e a matéria atuais.
  return props.open ? <Caixa {...props} /> : null;
}

interface Props {
  open: boolean;
  onClose: () => void;
  topics: QuizTopicSummary[];
  mastered: Map<string, number>;
  currentId: string;
  tipo: TipoPergunta;
  onTipo: (t: TipoPergunta) => void;
  ocupado: boolean;
  onEscolher: (topicId: string, tipo: TipoPergunta) => void;
}

function Caixa({ onClose, topics, mastered, currentId, tipo, onTipo, ocupado, onEscolher }: Props) {
  const [materia, setMateria] = useState("Todas"), [busca, setBusca] = useState(""), [todos, setTodos] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null, rolagem = document.body.style.overflow;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return onClose();
      if (e.key !== "Tab" || !caixa.current) return;
      const f = [...caixa.current.querySelectorAll<HTMLElement>("button:not([disabled]):not([tabindex='-1']),input")], p = f[0], u = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === p || document.activeElement === caixa.current)) { e.preventDefault(); u?.focus(); } else if (!e.shiftKey && document.activeElement === u) { e.preventDefault(); p?.focus(); }
    };
    document.addEventListener("keydown", onKey); document.body.style.overflow = "hidden"; caixa.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = rolagem; antes?.focus?.(); };
  }, [onClose]);

  const materias = useMemo(() => [...new Set(topics.map((t) => t.discipline))].sort((a, b) => a.localeCompare(b, "pt-BR")), [topics]);
  const lista = useMemo(() => {
    const limpa = (x: string) => x.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), q = limpa(busca.trim());
    return topics.filter((t) => materia === "Todas" || t.discipline === materia).filter((t) => !q || limpa(`${t.title} ${t.discipline} ${t.lawCode ?? ""}`).includes(q))
      .sort((a, b) => Number(b.id === currentId) - Number(a.id === currentId) || a.title.localeCompare(b.title, "pt-BR", { numeric: true }));
  }, [topics, materia, busca, currentId]);
  const visiveis = todos || busca ? lista : lista.slice(0, 30);
  // "Misturar": o tema com menos progresso (a rodada segue pelos outros quando ele esgota).
  const menos = useMemo(() => [...topics.filter((t) => materia === "Todas" || t.discipline === materia)].sort((a, b) => dominio(a, mastered) / Math.max(1, a.total) - dominio(b, mastered) / Math.max(1, b.total))[0], [topics, materia, mastered]);

  return (
    <div className="jg-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }} data-testid="escolher-alvo">
      <div ref={caixa} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="jg-escolha" className="jg-caixa">
        <div className="jg-caixa-topo"><h2 id="jg-escolha">Toque no tema e jogue</h2><button type="button" className="jg-fecha" onClick={onClose} aria-label="Fechar"><X aria-hidden /></button></div>
        <div className="jg-caixa-corpo">
          <Tipos valor={tipo} onChange={onTipo} />
          <label className="jg-busca"><Search aria-hidden /><input type="search" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar tema ou lei" aria-label="Buscar tema ou matéria" /></label>
          {materias.length > 1 && <div className="jg-materias" role="radiogroup" aria-label="Matéria">{["Todas", ...materias].map((m) => <button key={m} type="button" role="radio" aria-checked={materia === m} onClick={() => { setMateria(m); setTodos(false); }}>{m}</button>)}</div>}
          <ul className="jg-temas">
            {menos && !busca && (
              <li><button type="button" className="jg-linha jg-misturar" disabled={ocupado} onClick={() => onEscolher(menos.id, tipo)}>
                <span className="jg-bloco" aria-hidden="true"><Shuffle /></span><span className="jg-tema-t"><b>{materia === "Todas" ? "Misturar tudo" : `Misturar ${materia}`}</b><small>Começa pelo que você menos treinou</small></span>
              </button></li>
            )}
            {visiveis.map((t) => <li key={t.id}><button type="button" className="jg-linha" data-atual={t.id === currentId ? "" : undefined} disabled={ocupado} onClick={() => onEscolher(t.id, tipo)}><Tema t={t} m={dominio(t, mastered)} /></button></li>)}
          </ul>
          {!visiveis.length && <p className="jg-nada">Nenhum tema com esse nome.</p>}
          {visiveis.length < lista.length && <button type="button" className="jg-tecla jg-osso jg-todos" onClick={() => setTodos(true)}>Ver os {lista.length} temas</button>}
        </div>
      </div>
    </div>
  );
}
