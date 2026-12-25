import type { ReactNode } from "react";
import "@fontsource-variable/archivo/wdth.css";
import "./redacao.css";

export const MODALIDADE_LABEL: Record<string, string> = { enem: "ENEM", concurso: "Concurso público", vestibular: "Vestibular", discursiva: "Redação discursiva", dissertacao: "Dissertação", argumentativo: "Texto argumentativo", expositivo: "Texto expositivo", narrativo: "Texto narrativo", descritivo: "Texto descritivo", oficial: "Redação oficial", relatorio: "Relatório", administrativo: "Texto administrativo" };

export function Secao({ titulo, children, id, aside }: { titulo: string; children: ReactNode; id?: string; aside?: ReactNode }) {
  return (
    <section id={id} className="pc rd-secao">
      <div className="rd-secao-t">
        <h2>{titulo}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export function Lista({ itens, vazio }: { itens: string[]; vazio?: string }) {
  if (!itens.length) return vazio ? <p className="text-[15px] text-[var(--rd-tx2)]">{vazio}</p> : null;
  return (
    <ul className="flex flex-col gap-1.5">
      {itens.map((t, i) => (
        <li key={i} className="flex gap-2 text-[16px] leading-snug text-[var(--rd-tx)]">
          <span aria-hidden className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-[#E50914]" />
          <span className="min-w-0 [overflow-wrap:anywhere]">{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Aviso({ children, tom = "info" }: { children: ReactNode; tom?: "info" | "alerta" | "erro" }) {
  return <p role={tom === "erro" ? "alert" : "status"} className="rd-aviso" data-tom={tom}>{children}</p>;
}

export const dataBR = (iso: string) => new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(iso));

/** Gráfico de linha em SVG (sem biblioteca): valores em %. */
export function Linha({ pontos, rotulo, altura = 140 }: { pontos: { x: string; y: number }[]; rotulo: string; altura?: number }) {
  if (!pontos.length) return null;
  const W = 320;
  const H = altura;
  const pad = 22;
  const step = pontos.length > 1 ? (W - pad * 2) / (pontos.length - 1) : 0;
  const xy = pontos.map((p, i) => [pad + (pontos.length > 1 ? i * step : (W - pad * 2) / 2), pad + (1 - Math.max(0, Math.min(100, p.y)) / 100) * (H - pad * 2)] as const);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${rotulo}: ${pontos.map((p) => `${p.x} ${Math.round(p.y)}%`).join(", ")}`} className="h-auto w-full">
      {[0, 50, 100].map((g) => {
        const y = pad + (1 - g / 100) * (H - pad * 2);
        return (
          <g key={g}>
            <line x1={pad} x2={W - pad} y1={y} y2={y} stroke="var(--rd-fio)" />
            <text x={pad - 4} y={y + 3} textAnchor="end" fontSize="10" fill="var(--rd-tx3)">{g}</text>
          </g>
        );
      })}
      <path d={d} fill="none" stroke="var(--rd-vm)" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
      {xy.map(([x, y], i) => (
        <g key={i}>
          <circle cx={x} cy={y} r="3.4" fill="var(--rd-vm)" />
          <text x={x} y={Math.max(11, y - 8)} textAnchor="middle" fontSize="11" fontWeight="700" fill="var(--rd-tx)">{Math.round(pontos[i]!.y)}</text>
          <text x={x} y={H - 6} textAnchor="middle" fontSize="10" fill="var(--rd-tx2)">{pontos[i]!.x}</text>
        </g>
      ))}
    </svg>
  );
}
