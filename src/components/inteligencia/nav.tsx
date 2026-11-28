import Link from "next/link";
import { CalendarDays, Clock, LayoutDashboard, LineChart, NotebookPen, Sun } from "lucide-react";

const ABAS = [
  { id: "geral", href: "/meu-plano-de-estudo", label: "Geral", Icon: LayoutDashboard },
  { id: "dia", href: "/meu-plano-de-estudo/meu-dia", label: "Meu dia", Icon: Sun },
  { id: "semana", href: "/meu-plano-de-estudo/cronograma", label: "Semana", Icon: CalendarDays },
  { id: "disp", href: "/meu-plano-de-estudo/disponibilidade", label: "Horas", Icon: Clock },
  { id: "erros", href: "/meu-plano-de-estudo/erros", label: "Erros", Icon: NotebookPen },
  { id: "evolucao", href: "/meu-plano-de-estudo/desempenho", label: "Evolução", Icon: LineChart },
] as const;

/** Abas do módulo Inteligência de Estudos (rotas reais; a ativa é marcada por aria-current). */
export function NavInteligencia({ ativa }: { ativa: (typeof ABAS)[number]["id"] }) {
  return (
    <nav aria-label="Meu plano de estudos" className="mb-5 grid grid-cols-6 gap-1 rounded-2xl border border-[#E4E4E7] bg-white p-1.5">
      {ABAS.map(({ id, href, label, Icon }) => (
        <Link key={id} href={href} aria-current={ativa === id ? "page" : undefined}
          className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[10.5px] font-bold transition active:scale-95 ${ativa === id ? "bg-[#E10600] text-white shadow-sm" : "text-[#52525B] hover:bg-[#F4F4F5]"}`}>
          <Icon className="h-[18px] w-[18px]" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const ROTULO_TIPO: Record<string, string> = { teoria: "Teoria", questoes: "Questões", revisao: "Revisão", simulado: "Simulado", erros: "Caderno de erros" };
