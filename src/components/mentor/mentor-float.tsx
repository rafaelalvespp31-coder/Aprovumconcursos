"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Bell, BellRing, Maximize2, Minus, RotateCcw } from "lucide-react";
import { gsap } from "@/motion/gsap";
import { Viva } from "@/components/concursos-palco/viva";
import { nomeConcurso } from "@/domain/mentor/nome-concurso";
import { Mundo, type ControleMundo } from "./mentor-mundo";
import "@fontsource-variable/mona-sans/wdth.css";
import "./mentor-mundo.css";
import { usePush } from "@/components/push/use-push";
import { GuiaInstalar } from "@/components/push/guia-instalar";
import { mentorPanelAction } from "@/app/(app)/mentor/actions";
import { MentorPriorities } from "./mentor-priorities";
import { MentorVoz } from "./mentor-voz";
import { MentorIcone } from "./mentor-icone";
import { VozView } from "./voz-view";
import { MentorGoalPlan } from "./mentor-goal-plan";
import { EquipeChat } from "./equipe-chat";
import { ABRIR_EQUIPE } from "./equipe-popup";
import type { StudyPlan } from "@/domain/mentor/plan";
import { SILENCE } from "./voz-orbe";
import type { MentorPanelState } from "./types";
import { textoAviso } from "@/domain/concursos-aviso";
import { brDay } from "@/domain/plans/limits";
import { CartaoAvisos } from "@/components/menu/cartao-avisos";
import { ABRIR_MENTOR, lerPonte, porPonte, usePonte } from "@/components/menu/ponte";

const BUBBLE = 64;
const MARGIN = 8;
const STALE_MS = 60_000;
const KEY_POS = "aprovum_mentor_pos";
const KEY_OPEN = "aprovum_mentor_aberto";
const KEY_TAB = "aprovum_mentor_aba";
const KEY_CONC = "aprovum_mentor_concursos_dia";
const KEY_AVISOS_LIMPOS = "aprovum_mentor_avisos_limpos";
const KEY_EQUIPE = "aprovum_mentor_equipe_login";

type Pos = { dx: number; dy: number };
type Tab = "plano" | "prioridades" | "voz" | "equipe";
const ABAS: readonly Tab[] = ["plano", "prioridades", "voz", "equipe"];
const ROTULO: Record<Tab, string> = { plano: "Plano", prioridades: "Prioridades", voz: "Voz", equipe: "Chat" };
const calmo = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const read = <T,>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* navegador sem armazenamento: só não lembra */
  }
};
const noop = () => () => {};
const subscribeResize = (cb: () => void) => {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
};
const defaultPos = (w: number): Pos => (w < 1024 ? { dx: 14, dy: 104 } : { dx: 24, dy: 116 });
const clamp = (p: Pos, w: number, h: number): Pos => ({
  dx: Math.min(Math.max(MARGIN, p.dx), Math.max(MARGIN, w - BUBBLE - MARGIN)),
  dy: Math.min(Math.max(MARGIN, p.dy), Math.max(MARGIN, h - BUBBLE - MARGIN)),
});

/**
 * Mentor APROVUM flutuante: acompanha o aluno em todas as telas. Minimizado, é uma bolha com o
 * número de prioridades (arrastável); aberto, mostra as prioridades e o assistente guiado.
 * Carrega uma vez e só recalcula ao abrir, se os dados estiverem velhos ou a tela mudou.
 */
const fraseTeaser = ({ nome, raiox, pending, sorteio }: { nome: string | null; raiox: boolean; pending: number; sorteio: number }) => {
  const n = pending === 1 ? "1 novidade" : `${pending} novidades`;
  const f = [`${n} para você.`, `passa aqui: ${n}.`, `olha só, ${n}.`, `tenho ${n} esperando.`, `bora ver? ${n}.`];
  const t = f[Math.min(f.length - 1, Math.floor(sorteio * f.length))] as string;
  return `${nome ? `${nome}, ` : ""}${raiox ? "seu Raio-X foi publicado! " : ""}${t}`;
};

/** Mensagens curtas que o Mentor solta sozinho, de tempos em tempos, quando está minimizado. */
const FRASES_PING = [
  "Bora estudar um pouquinho? 15 minutos já contam.",
  "Revisar hoje vale mais do que reler amanhã.",
  "Resolver questões é o jeito mais rápido de fixar.",
  "Que tal um caderno de 10 questões agora?",
  "Errou uma questão? Revisar o erro vira ponto na prova.",
  "Respira, bebe uma água e vem mais uma questão.",
  "Constância vence intensidade: um bloco de estudo hoje.",
  "Ficou com dúvida? Pergunta aqui pra mim.",
  "Dica: leia o enunciado inteiro antes de olhar as alternativas.",
  "Já deu uma olhada nos seus concursos previstos?",
  "Um pouco por dia leva longe. Continua!",
  "Hora de uma revisão rápida do que você já viu?",
  "Bateu o cansaço? Faz 5 minutos de questões fáceis para engatar.",
  "Anotou o que errou hoje? Eu te ajudo a revisar.",
];

