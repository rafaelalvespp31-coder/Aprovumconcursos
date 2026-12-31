import type { ReactNode } from "react";
import { BookmarkCheck, BookmarkPlus, CircleHelp, Lightbulb, NotebookPen, type LucideIcon } from "lucide-react";

export interface Acao { id: "esclarecer" | "revisar" | "nota" | "duvida"; nome: string; ligada: boolean; aberta?: boolean | undefined; n?: number; onClick: () => void }
const I: Record<Acao["id"], [LucideIcon, LucideIcon]> = { esclarecer: [Lightbulb, Lightbulb], revisar: [BookmarkPlus, BookmarkCheck], nota: [NotebookPen, NotebookPen], duvida: [CircleHelp, CircleHelp] };
/** Barra contextual de cada parte da aula: esclarecer, revisar depois, anotar e registrar dúvida. */
export function BarraDaSecao({ titulo, acoes, estado }: { titulo: string; acoes: Acao[]; estado: ReactNode }) {
  return <div className="es-fer"><div className="es-fer-b" role="toolbar" aria-label={`Ações da seção ${titulo}`}>{acoes.map((a) => { const X = I[a.id][a.ligada ? 1 : 0]; return <button key={a.id} type="button" aria-pressed={a.ligada} aria-expanded={a.aberta} data-id={a.id} onClick={a.onClick}><X size={21} strokeWidth={1.8} aria-hidden /><span>{a.nome}</span>{a.n ? <em aria-hidden>{a.n}</em> : null}</button>; })}</div>{estado}</div>;
}
