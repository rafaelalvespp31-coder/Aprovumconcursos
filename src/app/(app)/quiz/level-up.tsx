"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { gsap } from "@/motion/gsap";
import type { QuizLevel, RankingRow } from "@/server/services/quiz";
import { rankingAction, saveMottoAction } from "./actions";
import { RankingPainel } from "./ranking-painel";

/**
 * Popup de passagem de nível, ou o ranking, quando aberto pelo botão.
 * Usa <dialog> nativo: foco preso no popup, Esc fecha.
 */
export function LevelUpDialog({
  open,
  levelUp,
  onClose,
  onNext,
  onRanking,
  previewRows,
}: {
  open: boolean;
  levelUp: { from: QuizLevel; to: QuizLevel } | null;
  onClose: () => void;
  onNext?: () => void;
  /** Da passagem de nível para o ranking. */
  onRanking?: () => void;
  /** Só na galeria: ranking de exemplo, sem consultar o servidor. */
  previewRows?: RankingRow[];
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [fetched, setFetched] = useState<RankingRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const rows = previewRows ?? fetched;
  const [motto, setMotto] = useState<string | null>(null);
  const [mottoMsg, setMottoMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const myMotto = rows?.find((r) => r.isMe)?.motto ?? "";
  const draft = motto ?? myMotto;
  const saveMotto = async () => {
    setSaving(true);
    setMottoMsg(null);
    const r = previewRows ? { ok: true as const, motto: draft.trim() || null } : await saveMottoAction(draft);
    setSaving(false);
    if (!r.ok) return setMottoMsg(r.error);
    setFetched((cur) => cur && cur.map((x) => (x.isMe ? { ...x, motto: r.motto } : x)));
    setMotto(null);
    setMottoMsg(r.motto ? "Frase salva! Ela já aparece ao lado do seu nome." : "Frase removida.");
  };

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal();
      if (previewRows) return;
      let alive = true;
      rankingAction().then((r) => {
        if (!alive) return;
        if (r.ok) setFetched(r.rows);
        else setError(r.error);
      });
      return () => {
        alive = false;
      };
    }
    if (!open && d.open) d.close();
  }, [open, previewRows]);

  const close = () => {
    setFetched(null);
    setError(null);
    onClose();
  };

  const me = rows?.find((r) => r.isMe);
  const to = levelUp?.to;

  useEffect(() => {
    const d = ref.current; if (!open || !d || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const ctx = gsap.context(() => {
      if (!to) return;
      gsap.timeline().fromTo(".jg-sobe-n", { y: -420, rotation: -20 }, { y: 0, rotation: 0, duration: 0.85, ease: "bounce.out" }).fromTo(".jg-sobe>:not(.jg-sobe-n)", { y: 46, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.08, ease: "power4.out", clearProps: "transform,opacity" }, 0.42);
    }, d);
    return () => ctx.revert();
  }, [open, to]);
  const segue = () => { setFetched(null); setError(null); (onNext ?? onClose)(); };

  return (
    <dialog ref={ref} onClose={close} onCancel={close} onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }} className="jg-dialogo" aria-label={to ? `Você subiu para o nível ${to.level}` : "Ranking do Modo Jogo"} data-testid="level-up">
      {open && (
        <div className="jg-caixa">
          <div className="jg-caixa-topo"><h2>{to ? `Nível ${to.level}` : "Ranking"}</h2><button type="button" className="jg-fecha" onClick={close} aria-label="Fechar"><X aria-hidden /></button></div>
          <div className="jg-caixa-corpo">
            {to ? (
              <div className="jg-sobe">
                <span className="jg-sobe-n" aria-hidden="true">{to.level}</span>
                <h3>{to.patente === levelUp!.from.patente ? to.patente : `Agora você é ${to.patente}`}</h3>
                <p>Dificuldade agora: {to.tier.label}. {to.tier.description}. Cada acerto vale +{to.tier.xp} XP.</p>
              </div>
            ) : (
              <>
                <RankingPainel geral={rows} erro={error} preview={!!previewRows} />
                {me && (
                  <form className="jg-frase" data-testid="ranking-frase-form" onSubmit={(e) => (e.preventDefault(), void saveMotto())}>
                    <label htmlFor="ranking-frase">Sua frase no ranking</label>
                    <div><input id="ranking-frase" value={draft} maxLength={60} onChange={(e) => setMotto(e.target.value)} placeholder="Disciplina vence talento." /><button type="submit" className="jg-tecla" disabled={saving || draft === myMotto} data-testid="ranking-frase-salvar">{saving ? "Salvando" : "Salvar"}</button></div>
                    {mottoMsg && <p role="status">{mottoMsg}</p>}
                  </form>
                )}
              </>
            )}
          </div>
          <div className="jg-caixa-pe">
            <button type="button" className="jg-tecla jg-verm" onClick={segue}>{to ? "Próxima rodada" : "Voltar ao jogo"}</button>
            {to && onRanking && <button type="button" className="jg-tecla jg-osso" onClick={onRanking}>Ranking</button>}
          </div>
        </div>
      )}
    </dialog>
  );
}
