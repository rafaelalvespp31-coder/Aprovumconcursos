"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Clock, LineChart, NotebookPen, Sun } from "lucide-react";

const ABAS = [
  { id: "dia", href: "/meu-plano-de-estudo/meu-dia", label: "Meu dia", Icon: Sun },
  { id: "semana", href: "/meu-plano-de-estudo/cronograma", label: "Semana", Icon: CalendarDays },
  { id: "disp", href: "/meu-plano-de-estudo/disponibilidade", label: "Horas", Icon: Clock },
  { id: "erros", href: "/meu-plano-de-estudo/erros", label: "Erros", Icon: NotebookPen },
  { id: "evolucao", href: "/meu-plano-de-estudo/desempenho", label: "Evolução", Icon: LineChart },
] as const;

/** Abas do plano (rotas reais): o marcador desliza até a aba ativa, que vem da própria rota. */
export function NavInteligencia() {
  const path = usePathname() ?? "";
  const i = Math.max(0, ABAS.findIndex((a) => path.startsWith(a.href)));
  return (
    <nav aria-label="Meu plano de estudos" className="ip-tabs" style={{ "--i": i } as React.CSSProperties}>
      <span className="ip-thumb" aria-hidden />
      {ABAS.map(({ id, href, label, Icon }, k) => (
        <Link key={id} href={href} aria-current={k === i ? "page" : undefined} className="ip-tab" prefetch>
          <Icon aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}

export const fmtMin = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
export const ROTULO_TIPO: Record<string, string> = { teoria: "Teoria", questoes: "Questões", revisao: "Revisão", simulado: "Simulado", erros: "Caderno de erros" };

/** Faz o brilho do vidro seguir o dedo/cursor. */
export const brilho = (e: React.PointerEvent<HTMLElement>) => {
  const r = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
  e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
};
