"use client";

import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useTransition, type ReactNode } from "react";
import { ArrowRight, Check, Lightbulb, RotateCw, Timer, Volume2, X } from "lucide-react";
import Link from "next/link";
import "@fontsource-variable/mona-sans/wdth.css";
import "@fontsource-variable/newsreader/index.css";
import "@/components/jogo/jogo.css";
import { gsap } from "@/motion/gsap";
import { Markdown } from "@/components/markdown";
import type { QuizCheck, QuizHome, QuizLevel, QuizRound, RankingRow } from "@/server/services/quiz";
import { checkAnswerAction, startRoundAction } from "./actions";
import { faltaPara } from "@/domain/quiz/lives";
import { Countdown, QUESTION_SECONDS } from "./countdown";
import { LevelUpDialog } from "./level-up";
import { EscolherAlvo } from "./escolher-alvo";
import type { TipoPergunta } from "@/domain/quiz/tipos";
import { Hero, type HeroJogo } from "@/components/jogo/hero";
import { Missoes } from "@/components/jogo/missoes";
import { Entradas } from "@/components/jogo/entradas";
import { Placar } from "@/components/jogo/placar";
import { Conta } from "@/components/jogo/conta";
import { Viva } from "@/components/concursos-palco/viva";

const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const LAW_NAMES: Record<string, string> = {
  CP: "o Código Penal",
  CPP: "o Código de Processo Penal",
  CF: "a Constituição Federal",
  CTB: "o Código de Trânsito Brasileiro",
  LEP: "a Lei de Execução Penal",
  CPM: "o Código Penal Militar",
};
const lawName = (code: string | null) =>
  (code && LAW_NAMES[code.toUpperCase()]) || "o texto da lei";

/** Lê a frase em voz alta (lacunas vazias são lidas como "lacuna"). */
function speak(
  parts: QuizRound["items"][number]["parts"],
  slots: (string | null)[],
) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const text = parts
    .map((p) => ("text" in p ? p.text : (slots[p.blank] ?? "lacuna")))
    .join("");
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "pt-BR";
  window.speechSynthesis.speak(u);
}

type Tab = "explicacao" | "banca" | "dica";

