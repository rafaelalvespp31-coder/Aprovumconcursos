"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, BellOff, ChevronDown, Sparkles, X } from "lucide-react";
import type { MentorResult } from "@/domain/mentor/engine";
import type { VisibleRecommendation } from "@/domain/mentor/history";
import type { MentorNotice } from "./types";
import { mentorStatusAction } from "@/app/(app)/mentor/actions";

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
  const [visible, setVisible] = useState(initialVisible);
  const [notice, setNotice] = useState<string | null>(null);
  // Chaves dispensadas nesta sessão: somem da lista principal e de "outras pendências".
  const [gone, setGone] = useState<string[]>([]);
  // Cartão aberto (acordeão): o primeiro começa aberto; os demais ficam recolhidos, para ver todas as prioridades de relance.
  const [aberto, setAberto] = useState<string | null | undefined>(undefined);
  const [limpos, setLimpos] = useState(false);
  const [confirma, setConfirma] = useState(false);
  const href = (h: string) => `${base}${h}`;
  const brilho = (e: React.PointerEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const dismiss = async (r: VisibleRecommendation) => {
    if (!r.storedId) return setNotice("Ainda estou registrando esta prioridade. Tente dispensar de novo em instantes.");
    const before = visible;
    setVisible((v) => v.filter((x) => x.key !== r.key));
    setGone((g) => [...g, r.key]);
    onVisibleChange?.(before.filter((x) => x.key !== r.key).map((x) => x.key));
    if (demo) return setNotice("Recomendação dispensada (demonstração).");
    const res = await mentorStatusAction(r.storedId, "dispensada").catch(() => ({ ok: false as const, error: "Não foi possível salvar agora." }));
    if (!res.ok) {
      setVisible(before);
      setGone((g) => g.filter((x) => x !== r.key));
      onVisibleChange?.(before.map((x) => x.key));
      setNotice(res.error);
      if ("expired" in res && res.expired) onExpired?.();
    } else setNotice("Prioridade dispensada. Ela não volta mais.");
  };
  // Limpar tudo: dispensa todas as prioridades (gravado) e esconde os avisos do Raio-X. Pede um segundo toque para confirmar.
  const limparTudo = async () => {
    if (!confirma) {
      setConfirma(true);
      setTimeout(() => setConfirma(false), 4000);
      return;
    }
    setConfirma(false);
    const alvo = visible;
    setVisible([]);
    setLimpos(true);
    setGone((g) => [...g, ...alvo.map((r) => r.key)]);
    onVisibleChange?.([]);
    onClearNotices?.(notices.map((n) => n.prepId));
    if (demo) return setNotice("Notificações limpas (demonstração).");
    const res = await Promise.all(alvo.filter((r) => r.storedId).map((r) => mentorStatusAction(r.storedId as string, "dispensada").catch(() => ({ ok: false as const }))));
    setNotice(res.some((x) => !x.ok) ? "Limpei aqui, mas algumas não foram salvas e podem voltar." : "Notificações limpas.");
  };
  const opened = (r: VisibleRecommendation) => {
    if (!demo && r.storedId && r.status === "nova") void mentorStatusAction(r.storedId, "visualizada").catch(() => undefined);
    onNavigate?.();
  };

  // Manutenção não é pendência: com só ela, o aluno está em dia (e ela vira sugestão).
  const actionable = visible.filter((r) => r.kind !== "manutencao");
  const upkeep = visible.filter((r) => r.kind === "manutencao");
  const others = result.all.filter((r) => r.kind !== "manutencao" && !visible.some((v) => v.key === r.key) && !gone.includes(r.key)).slice(0, compact ? 4 : 8);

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
        <ol className={`mp-lista ${compact ? "is-compacto" : ""}`} data-testid="mentor-lista">
          {actionable.map((r, i) => {
            const on = (aberto === undefined ? actionable[0]?.key : aberto) === r.key;
            return (
              <li key={r.key} className="mp-card" data-aberto={on ? "" : undefined} style={{ animationDelay: `${i * 60}ms` }} onPointerMove={brilho}>
                <button type="button" className="mp-cab" aria-expanded={on} onClick={() => setAberto(on ? null : r.key)}>
                  <span className="mp-num" aria-hidden>{i + 1}</span>
                  <span className="mp-cab-txt">
                    <span className="mp-chip">{r.title}</span>
                    <span className="mp-tit">{r.explanation}</span>
                  </span>
                  <ChevronDown className="mp-seta h-5 w-5" aria-hidden />
                </button>
                <div className="mp-det"><div className="mp-det-in">
                  <p className="mp-why"><b>Por quê</b>{r.reason}</p>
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
                    <button type="button" onClick={() => void dismiss(r)} className="mp-disp" aria-label={`Dispensar: ${r.explanation}`}>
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
