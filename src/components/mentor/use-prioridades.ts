"use client";

import { useState } from "react";
import type { MentorResult } from "@/domain/mentor/engine";
import type { VisibleRecommendation } from "@/domain/mentor/history";
import type { MentorNotice } from "./types";
import { mentorStatusAction } from "@/app/(app)/mentor/actions";

export interface PrioridadesProps {
  result: MentorResult;
  visible: VisibleRecommendation[];
  notices?: MentorNotice[];
  demo?: boolean;
  compact?: boolean;
  onNavigate?: () => void;
  onExpired?: () => void;
  /** Chaves das prioridades que continuam visíveis (para o selo/aviso do Mentor acompanhar as dispensas). */
  onVisibleChange?: (keys: string[]) => void;
  /** O aluno limpou todas as notificações: o pai guarda quais avisos (Raio-X) sumiram. */
  onClearNotices?: (prepIds: string[]) => void;
}

/** Regras das prioridades (dispensar, limpar tudo, marcar como vista), usadas pela página do Mentor e pelo painel. */
export function usePrioridades({ result, visible: initialVisible, notices = [], demo = false, compact = false, onNavigate, onExpired, onVisibleChange, onClearNotices }: PrioridadesProps) {
  const [visible, setVisible] = useState(initialVisible);
  const [notice, setNotice] = useState<string | null>(null);
  // Chaves dispensadas nesta sessão: somem da lista principal e de "outras pendências".
  const [gone, setGone] = useState<string[]>([]);
  const [limpos, setLimpos] = useState(false);
  const [confirma, setConfirma] = useState(false);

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


  return { visible, notice, limpos, confirma, dismiss, limparTudo, opened, actionable, upkeep, others };
}
