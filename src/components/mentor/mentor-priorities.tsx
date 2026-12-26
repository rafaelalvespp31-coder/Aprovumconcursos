"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { gsap } from "@/motion/gsap";
import { ArrowRight, BellOff, ChevronDown, Sparkles, X } from "lucide-react";
import type { MentorResult } from "@/domain/mentor/engine";
import type { VisibleRecommendation } from "@/domain/mentor/history";
import type { MentorNotice } from "./types";
import { usePrioridades } from "./use-prioridades";

/**
 * As prioridades do aluno (com o motivo verificável e o progresso real), com "Dispensar".
 * Usado na página do Mentor e no Mentor flutuante (compacto).
 */
export function MentorPriorities({
  result,
  visible: initialVisible,
  notices = [],
  base = "",
  demo = false,
  compact = false,
  onNavigate,
  onExpired,
  onVisibleChange,
  onClearNotices,
}: {
  result: MentorResult;
  visible: VisibleRecommendation[];
  notices?: MentorNotice[];
  base?: string;
  demo?: boolean;
  compact?: boolean;
  onNavigate?: () => void;
  onExpired?: () => void;
  /** Chaves das prioridades que continuam visíveis (para o selo/aviso do Mentor acompanhar as dispensas). */
  onVisibleChange?: (keys: string[]) => void;
  /** O aluno limpou todas as notificações: o pai guarda quais avisos (Raio-X) sumiram. */
  onClearNotices?: (prepIds: string[]) => void;
}) {
  const { notice, limpos, confirma, dismiss, limparTudo, opened, actionable, upkeep, others } = usePrioridades({ result, visible: initialVisible, notices, demo, compact, onNavigate, onExpired, onVisibleChange, onClearNotices });
  // Cartão aberto (acordeão): o primeiro começa aberto; os demais ficam recolhidos, para ver todas as prioridades de relance.
  const [aberto, setAberto] = useState<string | null | undefined>(undefined);
  const href = (h: string) => `${base}${h}`;
  const brilho = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  // No Mentor flutuante, a laje dispensada é arremessada para fora e as de baixo sobem para o lugar dela.
  const lista = useRef<HTMLOListElement>(null), antes = useRef<Map<string, number> | null>(null);
  const arremessar = (botao: HTMLElement) => {
    const li = botao.closest("li"), cx = botao.closest<HTMLElement>(".mw"); if (!li || !cx || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    antes.current = new Map([...lista.current!.children].map((e) => [(e as HTMLElement).dataset.k!, e.getBoundingClientRect().top]));
    const r = li.getBoundingClientRect(), p = cx.getBoundingClientRect(), c = document.createElement("div"); c.className = li.className; c.innerHTML = li.innerHTML; if (li.hasAttribute("data-aberto")) c.dataset.aberto = "";
    c.querySelectorAll("[data-testid]").forEach((e) => e.removeAttribute("data-testid")); c.inert = true; c.setAttribute("aria-hidden", "true");
    Object.assign(c.style, { position: "absolute", zIndex: "3", left: `${r.left - p.left}px`, top: `${r.top - p.top}px`, width: `${r.width}px`, margin: "0" }); cx.append(c);
    gsap.timeline({ onComplete: () => c.remove() }).to(c, { y: -26, rotation: -3, duration: 0.16, ease: "power2.out" }).to(c, { x: p.width * 1.25, y: 90, rotation: 21, duration: 0.5, ease: "power2.in" });
  };
  useLayoutEffect(() => {
    const m = antes.current, l = lista.current; if (!m || !l || l.children.length >= m.size) return; antes.current = null;
    [...l.children].forEach((e, i) => { const a = m.get((e as HTMLElement).dataset.k!); if (a === undefined) return; const d = a - e.getBoundingClientRect().top; if (d) gsap.fromTo(e, { y: d }, { y: 0, duration: 0.62, delay: 0.1 + i * 0.05, ease: "back.out(1.25)", clearProps: "transform" }); });
  }, [actionable.length]);

  const avisos = !limpos && notices.length > 0 && (
    <ul className="mp-avisos" data-testid="mentor-avisos">
      {notices.map((n) => (
        <li key={n.prepId} className="mp-aviso" onPointerMove={brilho}>
          <span className="mp-aviso-ico" aria-hidden><Sparkles className="h-4 w-4" /></span>
          <div className="mp-aviso-txt">
            <p className="mp-chip">Novo · Raio-X publicado</p>
            <p className="mp-aviso-tit">Seu Raio-X de {n.title} está pronto.</p>
          </div>
          <Link href={href(n.href)} onClick={onNavigate} className="mp-acao mp-acao-sm" data-testid="mentor-aviso-raiox">
            Ver o Raio-X <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );

  if (result.insufficientData)
    return (
      <div data-testid="mentor-sem-dados">
        {avisos}
        <p className="text-[14px] font-bold text-[#08090B]">Ainda não tenho dados seus suficientes.</p>
        <p className="mt-1 text-[13px] text-[#64666D]">Comece um estudo ou resolva algumas questões: eu passo a acompanhar o seu progresso real.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link href={href("/nova-trilha")} onClick={onNavigate} className="pc-botao">
            Começar um estudo <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          <Link href={href("/questoes")} onClick={onNavigate} className="mentor-sec">
            Resolver questões
          </Link>
        </div>
      </div>
    );


  return (
    <div>
      {avisos}
      {(actionable.length > 0 || (!limpos && notices.length > 0)) && (
        <div className="mp-barra">
          <span className="mp-cont">{actionable.length + (limpos ? 0 : notices.length)} {actionable.length + (limpos ? 0 : notices.length) === 1 ? "notificação" : "notificações"}</span>
          <button type="button" onClick={() => void limparTudo()} className="mp-limpar" data-confirma={confirma ? "" : undefined} data-testid="mentor-limpar">
            <BellOff className="h-4 w-4" aria-hidden /> {confirma ? "Toque de novo para limpar tudo" : "Limpar notificações"}
          </button>
        </div>
      )}
      {!actionable.length ? (
        <div data-testid="mentor-em-dia">
          <p className="text-[14px] font-bold text-[#08090B]">{limpos ? "Tudo limpo por aqui." : "Você está em dia."}</p>
          <p className="mt-1 text-[13px] text-[#64666D]">
            {limpos ? "Quando surgir algo importante, eu aviso aqui. " : `Sem aula pela metade, revisão vencida ou caderno parado.${result.completedLessons.length ? ` Aulas concluídas: ${result.completedLessons.length}.` : ""} `}Escolha um novo assunto para avançar.
          </p>
          <Link href={href("/trilhas")} onClick={onNavigate} className="pc-botao mt-3">
            Escolher um assunto <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
          {upkeep.length > 0 && (
            <>
              <h3 className="mt-4 text-[12.5px] font-bold text-[#08090B]">Para manter o nível</h3>
              <ul className="mt-1 divide-y divide-[#ECEDF0]">
                {upkeep.map((r) => (
                  <li key={r.key} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-[#08090B]">{r.explanation}</span>
                      <span className="block text-[12px] text-[#64666D]">{r.reason}</span>
                    </span>
                    <Link href={href(r.href)} onClick={() => opened(r)} className="pc-vertodas shrink-0">
                      {r.actionLabel}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : (
        <ol ref={lista} className={`mp-lista ${compact ? "is-compacto" : ""}`} data-testid="mentor-lista">
          {actionable.map((r, i) => {
            const on = (aberto === undefined ? actionable[0]?.key : aberto) === r.key;
            return (
              <li key={r.key} data-k={r.key} className="mp-card" data-aberto={on ? "" : undefined} style={{ animationDelay: `${i * 60}ms` }} onPointerMove={brilho}>
                <button type="button" className="mp-cab" aria-expanded={on} onClick={() => setAberto(on ? null : r.key)}>
                  <span className="mp-num" aria-hidden>{i + 1}</span>
                  <span className="mp-cab-txt">
                    <span className="mp-chip">{r.title}</span>
                    <span className="mp-tit">{r.explanation}</span>
                  </span>
                  <ChevronDown className="mp-seta h-5 w-5" aria-hidden />
                </button>
                <div className="mp-det"><div className="mp-det-in">
                  <p className="mp-why"><b>Por quê:</b> {r.reason}</p>
                  {r.progress && (
                    <div className="mp-prog" role="img" aria-label={r.progress.label}>
                      <span className="mp-trilho"><span style={{ width: `${r.progress.pct}%` }} /></span>
                      <span className="mp-pct">{Math.round(r.progress.pct)}%</span>
                    </div>
                  )}
                </div></div>
                <div className="mp-acoes">
                  <Link href={href(r.href)} onClick={() => opened(r)} className="mp-acao" data-testid="mentor-acao">
                    {r.actionLabel} <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  {r.storedId && (
                    <button type="button" onClick={(e) => { arremessar(e.currentTarget); void dismiss(r); }} className="mp-disp" aria-label={`Dispensar: ${r.explanation}`}>
                      <X className="h-3.5 w-3.5" aria-hidden /> Dispensar
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {notice && (
        <p role="status" className="mt-2 text-[12px] text-[#64666D]">
          {notice}
        </p>
      )}
      {others.length > 0 && (
        <>
          <h3 className="mt-4 text-[12.5px] font-bold text-[#08090B]">Outras pendências</h3>
          <ul className="mt-1 divide-y divide-[#ECEDF0]">
            {others.map((r) => (
              <li key={r.key} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0">
                  <span className="block text-[13px] font-semibold text-[#08090B]">{r.explanation}</span>
                  <span className="block text-[12px] text-[#64666D]">{r.reason}</span>
                </span>
                <Link href={href(r.href)} onClick={onNavigate} className="pc-vertodas shrink-0">
                  {r.actionLabel}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
