import { AlarmClock, Ban, BookOpen, Brain, CalendarClock, FileText, Landmark, Lightbulb, ListChecks, Scale, ScanSearch, Siren, TextQuote, TriangleAlert, type LucideIcon } from "lucide-react";
import type { Familia } from "@/domain/lesson/section-kind";

/** Um ícone por categoria. A cor vem do CSS ([data-fam]); o nome da categoria está sempre escrito ao lado. */
const DA_FAMILIA: Record<Familia, LucideIcon> = { lei: Scale, doutrina: BookOpen, juris: Landmark, prova: TriangleAlert, memoria: Brain, texto: FileText };
export function IconeFamilia({ familia, size = 20 }: { familia: Familia; size?: number }) { const I = DA_FAMILIA[familia]; return <I size={size} strokeWidth={1.9} aria-hidden />; }

/** Sinais que abrem uma linha no texto da aula (📜 texto da lei, 🧠 resumo…): viram ícones do mesmo traço e ganham a cor da categoria. */
export const SINAIS: Record<string, { I: LucideIcon; fam: Familia; nome: string }> = {
  "📜": { I: TextQuote, fam: "lei", nome: "Texto da lei" }, "📘": { I: BookOpen, fam: "texto", nome: "Em linguagem simples" }, "🔎": { I: ScanSearch, fam: "texto", nome: "Expressões" }, "✅": { I: ListChecks, fam: "memoria", nome: "Requisitos" },
  "💡": { I: Lightbulb, fam: "memoria", nome: "Exemplo" }, "❌": { I: Ban, fam: "prova", nome: "Não se aplica" }, "⚠️": { I: TriangleAlert, fam: "prova", nome: "Atenção" }, "⚖️": { I: Landmark, fam: "juris", nome: "Jurisprudência" },
  "🚨": { I: Siren, fam: "prova", nome: "Pegadinha" }, "🧠": { I: Brain, fam: "memoria", nome: "Para fixar" }, "🎯": { I: AlarmClock, fam: "prova", nome: "Cai na prova" }, "📅": { I: CalendarClock, fam: "lei", nome: "Atualização" },
};
export const sinalDe = (t: string) => { const m = /^\s*(📜|📘|🔎|✅|💡|❌|⚠️|⚖️|🚨|🧠|🎯|📅)\s*/u.exec(t); return m ? { emoji: m[1]!, tamanho: m[0].length } : null; };