export function MentorFloat({ base = "", demos, loginId }: { base?: string; /** Identifica o login atual: a cada login novo o Mentor avisa do chat com a Equipe. */ loginId?: string; /** Galeria: estados em memória (?mentor=…). */ demos?: Record<string, MentorPanelState> }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const demo = demos ? (demos[params.get("mentor") ?? "ok"] ?? demos.ok) : undefined;

  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const vpKey = useSyncExternalStore(subscribeResize, () => `${window.innerWidth}x${window.innerHeight}`, () => "1280x800");
  const [vw, vh] = vpKey.split("x").map(Number) as [number, number];
  const vp = { w: vw, h: vh };

  const [loadedData, setData] = useState<MentorPanelState | null>(null);
  const data = demo ?? loadedData;
  const [loadId, setLoadId] = useState(0);
  // Prioridades dispensadas agora: saem do número, do selo e do balão sem esperar nova carga.
  const [chaves, setChaves] = useState<string[] | null>(null);
  const [goalOv, setGoalOv] = useState<{ goal: { contest: string; semEdital?: boolean } | null; plan: StudyPlan | null } | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  // Lembrados no navegador (lidos só no cliente; no servidor nada é desenhado).
  const [open, setOpen] = useState(() => (typeof window === "undefined" ? false : read<boolean>(KEY_OPEN, false)));
  const [tab, setTab] = useState<Tab>(() => (typeof window === "undefined" ? "plano" : loginId && read<string>(KEY_EQUIPE, "") !== loginId && read<boolean>(KEY_OPEN, false) ? "equipe" : read<string>(KEY_TAB, "plano") === "voz" ? "voz" : read<string>(KEY_TAB, "plano") === "equipe" ? "equipe" : read<string>(KEY_TAB, "plano") === "prioridades" ? "prioridades" : "plano"));
  const [savedPos, setPos] = useState<Pos | null>(() => (typeof window === "undefined" ? null : read<Pos | null>(KEY_POS, null)));
  const pos = clamp(savedPos ?? defaultPos(vw), vw, vh);
  // A cada login novo, o Mentor avisa na hora que dá para falar com a Equipe pelo chat.
  const [equipeAviso, setEquipeAviso] = useState(() => (typeof window === "undefined" || !loginId ? false : read<string>(KEY_EQUIPE, "") !== loginId));
  const dispensarEquipe = () => { setEquipeAviso(false); if (loginId) save(KEY_EQUIPE, loginId); };
  const [teaser, setTeaser] = useState(false);
  const [ping, setPing] = useState<string | null>(null);
  const push = usePush();
  const [sinoAberto, setSinoAberto] = useState(false);
  // Sininho: um toque já pede a permissão e ativa; nos outros casos mostra o que fazer.
  const tocarSino = () => {
    if (push.estado === "desligado" && !push.busy) void push.ligar();
    setSinoAberto((v) => !v);
  };
  const [dragging, setDragging] = useState(false);
  const loaded = useRef<{ at: number; path: string } | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ x: number; y: number; start: Pos; moved: boolean; id: number } | null>(null);
  const justDragged = useRef(false);

  // Some na página do Mentor (já está em tela cheia) e no Modo Jogo (a questão ocupa a tela toda).
  // Na leitura da aula o Mentor fica na barra de ferramentas de estudo (aula/[id]).
  const hidden = pathname === `${base}/mentor` || pathname === `${base}/quiz` || pathname.startsWith(`${base}/aula/`);

  const apply = (d: MentorPanelState) => {
    loaded.current = { at: Date.now(), path: window.location.pathname };
    setData(d);
    setChaves(null);
    setLoadId((n) => n + 1);
    setRefreshing(false);
  };
  const request = () => mentorPanelAction().catch((): MentorPanelState => ({ state: "erro" }));
  const load = (silent: boolean) => {
    if (demo) return;
    if (silent) setRefreshing(true);
    else setData(null);
    void request().then(apply);
  };

  // Primeira carga: uma só por abertura do app (o Mentor fica montado entre as telas).
  const isDemo = Boolean(demo);
  useEffect(() => {
    if (isDemo) return;
    let alive = true;
    void mentorPanelAction()
      .catch((): MentorPanelState => ({ state: "erro" }))
      .then((d) => {
        if (!alive) return;
        loaded.current = { at: Date.now(), path: window.location.pathname };
        setData(d);
        setChaves(null);
        setLoadId((n) => n + 1);
      });
    return () => {
      alive = false;
    };
  }, [isDemo]);

  // "Limpar notificações": os avisos do Raio-X limpos ficam guardados neste aparelho.
  const [avisosLimpos, setAvisosLimpos] = useState<string[]>(() => (typeof window === "undefined" ? [] : read<string[]>(KEY_AVISOS_LIMPOS, [])));
  const noticesVis = useMemo(() => (data?.state === "ok" ? (data.notices ?? []).filter((n) => !avisosLimpos.includes(n.prepId)) : []), [data, avisosLimpos]);
  const avisos = noticesVis.length;
  // Concursos abertos/previstos: o Mentor avisa de novo a cada dia (some quando o aluno toca em "Ver" ou "Ok").
  const hoje = brDay().day;
  const [concVisto, setConcVisto] = useState(() => (typeof window === "undefined" ? "" : read<string>(KEY_CONC, "")));
  const concRes = data?.state === "ok" ? data.concursos : null;
  // Sorteia uma vez por carregamento (sem mudar a cada render).
  const concTexto = useMemo(() => (concRes ? textoAviso(concRes) : null), [concRes]);
  const [sorteio] = useState(() => Math.random());
  const concNovo = concTexto && concVisto !== hoje ? 1 : 0;
  const dispensarConc = () => { setConcVisto(hoje); save(KEY_CONC, hoje); };
  const pending = (data?.state === "ok" && !data.result.insufficientData ? data.visible.filter((r) => r.kind !== "manutencao" && (!chaves || chaves.includes(r.key))).length : 0) + avisos + concNovo;

  // No celular o menu inferior desenha o vidro da gota e do card; aqui ficam o número e o conteúdo.
  const naBarra = usePonte().menu, gota = pending + (equipeAviso ? 1 : 0), comGota = naBarra && !hidden && !open;
  useEffect(() => { porPonte(comGota ? { n: gota } : { n: 0, aberto: false }); }, [comGota, gota]);
  useEffect(() => () => porPonte({ n: 0, aberto: false }), []);
  const abrirAvisos = () => { if (naBarra && gota > 0 && data?.state === "ok") { setTeaser(false); setPing(null); porPonte({ aberto: true }); } else setOpenSaved(true); };

  // Selo no ícone do app instalado: novidades do Mentor + concursos abertos e previstos (some quando zera).
  const concAtivos = data?.state === "ok" && data.concursos ? data.concursos.abertos + data.concursos.previstos : 0;
  const seloTotal = pending - concNovo + concAtivos;
  useEffect(() => {
    if (isDemo || data?.state !== "ok") return;
    const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
    try {
      if (seloTotal > 0) void nav.setAppBadge?.(seloTotal)?.catch(() => undefined);
      else void nav.clearAppBadge?.()?.catch(() => undefined);
    } catch { /* sem suporte */ }
  }, [seloTotal, data?.state, isDemo]);

  // Notificações do Mentor já entregues no aparelho: some a de uma prioridade que o aluno dispensou ou concluiu.
  const chavesAtivas = useMemo(() => (data?.state === "ok" ? (chaves ?? data.visible.map((r) => r.key)) : null), [data, chaves]);
  useEffect(() => {
    if (isDemo || !chavesAtivas || typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.ready
      .then((reg) => reg.getNotifications({ tag: "mentor-diario" }))
      .then((lista) => { for (const n of lista) { const ref = (n.data as { ref?: string | null } | null)?.ref; if (ref && !chavesAtivas.includes(ref)) n.close(); } })
      .catch(() => undefined);
  }, [chavesAtivas, isDemo]);

  // Um aviso discreto uma vez por sessão, quando há prioridades e o Mentor está minimizado.
  useEffect(() => {
    if (open || !pending) return;
    let shown = false;
    try {
      shown = sessionStorage.getItem("aprovum_mentor_aviso") === "1";
    } catch {
      /* sem armazenamento */
    }
    if (shown) return;
    const t1 = setTimeout(() => {
      setTeaser(true);
      try {
        sessionStorage.setItem("aprovum_mentor_aviso", "1");
      } catch {
        /* sem armazenamento */
      }
    }, 1200);
    const t2 = setTimeout(() => setTeaser(false), 8000);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [pending, open]);

  // De minutos em minutos (1 a 2 min, sorteado), o Mentor minimizado solta uma mensagem curta por alguns segundos.
  const pingCtx = useRef({ pending: 0, nome: null as string | null });
  const nomePing = data?.state === "ok" ? data.name : null;
  useEffect(() => {
    pingCtx.current = { pending, nome: nomePing };
  }, [pending, nomePing]);
  useEffect(() => {
    if (open || isDemo) return;
    let t: ReturnType<typeof setTimeout>;
    let hide: ReturnType<typeof setTimeout>;
    const agenda = (ms: number) => {
      t = setTimeout(() => {
        if (document.visibilityState === "visible") {
          const { pending: n, nome } = pingCtx.current;
          const pool = n > 0 ? [...FRASES_PING, `${n === 1 ? "1 novidade" : `${n} novidades`} esperando por você.`] : FRASES_PING;
          const f = pool[Math.floor(Math.random() * pool.length)]!;
          setPing(nome && Math.random() < 0.5 ? `${nome}, ${f.charAt(0).toLowerCase()}${f.slice(1)}` : f);
          hide = setTimeout(() => setPing(null), 9000);
        }
        agenda(60000 + Math.random() * 60000);
      }, ms);
    };
    agenda(25000 + Math.random() * 20000);
    return () => {
      clearTimeout(t);
      clearTimeout(hide);
      setPing(null);
    };
  }, [open, isDemo]);

  const setOpenSaved = (v: boolean) => {
    if (v && equipeAviso) { dispensarEquipe(); setTab("equipe"); save(KEY_TAB, "equipe"); }
    setOpen(v);
    setTeaser(false);
    setPing(null);
    save(KEY_OPEN, v);
    if (v) {
      const l = loaded.current;
      if (!demo && l && (Date.now() - l.at > STALE_MS || l.path !== window.location.pathname)) load(true);
      requestAnimationFrame(() => panelRef.current?.focus());
    } else requestAnimationFrame(() => bubbleRef.current?.focus());
  };
  // Pop-up da Equipe: "Ver e responder" abre o Mentor direto no chat.
  useEffect(() => {
    const abrir = (e: Event) => { e.preventDefault(); dispensarEquipe(); setTab("equipe"); save(KEY_TAB, "equipe"); setOpen(true); save(KEY_OPEN, true); };
    window.addEventListener(ABRIR_EQUIPE, abrir);
    return () => window.removeEventListener(ABRIR_EQUIPE, abrir);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loginId]);

  // Leque do botão central (menu inferior): abre direto na área escolhida.
  useEffect(() => {
    if (hidden) return; const abrir = (e: Event) => { const t = (e as CustomEvent<Tab>).detail; if (!ABAS.includes(t)) return; e.preventDefault(); setOpenSaved(true); setTab(t); save(KEY_TAB, t); };
    window.addEventListener(ABRIR_MENTOR, abrir); return () => window.removeEventListener(ABRIR_MENTOR, abrir);
  });
  const setTabSaved = (t: Tab) => {
    setTab(t);
    save(KEY_TAB, t);
  };

  // ---------- cena: abre de dentro da bolha, a câmera viaja entre as abas, fecha voltando para a bolha ----------
  const mundo = useRef<ControleMundo>(null), corpoRef = useRef<HTMLDivElement>(null), abasRef = useRef<HTMLDivElement>(null);
  const fechando = useRef(false), abaAntes = useRef(ABAS.indexOf(tab)), arr = useRef<{ x: number; id: number; foi: boolean; pos: number } | null>(null), calou = useRef(false);
  const visivel = open && mounted && !hidden, pronto = data?.state === "ok";
  const origem = () => { const r = panelRef.current!.getBoundingClientRect(), m = r.width > window.innerWidth - 4; return m ? `50% ${r.height - 54}px` : `${r.width - 32}px ${r.height - 32}px`; };
  useLayoutEffect(() => {
    const p = panelRef.current; if (!visivel || !p) return; fechando.current = false; if (calmo()) return;
    const raio = Math.hypot(p.offsetWidth, p.offsetHeight) * 1.08;
    const ctx = gsap.context(() => {
      gsap.timeline({ defaults: { ease: "power4.out" } })
        .fromTo(p, { clipPath: `circle(30px at ${origem()})` }, { clipPath: `circle(${raio}px at ${origem()})`, duration: 0.72, ease: "power3.inOut", clearProps: "clipPath" })
        .fromTo(".mw-filme", { scale: 1.42 }, { scale: 1, duration: 1.25 }, 0.06)
        .fromTo(".mw-topo", { y: -70 }, { y: 0, duration: 0.75, clearProps: "transform" }, 0.34);
    }, p);
    return () => ctx.revert();
  }, [visivel]);
  // a cápsula de abas sobe quando os dados chegam
  useLayoutEffect(() => { const a = abasRef.current; if (!visivel || !pronto || !a || calmo()) return; const t = gsap.fromTo(a, { y: 110 }, { y: 0, duration: 0.8, delay: 0.3, ease: "back.out(1.4)", clearProps: "transform" }); return () => { t.progress(1).kill(); }; }, [visivel, pronto]);
  // lente da aba + entrada do conteúdo no sentido da viagem da câmera
  const lente = (pos: number, dur: number) => {
    const a = abasRef.current; if (!a) return; const bs = [...a.querySelectorAll<HTMLElement>("[role=tab]")], i = Math.max(0, Math.min(bs.length - 1, Math.floor(pos))), j = Math.min(bs.length - 1, i + 1), k = pos - i, x = bs[i]!.offsetLeft * (1 - k) + bs[j]!.offsetLeft * k, w = bs[i]!.offsetWidth * (1 - k) + bs[j]!.offsetWidth * k;
    gsap.to(a, { "--x": `${x}px`, "--w": `${w}px`, duration: dur, ease: "power3.out", overwrite: "auto" });
  };
  useLayoutEffect(() => {
    if (!visivel || !pronto) return; const i = ABAS.indexOf(tab), d = Math.sign(i - abaAntes.current), corpo = corpoRef.current; lente(i, abaAntes.current === i || calmo() ? 0 : 0.6); const mudou = abaAntes.current !== i; abaAntes.current = i;
    if (corpo && mudou) corpo.scrollTop = 0;
    if (!corpo || calmo()) return;
    const sec = corpo.querySelector(`#mentor-sec-${tab}`); if (!sec) return;
    const pecas = sec.querySelectorAll(".mp-card,.mp-barra,.mp-aviso,[data-peca],.voz-titulo,.voz-texto,.voz-tempo,.voz-cta,.voz-rodape,[data-testid=mentor-objetivo]>*,[data-testid=equipe-chat]>*,[data-testid=mentor-em-dia],[data-testid=mentor-sem-dados]");
    const t = gsap.fromTo(pecas, { x: mudou ? d * 150 : 0, y: mudou ? 0 : 90, rotationY: mudou ? d * -16 : 0, opacity: 0 }, { x: 0, y: 0, rotationY: 0, opacity: 1, duration: 0.85, stagger: 0.055, delay: mudou ? 0.16 : 0.42, ease: "power4.out", clearProps: "transform,opacity" });
    return () => { t.progress(1).kill(); };
  }, [tab, visivel, pronto]);
  // rolar a leitura afunda o cenário
  const aoRolar = () => { const c = corpoRef.current; if (c) panelRef.current?.style.setProperty("--s", Math.min(1, c.scrollTop / 260).toFixed(3)); };
  const fechar = () => {
    const p = panelRef.current; if (!p || calmo()) { setOpenSaved(false); return; } if (fechando.current) return; fechando.current = true;
    gsap.fromTo(p, { clipPath: `circle(${Math.hypot(p.offsetWidth, p.offsetHeight)}px at ${origem()})` }, { clipPath: `circle(26px at ${origem()})`, duration: 0.42, ease: "power3.in", onComplete: () => setOpenSaved(false) });
  };
  // o dedo na cápsula arrasta a câmera; soltar assenta na estação mais próxima
  const posDe = (x: number) => { const bs = [...abasRef.current!.querySelectorAll<HTMLElement>("[role=tab]")].map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; }); if (x <= bs[0]!) return 0; for (let i = 0; i < bs.length - 1; i++) if (x < bs[i + 1]!) return i + (x - bs[i]!) / (bs[i + 1]! - bs[i]!); return bs.length - 1; };
  const abaDown = (e: React.PointerEvent) => { calou.current = false; arr.current = { x: e.clientX, id: e.pointerId, foi: false, pos: 0 }; };
  const abaMove = (e: React.PointerEvent) => {
    const a = arr.current; if (!a || a.id !== e.pointerId) return; if (!a.foi) { if (Math.abs(e.clientX - a.x) < 7) return; a.foi = true; abasRef.current?.setPointerCapture(e.pointerId); }
    a.pos = posDe(e.clientX); lente(a.pos, 0.12); mundo.current?.arrasta(a.pos);
  };
  const abaUp = () => { const a = arr.current; arr.current = null; if (!a?.foi) return; calou.current = true; setTimeout(() => { calou.current = false; }, 60); const i = Math.round(a.pos); lente(i, 0.5); mundo.current?.vai(i); setTabSaved(ABAS[i]!); };

  // Esc minimiza.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") fechar();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Arrastar (bolha sempre; painel pelo topo no computador).
  const onDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("a,[data-sem-arrastar]")) return; if (naBarra && !open) return; // encaixada no menu ela não sai do lugar, e um toque com leve deslize continua sendo toque
    drag.current = { x: e.clientX, y: e.clientY, start: pos, moved: false, id: e.pointerId };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const mx = e.clientX - d.x;
    const my = e.clientY - d.y;
    if (!d.moved && Math.hypot(mx, my) < 5) return;
    if (!d.moved) {
      d.moved = true;
      setDragging(true);
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    }
    setPos(clamp({ dx: d.start.dx - mx, dy: d.start.dy - my }, vp.w, vp.h));
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      justDragged.current = true;
      setDragging(false);
      save(KEY_POS, pos);
    }
  };
  /** O clique que encerra um arraste não abre o Mentor. */
  const wasDrag = () => {
    const v = justDragged.current;
    justDragged.current = false;
    return v;
  };

  if (hidden || !mounted) return null;

  const mobile = vp.w < 640;
  const afterNav = () => {
    if (mobile) setOpenSaved(false);
  };

  // Painel no computador: ancorado no canto da bolha, sempre inteiro na tela.
  const panelW = Math.min(430, vp.w - 2 * MARGIN);
  const panelH = Math.min(760, vp.h - 2 * MARGIN);
  const right = Math.min(Math.max(MARGIN, pos.dx), vp.w - panelW - MARGIN);
  const bottom = Math.min(Math.max(MARGIN, pos.dy), vp.h - panelH - MARGIN);
  const panelStyle: React.CSSProperties = mobile ? {} : { right, bottom, width: panelW, height: panelH };

  const alvo = data?.state === "ok" ? (goalOv ? goalOv.goal : (data.goal ?? null)) : null;
  const semDados = data?.state === "ok" && data.result.insufficientData;
  const nPrio = pending - concNovo;

  const edital = concNovo > 0 && concTexto && (
      <div className="mw-edital" role="status" data-testid="mentor-concursos" data-peca="">
        <p>{concTexto.title}</p>
        <p>{concTexto.body.replace(" Toque para ver.", "")}</p>
        <div>
          <Link href={`${base}/concursos`} onClick={() => { dispensarConc(); afterNav(); }}>Ver concursos <ArrowRight aria-hidden /></Link>
          <button type="button" onClick={dispensarConc}>Agora não</button>
        </div>
      </div>
  );

  return (
    <>
      {!open && (
        <div className={`mentor-flut ${vw - pos.dx - BUBBLE / 2 < vw / 2 ? "is-esquerda" : ""}`} style={{ right: pos.dx, bottom: pos.dy }} data-testid="mentor-flutuante" data-estado={data?.state ?? "carregando"}>
          {equipeAviso && (
            <button type="button" className="mentor-aviso mentor-aviso-equipe" onClick={abrirAvisos} data-testid="mentor-aviso-equipe">
              <b>Fale com a nossa Equipe</b>
              <span>Precisou de ajuda? É só abrir o chat do Mentor e mandar a sua dúvida.</span>
            </button>
          )}
          {!equipeAviso && concNovo > 0 && concTexto && (
            <button type="button" className="mentor-aviso mentor-aviso-conc" onClick={abrirAvisos} data-testid="mentor-aviso-concurso">
              <span className="mentor-conc-ponto" aria-hidden /> {concTexto.title}
            </button>
          )}
          {!equipeAviso && !(concNovo > 0 && concTexto) && !teaser && ping && (
            <button type="button" className="mentor-aviso mentor-aviso-ping" onClick={() => setOpenSaved(true)} data-testid="mentor-ping">
              {ping}
            </button>
          )}
          {!equipeAviso && !(concNovo > 0 && concTexto) && teaser && pending > 0 && (
            <button type="button" className="mentor-aviso" onClick={abrirAvisos} data-testid="mentor-aviso">
              {fraseTeaser({ nome: data?.state === "ok" ? data.name : null, raiox: avisos > 0, pending, sorteio })}
            </button>
          )}
          <button
            ref={bubbleRef}
            type="button"
            className={`mentor-bolha ${dragging ? "is-arrastando" : ""} ${equipeAviso ? "mentor-pulso" : ""} ${concNovo > 0 ? "mentor-piscando" : ping ? "mentor-pulso" : ""}`}
            aria-label={`Abrir o Mentor APROVUM${pending ? ` (${pending} ${pending === 1 ? "prioridade" : "prioridades"})` : ""}`}
            aria-expanded={false}
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            onClick={() => {
              if (wasDrag()) return; if (naBarra) { setTeaser(false); setPing(null); porPonte({ radial: !lerPonte().radial, aberto: false }); } else setOpenSaved(true);
            }}
            data-testid="mentor-bolha"
          >
            <MentorIcone size={BUBBLE} />
            {pending > 0 && !naBarra && (
              <span className="mentor-badge" aria-hidden>
                <span className="mentor-badge-n" key={pending}>{pending > 99 ? "99+" : pending}</span>
              </span>
            )}
            {data === null && <span className="mentor-bolha-carregando" aria-hidden />}
            <span className="mentor-minicard" data-testid="mentor-minicard">Mentor</span>
          </button>
          {naBarra && gota > 0 && <button type="button" className="mentor-gota" onClick={abrirAvisos} aria-haspopup="dialog" aria-label={`Ver ${gota} ${gota === 1 ? "novidade" : "novidades"}`} data-testid="mentor-gota">{gota > 9 ? "9+" : gota}</button>}
        </div>
      )}

      {comGota && data?.state === "ok" && (
        <CartaoAvisos key={demo ? params.get("mentor") ?? "ok" : loadId} base={base} demo={Boolean(demo)} result={data.result} visible={chaves ? data.visible.filter((r) => chaves.includes(r.key)) : data.visible} notices={noticesVis} onVisibleChange={setChaves}
          onClearNotices={(ids) => { const novo = [...new Set([...avisosLimpos, ...ids])]; setAvisosLimpos(novo); save(KEY_AVISOS_LIMPOS, novo.slice(-100)); dispensarConc(); }} onExpired={() => setData({ state: "sessao" })}
          concurso={concNovo && concTexto ? { titulo: concTexto.title, texto: concTexto.body.replace(" Toque para ver.", ""), ok: dispensarConc } : null} equipe={equipeAviso ? { ok: () => {} } : null} aoMentor={() => setOpenSaved(true)} />
      )}
      {open && (
        <div
          ref={panelRef}
          tabIndex={-1}
          role="dialog"
          aria-modal="false"
          aria-labelledby="mentor-flut-titulo"
          className={`mw is-escuro ${mobile ? "is-cheio" : ""} ${dragging ? "is-arrastando" : ""}`}
          style={panelStyle}
          data-testid="mentor-painel"
          data-estado={data?.state ?? "carregando"}
          data-aba={pronto ? tab : undefined}
        >
          <Mundo ref={mundo} estacao={pronto ? ABAS.indexOf(tab) : 1} />
          <div
            className={`mw-topo ${mobile ? "" : "cursor-grab"}`}
            onPointerDown={mobile ? undefined : onDown}
            onPointerMove={mobile ? undefined : onMove}
            onPointerUp={mobile ? undefined : onUp}
            onPointerCancel={mobile ? undefined : onUp}
          >
            <h2 id="mentor-flut-titulo">Mentor<span className="patio-sr"> APROVUM</span></h2>
            {refreshing && <span className="mw-atualiza" role="status">Atualizando</span>}
            <div className="mw-botoes">
              <button type="button" data-sem-arrastar onClick={tocarSino} aria-label={push.estado === "ligado" ? "Avisos no celular ativos" : "Ativar avisos no celular"} title={push.estado === "ligado" ? "Avisos ativos" : "Ativar avisos no celular"} aria-expanded={sinoAberto} data-testid="mentor-avisos">
                {push.estado === "ligado" ? <BellRing aria-hidden /> : <Bell aria-hidden />}
                {push.estado !== "ligado" && push.estado !== "carregando" && <i aria-hidden />}
              </button>
              <Link href={`${base}/mentor`} onClick={() => setOpenSaved(false)} aria-label="Abrir o Mentor em tela cheia" title="Tela cheia"><Maximize2 aria-hidden /></Link>
              <button type="button" data-sem-arrastar onClick={fechar} aria-label="Minimizar o Mentor" title="Minimizar" data-testid="mentor-minimizar"><Minus aria-hidden /></button>
            </div>
          </div>

          {pronto && (
            <div ref={abasRef} className="mw-abas" role="tablist" aria-label="Seções do Mentor" onPointerDown={abaDown} onPointerMove={abaMove} onPointerUp={abaUp} onPointerCancel={abaUp}
              onClickCapture={(e) => { if (calou.current) { calou.current = false; e.preventDefault(); e.stopPropagation(); } }}
              onKeyDown={(e) => { const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0; if (!d) return; e.preventDefault(); const n = ABAS[(ABAS.indexOf(tab) + d + 4) % 4]!; setTabSaved(n); document.getElementById(`mentor-aba-${n}`)?.focus(); }}>
              <i className="mw-lente" aria-hidden="true" />
              {ABAS.map((t) => {
                const n = t === "prioridades" ? nPrio : 0;
                return (
                  <button key={t} type="button" role="tab" id={`mentor-aba-${t}`} tabIndex={tab === t ? 0 : -1} aria-selected={tab === t} aria-controls={`mentor-sec-${t}`} onClick={() => setTabSaved(t)} aria-label={t === "plano" ? "Meu plano" : t === "equipe" ? "CHAT com a Equipe APROVUM" : t === "prioridades" && n ? `Prioridades (${n})` : undefined}>
                    {ROTULO[t]}
                    {n > 0 && <b aria-hidden>{n}</b>}
                    {((t === "equipe" && equipeAviso) || (t === "plano" && concNovo > 0)) && <i className="mw-novo" aria-hidden />}
                  </button>
                );
              })}
            </div>
          )}

          {sinoAberto && (
            <div className="mw-sino" role="region" aria-label="Avisos no celular" data-testid="mentor-avisos-painel">
              <p className="font-bold">Avisos no celular</p>
              {push.estado === "ligado" && (
                <>
                  <p className="mt-1 text-[#4ADE80]">Ativos neste aparelho: revisões, concursos e novidades chegam mesmo com o app fechado.</p>
                  <button type="button" onClick={() => void push.desligar()} disabled={push.busy} className="mt-2 rounded-lg border border-white/30 px-3 py-1.5 text-[12.5px] font-bold disabled:opacity-60">Desativar</button>
                </>
              )}
              {push.estado === "desligado" && (
                <>
                  <p className="mt-1">{push.busy ? "Aguardando a sua permissão…" : "Toque em permitir quando o celular perguntar."}</p>
                  {!push.busy && <button type="button" onClick={() => void push.ligar()} className="mt-2 rounded-lg bg-white px-3 py-1.5 text-[12.5px] font-bold text-black">Ativar avisos</button>}
                </>
              )}
              {push.estado === "bloqueado" && <p className="mt-1">Os avisos estão bloqueados neste aparelho. Libere nas configurações do navegador ou do app para a APROVUM e toque no sino de novo.</p>}
              {push.estado === "sem-suporte" && <p className="mt-1">Este navegador não aceita avisos. No Android use o Chrome; no iPhone, o Safari com o app na Tela de Início.</p>}
              {push.estado === "ios-instalar" && (
                <>
                  <p className="mt-1">No iPhone, os avisos só funcionam com o app instalado na Tela de Início:</p>
                  <GuiaInstalar className="mt-2" />
                </>
              )}
              {push.estado === "carregando" && <p className="mt-1">Verificando…</p>}
              {push.msg && push.estado !== "ligado" && <p className="mt-1 text-[#FF6B6B]" role="alert">{push.msg}</p>}
              {push.estado === "desligado" && (
                <details className="mt-2"><summary className="cursor-pointer font-semibold">Colocar o app como ícone no celular</summary><GuiaInstalar className="mt-2" /></details>
              )}
            </div>
          )}

          <div ref={corpoRef} className="mentor-painel-corpo mw-corpo" onScroll={aoRolar}>
            {data === null ? (
              <div className="space-y-2.5" data-testid="mentor-carregando" aria-busy>
                <div className="h-3 w-40 animate-pulse rounded bg-[#ECEDF0]" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-[#ECEDF0]" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-[#ECEDF0]" />
                <div className="mt-3 h-10 w-44 animate-pulse rounded-[10px] bg-[#ECEDF0]" />
                <span className="sr-only">Carregando as recomendações do Mentor…</span>
              </div>
            ) : data.state === "sessao" ? (
              <div className="mw-estado">
                <p className="mw-frase">Sua sessão expirou.</p>
                <p className="mt-1 text-[13px] text-[#64666D]">Entre novamente para ver as recomendações do seu Mentor.</p>
                <a href={`/entrar?next=${encodeURIComponent(pathname)}`} className="pc-botao mt-3">
                  Entrar
                </a>
              </div>
            ) : data.state === "erro" ? (
              <div role="alert" className="mw-estado">
                <p className="mw-frase">Não foi possível carregar o Mentor agora.</p>
                <button type="button" onClick={() => load(false)} className="pc-botao mt-3">
                  <RotateCcw className="h-4 w-4" aria-hidden /> Tentar de novo
                </button>
              </div>
            ) : (
              <>
                <section id="mentor-sec-plano" role="tabpanel" aria-labelledby="mentor-aba-plano" hidden={tab !== "plano"}>
                  <h3 className="mw-titulo">{tab === "plano" && <Viva texto={alvo ? nomeConcurso(alvo.contest).nome : "Qual é o seu alvo?"} de={44} ponto={!!alvo} />}</h3>
                  <MentorGoalPlan goal={goalOv ? goalOv.goal : (data.goal ?? null)} plan={goalOv ? goalOv.plan : (data.plan ?? null)} name={data.name} base={base} onNavigate={afterNav} onChange={(g, p) => setGoalOv({ goal: g, plan: p })} />
                  {edital}
                </section>
                <section id="mentor-sec-prioridades" role="tabpanel" aria-labelledby="mentor-aba-prioridades" hidden={tab !== "prioridades"}>
                  <h3 className="mw-titulo">{tab === "prioridades" && <Viva texto={semDados ? "Vamos começar" : nPrio > 0 ? `${nPrio} ${nPrio === 1 ? "prioridade" : "prioridades"}` : "Caminho livre"} de={44} />}</h3>
                  <p className="mw-ola" data-peca="">{data.name ? `Olá, ${data.name}. ` : ""}{semDados ? "Preciso do seu primeiro passo." : nPrio > 0 ? "Isto é o que mais importa agora." : "Nada atrasado por aqui."}</p>
                  <MentorPriorities
                    onVisibleChange={setChaves}
                    key={demo ? params.get("mentor") ?? "ok" : loadId}
                    result={chaves ? { ...data.result, all: data.result.all.filter((r) => !data.visible.some((v) => v.key === r.key && !chaves.includes(v.key))) } : data.result}
                    visible={chaves ? data.visible.filter((r) => chaves.includes(r.key)) : data.visible}
                    notices={noticesVis}
                    onClearNotices={(ids) => { const novo = [...new Set([...avisosLimpos, ...ids])]; setAvisosLimpos(novo); save(KEY_AVISOS_LIMPOS, novo.slice(-100)); dispensarConc(); }}
                    base={base}
                    demo={Boolean(demo)}
                    compact
                    onNavigate={afterNav}
                    onExpired={() => setData({ state: "sessao" })}
                  />
                </section>
                <section id="mentor-sec-equipe" role="tabpanel" aria-labelledby="mentor-aba-equipe" hidden={tab !== "equipe"}>
                  {tab === "equipe" && <EquipeChat tema="escuro" />}
                </section>
                <section id="mentor-sec-voz" role="tabpanel" aria-labelledby="mentor-aba-voz" hidden={tab !== "voz"} className="h-full min-h-0">
                  {tab === "voz" && (demo ? <VozView fase="pronto" left={110} limit={180} speaking={false} msg={null} level={() => SILENCE} base={base} onStart={() => {}} onStop={() => {}} palco /> : <MentorVoz base={base} palco />)}
                </section>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