export function QuizView({
  home,
  initialRound,
  lives,
  dailyGoal,
  previewLevelUp,
  previewRanking,
  previewRespostas,
  extra,
  aviso,
  initialTipo = "todas",
}: {
  home: QuizHome;
  initialRound: QuizRound;
  lives: number;
  dailyGoal: number;
  /** Só na galeria: abre o popup de nível ao carregar. */
  previewLevelUp?: { from: QuizLevel; to: QuizLevel };
  previewRanking?: RankingRow[];
  /** Só na galeria: respostas de exemplo, para ver acerto, erro e fim de rodada sem servidor. */
  previewRespostas?: Record<string, string[]>;
  /** Bloco logo abaixo da abertura (ex.: entrada do Desafio rápido). */
  extra?: React.ReactNode;
  /** Aviso no alto da página (ex.: cota do plano gratuito). */
  aviso?: React.ReactNode;
  /** Tipo de pergunta que o aluno escolheu (vem do link). */
  initialTipo?: TipoPergunta;
}) {
  const [round, setRound] = useState(initialRound);
  const [level, setLevel] = useState<QuizLevel>(initialRound.level);
  const [levelUp, setLevelUp] = useState<{
    from: QuizLevel;
    to: QuizLevel;
  } | null>(previewLevelUp ?? null);
  const [dialog, setDialog] = useState<"level" | "ranking" | null>(
    previewLevelUp ? "level" : null,
  );
  const [idx, setIdx] = useState(0);
  const [slots, setSlots] = useState<(string | null)[]>(() =>
    Array(initialRound.items[0]?.blanks ?? 0).fill(null),
  );
  const [check, setCheck] = useState<QuizCheck | null>(null);
  const [hearts, setHearts] = useState(initialRound.lives.left);
  const [lockedUntil, setLockedUntil] = useState<string | null>(initialRound.lives.lockedUntil);
  const [hits, setHits] = useState(0);
  const [roundXp, setRoundXp] = useState(0);
  const [xp, setXp] = useState(home.xp);
  const [todayHits, setTodayHits] = useState(home.todayHits);
  const [mastered, setMastered] = useState(
    () => new Map(home.topics.map((t) => [t.id, t.mastered])),
  );
  const [tab, setTab] = useState<Tab>("explicacao");
  const [tipo, setTipo] = useState<TipoPergunta>(initialTipo);
  /** O que está marcado na chave; só vira a rodada quando o aluno joga. */
  const [tipoSel, setTipoSel] = useState<TipoPergunta>(initialTipo);
  const [escolhendo, setEscolhendo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Tema de onde a rodada saiu por não ter mais perguntas inéditas (as perguntas não se repetem).
  const [moved, setMoved] = useState<string | null>(initialRound.movedFrom);
  const [pending, start] = useTransition();
  const [roundNo, setRoundNo] = useState(0);
  const [timedOut, setTimedOut] = useState(false);
  const [inView, setInView] = useState(false);
  // A missão abre em popup de tela cheia: só o card de completar as frases, sem mais nada por perto.
  const [jogoAberto, setJogoAberto] = useState(false);
  const [hint, setHint] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const cardRef = useRef<HTMLDivElement>(null);
  const hero = useRef<HeroJogo>(null), popup = useRef<HTMLDivElement>(null);
  /** De onde a página da questão nasce: a letra branca do hero (null) ou a carta tocada no baralho. */
  const origem = useRef<DOMRect | null>(null);
  // dia da semana em Brasília (o servidor roda em UTC)
  const [hojeSemana] = useState(() => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: "America/Sao_Paulo" }).format(new Date())));
  // Quando a questão apareceu (tempo de resposta registrado no servidor).
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
  }, [idx, round]);
  const questionRef = useRef<HTMLElement>(null);

  const fechaRef = useRef(() => {});
  useEffect(() => {
    if (!error || jogoAberto) return;
    const t = setTimeout(() => setError(null), 6000);
    return () => clearTimeout(t);
  }, [error, jogoAberto]);
  const item = round.items[idx];
  const total = round.items.length;
  const finished = idx >= total || hearts <= 0;
  const topic = round.topic;
  const topicMastered = mastered.get(topic.id) ?? topic.mastered;
  const filled = slots.filter(Boolean).length;
  const used = useMemo(
    () => new Set(slots.filter(Boolean) as string[]),
    [slots],
  );
  // Progresso geral do Modo Jogo: dispositivos dominados somando todos os temas (atualiza ao acertar).
  const overall = useMemo(
    () =>
      home.topics.reduce(
        (acc, t) => ({
          mastered:
            acc.mastered + Math.min(t.total, mastered.get(t.id) ?? t.mastered),
          total: acc.total + t.total,
        }),
        { mastered: 0, total: 0 },
      ),
    [home.topics, mastered],
  );

  // O cronômetro só corre com a questão na tela e a aba ativa (não pune quem ainda está lendo o banner).
  const hasQuestion = !finished && !!item;
  useEffect(() => {
    const el = questionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      ([e]) => setInView(!!e && e.intersectionRatio >= 0.35),
      { threshold: [0, 0.35, 0.6] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasQuestion]);
  useEffect(() => {
    const on = () => setPageVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  useEffect(() => {
    if (!jogoAberto) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && dialog === null && !escolhendo) fechaRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener("keydown", onKey); };
  }, [jogoAberto, dialog, escolhendo]);
  const timerRunning =
    hasQuestion &&
    jogoAberto &&
    inView &&
    pageVisible &&
    !check &&
    !pending &&
    !timedOut &&
    dialog === null;

  // Frase grande: a fonte e os espaços encolhem até a questão inteira (frase, palavras e Confirmar) caber
  // na tela, sem rolar. Só se nem assim couber, a frase rola dentro do próprio quadro.
  const filledCount = slots.filter(Boolean).length;
  const fitKey = useRef("");
  useLayoutEffect(() => {
    const card = questionRef.current;
    const fr = card?.querySelector<HTMLElement>(".jogo-frase");
    if (!card || !fr || check) return;
    const fit = () => {
      const w = window.innerWidth;
      const wide = w >= 640;
      const max = wide ? 30 : 25;
      const min = wide ? 14 : 13;
      // Espaço da questão: a tela menos o que vem antes dela na página e uma folga embaixo.
      const before = popup.current ? card.getBoundingClientRect().top - popup.current.getBoundingClientRect().top + popup.current.scrollTop : 0;
      const avail = jogoAberto ? window.innerHeight - before - (w >= 640 ? 40 : 18) : window.innerHeight;
      const set = (f: number) => {
        fr.style.setProperty("--jf", `${f}px`);
        fr.style.setProperty("--jl", String(+(1.5 + ((f - min) / (max - min)) * 0.16).toFixed(2)));
      };
      // Nova questão ou tela redimensionada: recomeça do tamanho cheio. Ao preencher lacunas: só encolhe mais, se precisar.
      const key = `${roundNo}-${idx}-${w}x${window.innerHeight}`;
      const fresh = key !== fitKey.current;
      fitKey.current = key;
      if (fresh) delete card.dataset.compact;
      fr.style.maxHeight = "none";
      delete fr.dataset.rola;
      let f = fresh ? max : parseFloat(fr.style.getPropertyValue("--jf")) || max;
      set(f);
      if (!jogoAberto) return;
      while (card.offsetHeight > avail && f > min) {
        f -= 0.5;
        set(f);
      }
      if (card.offsetHeight > avail) {
        card.dataset.compact = "1";
        // o modo compacto libera espaço: a letra volta a crescer até onde couber
        while (f < max && card.offsetHeight <= avail) { f += 0.5; set(f); }
        while (card.offsetHeight > avail && f > min) { f -= 0.5; set(f); }
      }
      if (card.offsetHeight > avail) {
        fr.dataset.rola = "1";
        fr.style.maxHeight = `${Math.max(96, fr.offsetHeight - (card.offsetHeight - avail))}px`;
      }
    };
    fit();
    let vivo = true;
    void document.fonts.ready.then(() => { if (vivo) { fitKey.current = ""; fit(); } });
    window.addEventListener("resize", fit);
    return () => { vivo = false; window.removeEventListener("resize", fit); };
  }, [item, idx, roundNo, check, hint, filledCount, hasQuestion, jogoAberto]);

  /** Retângulos antes da troca: a tecla voa do banco ao vão, e do vão de volta ao banco. */
  const voos = useRef(new Map<string, DOMRect>());
  const marcaVoo = (w: string) => { const el = [...(questionRef.current?.querySelectorAll<HTMLElement>("[data-tecla]") ?? [])].filter((e) => e.dataset.tecla === w).find((e) => e.getClientRects().length && !e.dataset.vaga); if (el) voos.current.set(w, el.getBoundingClientRect()); };
  useLayoutEffect(() => {
    const m = voos.current; if (!m.size) return; const raiz = questionRef.current;
    if (raiz && !calmo()) m.forEach((de, w) => {
      const el = [...raiz.querySelectorAll<HTMLElement>("[data-tecla]")].find((e) => e.dataset.tecla === w && !e.dataset.vaga); if (!el) return; const q = el.getBoundingClientRect(), dx = de.left + de.width / 2 - q.left - q.width / 2, dy = de.top + de.height / 2 - q.top - q.height / 2; if (Math.hypot(dx, dy) < 4) return;
      gsap.timeline().fromTo(el, { x: dx, y: dy, rotation: dx * 0.04, zIndex: 9, position: "relative" }, { x: 0, y: 0, rotation: 0, duration: 0.42, ease: "power3.inOut" }).fromTo(el, { scale: 1.14 }, { scale: 1, duration: 0.42, ease: "power2.in" }, 0).fromTo(el, { y: 0 }, { keyframes: { y: [0, 4, 0] }, duration: 0.2, clearProps: "transform,zIndex,position" });
    });
    m.clear();
  }, [slots]);
  const place = (w: string) => {
    if (check || timedOut || used.has(w)) return;
    const i = slots.findIndex((s) => !s);
    if (i < 0) return;
    marcaVoo(w);
    setSlots(slots.map((s, j) => (j === i ? w : s)));
  };
  // Arrastar para uma lacuna: a palavra sai de onde estava e substitui a que estiver ali.
  const placeAt = (i: number, w: string) => {
    if (check || timedOut || !item?.bank.includes(w)) return;
    setSlots(slots.map((s, j) => (j === i ? w : s === w ? null : s)));
  };
  const clear = (i: number) => {
    if (check || timedOut) return;
    if (slots[i]) marcaVoo(slots[i]!);
    setSlots(slots.map((s, j) => (j === i ? null : s)));
  };

  const submit = (given: string[]) => {
    if (!item || check) return;
    setError(null);
    start(async () => {
      const certas = previewRespostas?.[item.nodeKey];
      const r = certas ? { ok: true as const, check: exemplo(certas, given, hearts, level) } : await checkAnswerAction(
        topic.id,
        item.nodeKey,
        given,
        round.level.tier.tier,
        Date.now() - (shownAt.current || Date.now()),
      );
      if (!r.ok) return setError(r.error);
      setCheck(r.check);
      setLevel(r.check.level);
      if (r.check.levelUp) {
        const lu = r.check.levelUp;
        setTimeout(() => {
          setLevelUp(lu);
          setDialog("level");
        }, 900);
      }
      setTab("explicacao");
      setXp(r.check.totals.xp);
      setTodayHits(r.check.totals.todayHits);
      setMastered((m) => new Map(m).set(topic.id, r.check.totals.mastered));
      setRoundXp((x) => x + r.check.xp);
      if (r.check.correct) setHits((h) => h + 1);
      setHearts(r.check.lives.left);
      setLockedUntil(r.check.lives.lockedUntil);
    });
  };
  const verify = () => {
    if (item && filled >= item.blanks) submit(slots as string[]);
  };
  // Tempo esgotado: confere o que estiver preenchido (espaço vazio conta como erro).
  const expire = () => {
    if (!item || check) return;
    setTimedOut(true);
    submit(slots.map((s) => s ?? ""));
  };

  const next = () => {
    const n = idx + 1;
    setIdx(n);
    setCheck(null);
    setTimedOut(false);
    setHint(false);
    setSlots(Array(round.items[n]?.blanks ?? 0).fill(null));
    popup.current?.scrollTo({ top: 0 });
  };

  /** Pelo hero, a câmera mergulha na letra branca; pelo baralho, a carta cresce até virar a página. */
  const abre = async () => {
    if (jogoAberto) return;
    if (!origem.current && hero.current?.visivel()) { await hero.current.mergulha(); origem.current = hero.current?.quadro() ?? null; }
    setJogoAberto(true);
  };
  const fecha = () => { origem.current = null; setJogoAberto(false); hero.current?.repousa(); };
  useEffect(() => { fechaRef.current = fecha; });
  useLayoutEffect(() => {
    const p = popup.current, q = origem.current; if (!jogoAberto || !p || calmo()) return;
    const w = window.innerWidth, h = window.innerHeight;
    const a = q ? gsap.fromTo(p, { clipPath: `inset(${Math.max(0, q.top)}px ${Math.max(0, w - q.right)}px ${Math.max(0, h - q.bottom)}px ${Math.max(0, q.left)}px round ${q.left < 4 ? 0 : 26}px)` }, { clipPath: "inset(0px 0px 0px 0px round 0px)", duration: q.left < 4 ? 0.34 : 0.55, ease: q.left < 4 ? "power3.out" : "power4.inOut", clearProps: "clipPath" }) : gsap.fromTo(p, { opacity: 0 }, { opacity: 1, duration: 0.16, ease: "none", clearProps: "opacity" });
    return () => { a.kill(); gsap.set(p, { clearProps: "clipPath,opacity" }); };
  }, [jogoAberto]);
  // cada questão: a frase sobe palavra por palavra e as teclas caem na bandeja
  useLayoutEffect(() => {
    const c = questionRef.current; if (!jogoAberto || !c || calmo()) return;
    const ctx = gsap.context(() => {
      gsap.from(".jg-pal", { yPercent: 70, opacity: 0, rotation: 2.5, duration: 0.5, stagger: { amount: 0.42 }, ease: "power3.out", delay: 0.12, clearProps: "transform,opacity" });
      gsap.from(".jg-banco [data-tecla]", { y: 130, rotation: (i: number) => (i % 2 ? 9 : -9), opacity: 0, duration: 0.6, stagger: 0.05, delay: 0.32, ease: "back.out(1.7)", clearProps: "transform,opacity" });
    }, c);
    return () => ctx.revert();
  }, [jogoAberto, idx, roundNo]);
  // a resposta: as peças batem no fundo e uma luz corre a frase, ou a frase inteira leva o tranco
  useLayoutEffect(() => {
    const c = questionRef.current; if (!check || !c || calmo()) return;
    const ctx = gsap.context(() => {
      if (check.correct) gsap.timeline().fromTo(".jg-vao", { y: -9, scale: 1.1 }, { y: 0, scale: 1, duration: 0.42, stagger: 0.07, ease: "bounce.out" }).fromTo(".jg-luz", { xPercent: -130, opacity: 1 }, { xPercent: 330, duration: 0.9, ease: "power2.inOut" }, 0.12);
      else gsap.timeline().fromTo(".jg-folha", { x: 0 }, { keyframes: { x: [0, -13, 10, -6, 3, 0] }, duration: 0.5, ease: "none" }).fromTo(".jg-vao", { rotationX: -90 }, { rotationX: 0, duration: 0.5, stagger: 0.08, ease: "back.out(2)" }, 0.25);
      gsap.from(".jogo-res", { yPercent: 60, opacity: 0, duration: 0.5, delay: 0.18, ease: "power4.out" });
    }, c);
    return () => ctx.revert();
  }, [check]);

  const newRound = (topicId = topic.id, tipoRodada: TipoPergunta = tipo, abrir = false) => {
    setError(null);
    start(async () => {
      const r = await startRoundAction(topicId, tipoRodada);
      if (!r.ok) {
        setError(r.error);
        if (abrir) setEscolhendo(false);
        return;
      }
      setTipo(tipoRodada);
      setTipoSel(tipoRodada);
      try {
        window.history.replaceState(null, "", `/quiz?tema=${r.round.topic.id}${tipoRodada === "todas" ? "" : `&tipo=${tipoRodada}`}`);
      } catch { /* sem histórico: só não atualiza o link */ }
      setMoved(r.round.movedFrom);
      setRound(r.round);
      setLevel(r.round.level);
      setIdx(0);
      setCheck(null);
      setTimedOut(false);
      setHint(false);
      setRoundNo((x) => x + 1);
      setSlots(Array(r.round.items[0]?.blanks ?? 0).fill(null));
      setHearts(r.round.lives.left);
      setLockedUntil(r.round.lives.lockedUntil);
      setHits(0);
      setRoundXp(0);
      setMastered((m) =>
        new Map(m).set(r.round.topic.id, r.round.topic.mastered),
      );
      popup.current?.scrollTo({ top: 0 });
      if (abrir) { setEscolhendo(false); await abre(); }
    });
  };

  const fechaEscolha = useCallback(() => setEscolhendo(false), []);
  const jogar = () => { origem.current = null; if (finished || tipoSel !== tipo) newRound(topic.id, tipoSel, true); else void abre(); };
  const ABAS = [["explicacao", "Explicação"], ["banca", "Banca"], ["dica", "Dica do Instrutor"]] as const;

  return (
    <div className="jogo jg" data-testid="quiz">
      {aviso}
      <Hero
        ref={hero}
        tema={topic}
        dominados={Math.min(topic.total, topicMastered)}
        tipo={tipoSel}
        onTipo={setTipoSel}
        detalhe={`${level.tier.label}, +${level.tier.xp} XP por acerto`}
        acao={tipoSel === tipo && !finished && (idx > 0 || !!check || filled > 0) ? "Continuar" : "Jogar"}
        ocupado={pending && !jogoAberto}
        onJogar={jogar}
        onTrocar={() => setEscolhendo(true)}
      />
      {extra}
      <Missoes key={topic.id} topics={home.topics} mastered={mastered} atualId={topic.id} ocupado={pending} onTodos={() => setEscolhendo(true)} onJogar={(id, q) => { origem.current = q; newRound(id, tipoSel, true); }} />
      <Placar level={level} xp={xp} hoje={todayHits} meta={dailyGoal} streak={home.streak} total={overall.total} dominados={overall.mastered} hojeSemana={hojeSemana} />
      <Entradas onRanking={() => setDialog("ranking")} />
      {error && !jogoAberto && <p className="jg-erro" role="alert">{error}</p>}

      <EscolherAlvo open={escolhendo} onClose={fechaEscolha} topics={home.topics} mastered={mastered} currentId={topic.id} tipo={tipoSel} onTipo={setTipoSel} ocupado={pending} onEscolher={(id, t) => { origem.current = null; newRound(id, t, true); }} />
      <LevelUpDialog
        open={dialog !== null}
        levelUp={dialog === "level" ? levelUp : null}
        onClose={() => setDialog(null)}
        previewRows={previewRanking}
        onRanking={() => { setDialog(null); setTimeout(() => setDialog("ranking"), 60); }}
        onNext={dialog === "level" ? () => { setDialog(null); newRound(); } : undefined}
      />

      <div ref={popup} className="jg-sala" hidden={!jogoAberto} role={jogoAberto ? "dialog" : undefined} aria-modal={jogoAberto ? true : undefined} aria-label="Frase da lei" data-testid="jogo-popup">
        <div className="jg-sala-m">
          <div ref={cardRef} className="jogo-topo jg-topo">
            <button type="button" className="jg-x" onClick={fecha} aria-label="Sair da missão"><X aria-hidden /></button>
            {!finished && item && <ol className="jg-passos" aria-label={`Questão ${idx + 1} de ${total}`}>{Array.from({ length: total }, (_, i) => <li key={i} data-on={i < idx + (check ? 1 : 0) ? "" : undefined} data-agora={i === idx ? "" : undefined} />)}</ol>}
            <span className="jg-vidas" role="img" aria-label={`${Math.max(0, hearts)} de ${lives} vidas`}>{Array.from({ length: lives }, (_, i) => <i key={i} data-on={i < hearts ? "" : undefined} />)}</span>
            {!finished && item && <Countdown key={`${roundNo}-${idx}`} running={timerRunning} result={check ? (check.correct ? "ok" : "erro") : null} onExpire={expire} />}
          </div>

          {moved && !error && <p className="jg-nota" role="status" data-testid="jogo-mudou-tema">Você já respondeu todas as perguntas de <b>{moved}</b>. Seguimos com <b>{topic.title}</b>: as perguntas não se repetem.</p>}
          {error && <p className="jg-erro" role="alert">{error}</p>}

          {finished ? (
            <RoundEnd hearts={hearts} hits={hits} total={total} answered={Math.min(idx + (check ? 1 : 0), total)} roundXp={roundXp} pending={pending} level={level} lockedUntil={lockedUntil} onAgain={() => newRound()} onPickTarget={() => setEscolhendo(true)} onRanking={() => setDialog("ranking")} />
          ) : item ? (
            <>
              <section ref={questionRef} className="jogo-card jg-mesa-j" aria-label="Questão do jogo">
                <div className="jogo-cab jg-cab">
                  <h2>Complete a frase de acordo com {lawName(topic.lawCode)}.</h2>
                  <button type="button" className="jg-ouvir" onClick={() => speak(item.parts, slots)} aria-label="Ouvir a frase"><Volume2 aria-hidden /></button>
                </div>
                <div className="jogo-frase jg-folha" data-res={check ? (check.correct ? "ok" : "erro") : undefined}>
                  {item.context && <p className="jg-contexto">{item.context}</p>}
                  <p className="jogo-frase-p">
                    {item.parts.map((p, i) => "text" in p ? <Palavras key={i} texto={p.text} /> : (
                      <Blank key={i} n={p.blank} word={slots[p.blank] ?? null} state={check ? (check.results[p.blank] ? "ok" : "erro") : null} answer={check?.answers[p.blank]} locked={!!check || timedOut} onClear={() => clear(p.blank)} onDropWord={(w) => placeAt(p.blank, w)} />
                    ))}
                  </p>
                  <span className="jg-luzes" aria-hidden="true"><i className="jg-luz" /></span>
                </div>
                <p className="jg-fonte"><span>{item.ref}{topic.lawCode ? `, ${topic.lawCode}` : ""}</span><span data-testid="quiz-dificuldade">{round.level.tier.label}</span></p>

                <div className="jg-bandeja" data-fim={check ? "" : undefined}>
                  <div className="jg-bandeja-t">
                    <p>{filled}/{item.blanks} preenchidos</p>
                    <button type="button" onClick={() => setHint((v) => !v)} aria-expanded={hint}><Lightbulb aria-hidden /> Dica</button>
                  </div>
                  {hint && <p className="jg-dica" role="note">Leia a frase inteira antes de escolher: a palavra certa precisa encaixar no sentido e na concordância do trecho.{item.blanks > 1 ? ` São ${item.blanks} espaços, e cada palavra só pode ser usada uma vez.` : " Há só um espaço: as outras palavras são distratores."}</p>}
                  <div className="jg-banco">
                    {item.bank.map((w) => {
                      const on = used.has(w);
                      return <button key={w} type="button" data-tecla={w} data-vaga={on ? "1" : undefined} draggable={!check && !timedOut && !on} onDragStart={(e) => e.dataTransfer.setData("text/plain", w)} onClick={() => place(w)} disabled={!!check || timedOut || on || filled >= item.blanks} aria-pressed={on} data-testid="palavra" className="jg-tecla">{w}</button>;
                    })}
                  </div>
                  <div className="jogo-acoes jg-acoes" data-testid="jogo-acoes">
                    {check && (
                      <div className="jogo-res jg-res" data-tom={check.correct ? "ok" : "erro"} role="status" data-testid={check.correct ? "resultado-acerto" : "resultado-erro"}>
                        <p>{check.correct ? `Acertou! +${check.xp} XP` : `${timedOut ? "Tempo esgotado!" : "Errou!"}${check.xp < 0 ? ` ${check.xp} XP.` : ""} ${hearts > 0 ? "Menos uma vida." : "Acabaram as vidas."}`}</p>
                        <p>{check.correct ? "Literalidade em dia. É assim que se vence a banca." : `Texto certo: ${check.answers.join(" · ")}. Leia a explicação abaixo.`}</p>
                      </div>
                    )}
                    {!check && timedOut ? (
                      <button type="button" className="jg-tecla jg-osso" onClick={expire} disabled={pending}><Timer aria-hidden /> {pending ? "Conferindo…" : "Tempo esgotado!"}</button>
                    ) : !check ? (
                      <div className="jg-dupla">
                        <button type="button" className="jg-tecla jg-osso" onClick={() => { slots.forEach((w) => w && marcaVoo(w)); setSlots(slots.map(() => null)); }} disabled={pending || filled === 0}><RotateCw aria-hidden /> Limpar</button>
                        <button type="button" className="jg-tecla jg-verm" onClick={verify} disabled={pending || filled < item.blanks}><Check aria-hidden /> {pending ? "Conferindo…" : "Confirmar"}</button>
                      </div>
                    ) : (
                      <button type="button" className="jg-tecla jg-verm" onClick={next}>{hearts <= 0 || idx + 1 >= total ? "Ver resultado" : "Próxima questão"} <ArrowRight aria-hidden /></button>
                    )}
                  </div>
                </div>
              </section>

              <div className="jg-ajuda">
                <div role="tablist" aria-label="Explicação da questão">{ABAS.map(([k, label]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{label}</button>)}</div>
                <div role="tabpanel" className="jg-ajuda-t">
                  {!check ? <p>Responda para liberar a explicação deste dispositivo.</p> : (
                    <HelpText text={tab === "explicacao" ? check.help.explicacao : tab === "banca" ? check.help.banca : check.help.dica} empty={tab === "dica" ? "Sem dica específica para este dispositivo. Releia o texto literal acima." : "Sem trecho da aula para este dispositivo."} />
                  )}
                </div>
                <p className="jg-rodape">{topic.discipline}: {topic.title}. {QUESTION_SECONDS} segundos por questão, resposta conferida no servidor. <button type="button" onClick={() => setEscolhendo(true)}>Trocar tema</button></p>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** Conferência de mentira da galeria: nenhum aluno passa por aqui. */
function exemplo(certas: string[], dadas: string[], vidas: number, level: QuizLevel): QuizCheck {
  const results = certas.map((c, i) => c === dadas[i]), correct = results.every(Boolean), left = correct ? vidas : vidas - 1;
  return { correct, results, answers: certas, xp: correct ? level.tier.xp : -Math.round(level.tier.xp / 2), level, levelUp: null, help: { explicacao: "Texto de exemplo da explicação. O prazo é de **10 dias** com o indiciado preso e de **30 dias** com ele solto.", banca: null, dica: "Texto de exemplo da dica." }, totals: { xp: 130, todayHits: 7, mastered: 13 }, lives: { left, max: 3, lockedUntil: null } } as unknown as QuizCheck;
}

/** Texto da lei em palavras soltas, para a frase poder subir peça por peça. */
function Palavras({ texto }: { texto: string }) {
  return <>{texto.split(/(\s+)/).map((t, i) => (/^\s*$/.test(t) ? <Fragment key={i}>{t}</Fragment> : <span key={i} className="jg-pal">{t}</span>))}</>;
}

/** O vão da frase: um recorte fundo na página; a palavra certa entra como peça. */
function Blank({ n, word, state, answer, locked, onClear, onDropWord }: { n: number; word: string | null; state: "ok" | "erro" | null; answer?: string; locked: boolean; onClear: () => void; onDropWord: (w: string) => void }) {
  const [over, setOver] = useState(false);
  if (state) return <span className="jogo-lacuna jg-vao" data-res={state} title={state === "erro" ? `Você marcou: ${word || "nada"}` : undefined}><span className="jg-peca">{state === "ok" ? word : answer}</span></span>;
  return (
    <button type="button" className="jogo-lacuna jg-vao" onClick={onClear} disabled={!word || locked} data-over={over ? "" : undefined}
      onDragOver={(e) => { if (locked) return; e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); const w = e.dataTransfer.getData("text/plain"); if (w) onDropWord(w); }}
      aria-label={word ? `Espaço ${n + 1}: ${word}. Toque para tirar` : `Espaço ${n + 1} vazio`}>
      {word ? <span className="jg-peca" data-tecla={word}>{word}</span> : "\u00a0"}
    </button>
  );
}

function HelpText({ text, empty }: { text: string | null; empty: string }): ReactNode {
  if (!text) return <p>{empty}</p>;
  return <div className="leitura jg-leitura !max-w-none"><Markdown>{text}</Markdown></div>;
}

function RoundEnd({ hearts, hits, total, answered, roundXp, pending, level, lockedUntil, onAgain, onPickTarget, onRanking }: { lockedUntil: string | null; hearts: number; hits: number; total: number; answered: number; roundXp: number; pending: boolean; level: QuizLevel; onAgain: () => void; onPickTarget: () => void; onRanking: () => void }) {
  const lost = hearts <= 0, ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    if (calmo()) return;
    const ctx = gsap.context(() => {
      gsap.from(".jg-fim-n", { y: -320, rotation: -18, duration: 0.8, ease: "bounce.out" });
      gsap.fromTo(".jg-fim>:not(.jg-fim-n)", { y: 50, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, stagger: 0.07, delay: 0.35, ease: "power4.out", clearProps: "transform,opacity" });
    }, ref);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={ref} className="jg-fim" aria-label="Resultado da rodada" data-testid="quiz-fim">
      <p className="jg-fim-n"><b>{hits}</b><span>de {answered || total}</span></p>
      <h2><Viva texto={lost ? "Sem vidas" : "Missão cumprida"} de={40} /></h2>
      <p>{lost ? `A banca venceu esta. ${lockedUntil ? `O Modo Jogo volta daqui a ${faltaPara(lockedUntil)}.` : "Revise e volte para a próxima rodada."}` : "Rodada concluída. Mantenha o ritmo."}</p>
      <dl><div><dt>XP da rodada</dt><dd><Conta valor={roundXp} sinal /></dd></div><div><dt>Vidas</dt><dd>{Math.max(0, hearts)}</dd></div><div><dt>Para {level.nextPatente}</dt><dd>{level.toNext}</dd></div></dl>
      {lockedUntil ? <Link href="/questoes" className="jg-tecla jg-verm">Estudar em Questões</Link> : <button type="button" className="jg-tecla jg-verm" onClick={onAgain} disabled={pending}>{pending ? "Preparando…" : "Nova rodada"}</button>}
      <div className="jg-dupla">
        {!lockedUntil && <button type="button" className="jg-tecla jg-osso" onClick={onPickTarget}>Trocar tema</button>}
        <button type="button" className="jg-tecla jg-osso" onClick={onRanking}>Ver ranking</button>
      </div>
    </section>
  );
}
