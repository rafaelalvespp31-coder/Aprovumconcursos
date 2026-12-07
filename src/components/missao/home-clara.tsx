"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { BookOpenText, Bell, ChartNoAxesCombined, ChevronDown, ChevronRight, House, LayoutGrid, Loader2, Sparkles, Trophy } from "lucide-react";
import dynamic from "next/dynamic";
import { MentorVoz, type EstadoVoz, type ResultadoComando } from "@/components/mentor/mentor-voz";
import type { Comando } from "@/domain/mentor/navegacao";
import type { Bands } from "@/components/mentor/voz-orbe";
import { FundoAprovum } from "@/components/ui/fundo-aprovum";
import "@/components/ui/borda-viva.css";
import "@fontsource/oxanium/latin-500.css";
import "@fontsource/oxanium/latin-700.css";
import "@fontsource/oxanium/latin-800.css";
import "./home-clara.css";

type Folha = "concursos" | "materias";

const AVISO: Partial<Record<EstadoVoz["fase"], string>> = {
  plano: "Mentor por voz: planos pagos",
  esgotado: "Seus 3 minutos de hoje acabaram",
  indisponivel: "Voz indisponível agora",
};

/** Os três acessos principais da home (referência aprovada). */
const CARDS = [
  { id: "concursos", titulo: "Concursos", texto: "Explore os concursos e acesse os editais.", Icone: Trophy, arte: "concursos", href: "/concursos" },
  { id: "materias", titulo: "Matérias", texto: "Estude por disciplina e tópico.", Icone: BookOpenText, arte: "materias", folha: "materias" as Folha },
  { id: "estudo", titulo: "Meu Estudo", texto: "Acompanhe seu desempenho e metas.", Icone: ChartNoAxesCombined, arte: "estudo", href: "/trilhas" },
] as const;

/** Concurso catalogado (só o que a vitrine precisa). */
export interface ConcursoVitrine { id: string; nome: string; uf: string | null; vagas: number | null; imagem: string }

interface Props {
  concursos?: ConcursoVitrine[];
  /** Matérias do catálogo (slugs): o card Matérias alterna o fundo entre as que têm arte. */
  materias?: string[];
  metas?: Record<string, { chips: string[]; progresso?: number }>;
  saudacaoNome: string;
  inicial: string;
  nomeLabel: string | null;
  sinoLigado: boolean;
  aoSino: () => void;
  aoAbrirFolha: (qual: Folha, el: HTMLElement) => void;
  toque: string | null;
  navegacao: (c: Comando) => Promise<ResultadoComando>;
  falando: boolean;
  aoFalando: (v: boolean) => void;
}

/** Inclinação 3D e brilho que seguem o dedo/mouse sobre o card (só muda variáveis CSS; sem re-render). */
function inclinar(e: PE<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  el.style.setProperty("--ry", `${((x - 0.5) * 7).toFixed(2)}deg`);
  el.style.setProperty("--rx", `${((0.5 - y) * 5).toFixed(2)}deg`);
  el.style.setProperty("--gx", `${(x * 100).toFixed(1)}%`);
  el.style.setProperty("--gy", `${(y * 100).toFixed(1)}%`);
  el.style.setProperty("--px", ((x - 0.5) * 2).toFixed(3));
  el.style.setProperty("--py", ((y - 0.5) * 2).toFixed(3));
  el.dataset.inclina = "";
}
/** Onda vermelha que nasce no ponto tocado do card. */
function onda(e: PE<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const o = document.createElement("span");
  o.className = "hc-rip";
  o.style.left = `${e.clientX - r.left}px`;
  o.style.top = `${e.clientY - r.top}px`;
  o.addEventListener("animationend", () => o.remove());
  el.appendChild(o);
}
function soltar(e: PE<HTMLElement>) {
  const el = e.currentTarget;
  el.style.removeProperty("--ry"); el.style.removeProperty("--rx"); el.style.removeProperty("--px"); el.style.removeProperty("--py");
  delete el.dataset.inclina;
}

/** Fundo do card Concursos: alterna (fade + zoom lento) entre os concursos catalogados, com legenda e indicadores. */
function RotorConcursos({ lista }: { lista: ConcursoVitrine[] }) {
  const [i, setI] = useState(0);
  const pausa = useRef(false);
  useEffect(() => {
    if (lista.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => { if (!pausa.current && !document.hidden && !document.documentElement.hasAttribute("data-mentor-voz")) setI((v) => (v + 1) % lista.length); }, 4600);
    return () => window.clearInterval(t);
  }, [lista.length]);
  const atual = lista[i] ?? lista[0]!;
  return (
    <span className="hc-rot" aria-hidden onPointerEnter={() => { pausa.current = true; }} onPointerLeave={() => { pausa.current = false; }}>
      {lista.map((c, k) => (
        // eslint-disable-next-line @next/next/no-img-element -- capas dos concursos catalogados (URLs do cadastro)
        <img key={c.id} src={c.imagem} alt="" className={k === i ? "on" : undefined} loading={k === 0 ? "eager" : "lazy"} decoding="async" />
      ))}
      <span className="hc-rot-leg" key={atual.id}><b>{atual.nome}</b><i>{[atual.uf, atual.vagas ? `${atual.vagas.toLocaleString("pt-BR")} vagas` : null].filter(Boolean).join(" · ")}</i></span>
      {lista.length > 1 && <span className="hc-rot-pts">{lista.slice(0, 8).map((c, k) => <u key={c.id} className={k === i % 8 ? "on" : undefined} />)}</span>}
    </span>
  );
}

/** Artes das matérias (sem os anéis de progresso) para o fundo do card Matérias; ordem de exibição. */
const CaveiraLuz = dynamic(() => import("./caveira-luz"), { ssr: false });
const CaveiraDescida = dynamic(() => import("./caveira-descida"), { ssr: false });
const ARTE_MATERIA = ["matematica", "informatica", "lingua_portuguesa", "geopolitica", "raciocinio_logico", "etica_e_cidadania"] as const;
const NOME_MATERIA: Record<string, string> = { matematica: "Matemática", informatica: "Informática", lingua_portuguesa: "Língua Portuguesa", geopolitica: "Geopolítica", raciocinio_logico: "Raciocínio Lógico", etica_e_cidadania: "Ética e Cidadania" };
/** Fundo do card Matérias: alterna (fade + zoom lento) entre as artes das matérias, com indicadores, como o card Concursos. */
function RotorMaterias({ slugs }: { slugs: string[] }) {
  const lista = ["", ...ARTE_MATERIA.filter((s) => slugs.includes(s))]; // "" = pilha de livros (arte original)
  const [i, setI] = useState(0);
  const pausa = useRef(false);
  useEffect(() => {
    if (lista.length < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => { if (!pausa.current && !document.hidden && !document.documentElement.hasAttribute("data-mentor-voz")) setI((v) => (v + 1) % lista.length); }, 4600);
    return () => window.clearInterval(t);
  }, [lista.length]);
  return (
    <span className="hc-rot hc-rot-mat" aria-hidden onPointerEnter={() => { pausa.current = true; }} onPointerLeave={() => { pausa.current = false; }}>
      {lista.map((s, k) => (
        // eslint-disable-next-line @next/next/no-img-element -- artes das matérias (WebP em public/home/materias)
        <img key={s || "livros"} src={s ? `/home/materias/${s}.webp` : "/home/ref/materias.webp"} alt="" className={k === i ? "on" : undefined} loading={k === 0 ? "eager" : "lazy"} decoding="async" />
      ))}
      <span className="hc-rot-leg" key={lista[i] || "livros"}><b>{lista[i] ? NOME_MATERIA[lista[i]!] : "Todas as matérias"}</b></span>
      {lista.length > 1 && <span className="hc-rot-pts">{lista.map((s, k) => <u key={s || "livros"} className={k === i ? "on" : undefined} />)}</span>}
    </span>
  );
}

/** Home clara (branco / branco-gelo): cabeçalho, faixa do Mentor IA com robô, três cards e menu inferior. */
/** Foco de luz que segue o dedo/mouse e posição normalizada (−1 a 1) para o robô e as camadas acompanharem. */
function luz(e: PE<HTMLElement>) {
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  el.style.setProperty("--lx", `${e.clientX - r.left}px`);
  el.style.setProperty("--ly", `${e.clientY - r.top}px`);
  el.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
  el.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
  el.dataset.luz = "";
}
type PedeGiro = { requestPermission?: () => Promise<string> };
/** iOS só libera o giroscópio depois de um toque do aluno; no Android ele já vem liberado. */
function pedirGiro() {
  const D = typeof DeviceOrientationEvent !== "undefined" ? (DeviceOrientationEvent as unknown as PedeGiro) : null;
  if (D?.requestPermission && !(window as unknown as { __giro?: boolean }).__giro) {
    (window as unknown as { __giro?: boolean }).__giro = true;
    D.requestPermission().catch(() => {});
  }
}
/** Profundidade pelo giroscópio: inclinar o celular move as camadas (cards, fundo pontilhado, robô). */
function useGiro(raiz: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = raiz.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const aoGirar = (e: DeviceOrientationEvent) => {
      if (document.documentElement.hasAttribute("data-mentor-voz")) return;
      if (e.gamma == null || e.beta == null) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        el.style.setProperty("--dx", Math.max(-1, Math.min(1, e.gamma! / 25)).toFixed(3));
        el.style.setProperty("--dy", Math.max(-1, Math.min(1, (e.beta! - 50) / 25)).toFixed(3));
      });
    };
    window.addEventListener("deviceorientation", aoGirar);
    return () => { window.removeEventListener("deviceorientation", aoGirar); cancelAnimationFrame(raf); };
  }, [raiz]);
}

function useSaudacao() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => { const h = new Date().getHours(); queueMicrotask(() => setT(h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite")); }, []);
  return t;
}

export function HomeClara({ concursos = [], materias = [], metas = {}, saudacaoNome, inicial, nomeLabel, sinoLigado, aoSino, aoAbrirFolha, toque, navegacao, falando, aoFalando }: Props) {
  const saudacao = useSaudacao();
  const raiz = useRef<HTMLDivElement>(null);
  useGiro(raiz);
  // modo voz: enquanto o Mentor conversa, as animações decorativas da página ficam paradas (CSS em [data-mentor-voz]) para a voz e a onda correrem lisas
  useEffect(() => {
    const h = document.documentElement;
    if (falando) h.setAttribute("data-mentor-voz", ""); else h.removeAttribute("data-mentor-voz");
    return () => h.removeAttribute("data-mentor-voz");
  }, [falando]);
  return (
    <div className="hc" data-testid="home-clara" ref={raiz} onPointerMove={luz} onPointerDown={pedirGiro}>
      <div className="hc-fundo" aria-hidden />
      <FundoAprovum />
      <span className="hc-luz" aria-hidden />
      <div className="hc-col">
        <header className="hc-topo">
          <Link href="/painel" className="hc-logo" aria-label="APROVUM — início">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo oficial para fundo claro */}
            <img src="/images/aprovum-logo-novo.png" alt="APROVUM Concursos" width={1000} height={542} decoding="async" fetchPriority="high" />
          </Link>
          <span className="hc-div" aria-hidden />
          <div className="hc-ola">
            {saudacao && <small className="hc-kicker">{saudacao}</small>}
            <h1>Olá, <em>{saudacaoNome}!</em></h1>
            <p>Sua jornada continua...</p>
          </div>
          <nav className="hc-nav-desk" aria-label="Menu principal">
            <Link href="/painel" aria-current="page"><House aria-hidden />Início</Link>
            <Link href="/desempenho"><ChartNoAxesCombined aria-hidden />Desempenho</Link>
            <Link href="/trilhas"><BookOpenText aria-hidden />Aulas</Link>
            <Link href="/mentor"><Sparkles aria-hidden />Mentor IA</Link>
            <button type="button" onClick={() => window.dispatchEvent(new Event("hc:mais"))}><LayoutGrid aria-hidden />Mais</button>
          </nav>
          <div className="hc-conta">
            <button type="button" className="hc-sino bv" data-ligado={sinoLigado ? "" : undefined} aria-label={sinoLigado ? "Notificações ativadas" : "Notificações"} aria-haspopup="dialog" onClick={aoSino}>
              <Bell aria-hidden />
            </button>
            <Link href="/perfil" className="hc-perfil bv" aria-label={`Perfil${nomeLabel ? ` de ${nomeLabel}` : ""}`}>
              <span className="hc-perfil-foto" aria-hidden>{inicial}</span>
              <span className="hc-perfil-txt"><b>{saudacaoNome}</b><small>Ver perfil</small></span>
              <ChevronDown aria-hidden />
            </Link>
          </div>
        </header>

        <MentorFaixa navegacao={navegacao} falando={falando} aoFalando={aoFalando} />
        <CaveiraDescida />

        <nav className="hc-cards" aria-label="Escolha por onde começar">
          {CARDS.map((c) => {
            const vitrine = (c.id === "concursos" && concursos.length > 0) || (c.id === "materias" && materias.length > 0);
            const corpo = (
              <>
                {vitrine && (c.id === "materias" ? <RotorMaterias slugs={materias} /> : <RotorConcursos lista={concursos} />)}
                <span className="hc-card-num" aria-hidden>{`0${CARDS.indexOf(c) + 1}`}</span>
                <span className="hc-card-glare" aria-hidden />
                <span className="hc-card-arte" aria-hidden data-oculta={vitrine ? "" : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- arte do card (WebP em public/home/ref) */}
                  <img src={`/home/ref/${c.arte}.webp`} alt="" width={652} height={680} loading="eager" decoding="async" />
                </span>
                <span className="hc-card-corpo">
                  <span className="hc-card-ico" aria-hidden><c.Icone /></span>
                  <span className="hc-card-titulo">{c.titulo}</span>
                  <span className="hc-card-desc">{c.texto}</span>
                  {(metas[c.id]?.chips.length ?? 0) > 0 && (
                    <span className="hc-card-meta">
                      {metas[c.id]!.chips.map((t) => <span key={t} className="hc-chip">{t}</span>)}
                    </span>
                  )}
                  {metas[c.id]?.progresso != null && <span className="hc-prog" aria-hidden><i style={{ width: `${Math.min(100, Math.max(0, metas[c.id]!.progresso!))}%` }} /></span>}
                </span>
                <span className="hc-card-seta" aria-hidden><ChevronRight /></span>
              </>
            );
            return "folha" in c ? (
              <button key={c.id} type="button" className="hc-card bv" style={{ "--i": CARDS.indexOf(c) } as React.CSSProperties} onPointerMove={inclinar} onPointerDown={onda} onPointerLeave={soltar} onPointerCancel={soltar} data-card={c.id} data-toca={toque === c.id ? "" : undefined} aria-label={`${c.titulo}. ${c.texto}`} onClick={(e) => aoAbrirFolha(c.folha, e.currentTarget)}>{corpo}</button>
            ) : (
              <Link key={c.id} href={c.href} className="hc-card bv" style={{ "--i": CARDS.indexOf(c) } as React.CSSProperties} onPointerMove={inclinar} onPointerDown={onda} onPointerLeave={soltar} onPointerCancel={soltar} data-card={c.id} aria-label={`${c.titulo}. ${c.texto}`}>{corpo}</Link>
            );
          })}
        </nav>

        <Rodape />
      </div>
    </div>
  );
}

/** Faixa do Mentor IA: robô apoiado na borda, botão de voz bem visível e acesso à conversa por texto. */
function MentorFaixa({ navegacao, falando, aoFalando }: { navegacao: Props["navegacao"]; falando: boolean; aoFalando: (v: boolean) => void }) {
  const [e, setE] = useState<EstadoVoz | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const nivelRef = useRef<(() => Bands) | null>(null);
  const fase = falando ? e?.fase ?? "carregando" : "pronto";
  const aoVivo = fase === "ao-vivo";
  const conectando = falando && (fase === "carregando" || fase === "conectando");
  const mentorFalando = aoVivo && !!e?.speaking;

  const estado = (x: EstadoVoz) => {
    setE(x);
    // plano gratuito, saldo esgotado ou falha: a sessão não abre, então o botão volta a ficar livre
    if (x.fase === "plano" || x.fase === "esgotado" || x.fase === "indisponivel" || x.fase === "erro" || x.fase === "encerrada") {
      setAviso(x.msg ?? AVISO[x.fase] ?? null);
      queueMicrotask(() => aoFalando(false));
    }
  };
  const alternar = () => {
    if (falando) { aoFalando(false); return; }
    setE(null);
    setAviso(null);
    aoFalando(true);
  };
  // Esfera: o nível real do áudio (voz do Mentor falando, microfone ouvindo) vira a variável --nv (0..1) que escala, acende e pulsa a esfera
  const micRef = useRef<HTMLElement>(null);
  const flagsRef = useRef({ aoVivo: false, falando: false });
  useEffect(() => { flagsRef.current = { aoVivo, falando: mentorFalando }; }, [aoVivo, mentorFalando]);
  useEffect(() => {
    const el = micRef.current;
    if (!el) return;
    const reduz = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, env = 0;
    const laco = () => {
      const { aoVivo: vivo, falando: fala } = flagsRef.current;
      let alvo = 0;
      const b = vivo ? nivelRef.current?.() : null;
      if (b) alvo = fala ? Math.min(1, (b.me ?? b.vol ?? 0) * 1.7) : Math.min(1, (b.mic ?? 0) * 0.9);
      env += (alvo - env) * (alvo > env ? 0.5 : 0.09);
      el.style.setProperty("--nv", (reduz ? env * 0.3 : env).toFixed(3));
      raf = requestAnimationFrame(laco);
    };
    raf = requestAnimationFrame(laco);
    return () => cancelAnimationFrame(raf);
  }, []);
  // interação: o ponteiro move a luz do painel e a inclinação; tocar no robô ou no painel abre a conversa por voz
  const mover = (ev: PE<HTMLElement>) => {
    const el = ev.currentTarget, r = el.getBoundingClientRect();
    el.style.setProperty("--mpx", ((ev.clientX - r.left) / r.width).toFixed(3));
    el.style.setProperty("--mpy", ((ev.clientY - r.top) / r.height).toFixed(3));
  };
  const sair = (ev: PE<HTMLElement>) => { ev.currentTarget.style.removeProperty("--mpx"); ev.currentTarget.style.removeProperty("--mpy"); };
  const aoClicar = (ev: React.MouseEvent<HTMLElement>) => {
    const t = ev.target as HTMLElement;
    if (t.closest(".hc-mic")) return;
    const el = micRef.current;
    if (el) { el.removeAttribute("data-toque"); void el.offsetWidth; el.setAttribute("data-toque", ""); window.setTimeout(() => el.removeAttribute("data-toque"), 800); }
    if (!falando && t.closest(".hc-robo, .hc-mentor-pill")) alternar();
  };
  const sub = aoVivo ? (e?.speaking ? "Mentor falando…" : "Mentor ouvindo…") : conectando ? "Conectando…" : aviso ?? "Pergunte, estude e evolua...";

  return (
    <section className="hc-mentor" ref={micRef} onPointerMove={mover} onPointerLeave={sair} onClick={aoClicar} aria-label="Mentor IA" data-estado={aoVivo ? "ao-vivo" : conectando ? "conectando" : "parado"} data-fala={mentorFalando ? "" : undefined}>
      {falando && <MentorVoz semTela autoStart boasVindas navegacao={navegacao} onEstado={estado} onLevel={(fn) => { nivelRef.current = fn; }} />}
      <span className="hc-robo" aria-hidden>
        <span className="hc-robo-fig">
          {/* Caveira Operacional (arte aprovada, corpo inteiro com fundo transparente) + olhos e lanterna em camadas animadas por CSS */}
          {/* eslint-disable-next-line @next/next/no-img-element -- arte do personagem */}
          <img className="hc-cav-corpo" src="/home/caveira-op/corpo-completo.webp" alt="" width={560} height={1198} decoding="async" fetchPriority="high" draggable={false} />
          <i className="hc-cav-lanterna" />
          <i className="hc-cav-hit" />
          {/* eslint-disable-next-line @next/next/no-img-element -- brilho dos olhos */}
          <img className="hc-cav-olho hc-cav-e" src="/home/caveira-op/olho-esq.webp" alt="" width={116} height={74} decoding="async" draggable={false} />
          {/* eslint-disable-next-line @next/next/no-img-element -- brilho dos olhos */}
          <img className="hc-cav-olho hc-cav-d" src="/home/caveira-op/olho-dir.webp" alt="" width={112} height={74} decoding="async" draggable={false} />
        </span>
      </span>
      <div className="hc-mentor-pill bv">
        <span className="hc-chrome" aria-hidden>
          <i className="hc-ch-bisel" /><i className="hc-ch-painel" /><i className="hc-ch-placa" />
          <i className="hc-ch-neon n1" /><i className="hc-ch-neon n2" /><i className="hc-ch-neon n3" />
          <i className="hc-ch-varre" />
        </span>
        {aoVivo && <span className="hc-mentor-casca" aria-hidden />}
        <Frequencia nivel={nivelRef} vivo={aoVivo} />
        <div className="hc-mentor-txt">
          <span className="hc-mentor-nome"><b>Mentor IA</b><i className="hc-on" aria-hidden /></span>
          <span className={aoVivo ? "hc-mentor-sub sr" : "hc-mentor-sub"} role="status" aria-live="polite">{sub}</span>
          <span className="hc-mentor-cta" aria-hidden>{aoVivo ? "Encerrar conversa" : conectando ? "Conectando…" : "Falar com o Mentor"}</span>
        </div>
        <button type="button" className="hc-mic bv" aria-pressed={aoVivo} disabled={conectando} aria-label={aoVivo ? "Encerrar conversa por voz" : "Falar com o Mentor IA por voz"} onClick={alternar}>
          <span className="hc-mic-halo" aria-hidden />
          <span className="hc-mic-bola" aria-hidden>
            <span className="hc-esf-onda" />
            <span className="hc-esf-onda hc-esf-onda2" />
            <span className="hc-esf">
              {/* eslint-disable-next-line @next/next/no-img-element -- esfera do Mentor (recorte da arte aprovada, fundo transparente) */}
              <img className="hc-esf-img" src="/home/mentor-esfera-v2.webp" alt="" width={560} height={560} decoding="async" />
              {/* eslint-disable-next-line @next/next/no-img-element -- logo fixa no centro da esfera giratória */}
              <img className="hc-esf-logo" src="/home/mentor-logo.webp" alt="" width={394} height={229} decoding="async" />
              <span className="hc-esf-brilho" /><span className="hc-esf-vidro" /><span className="hc-esf-espelho" />
            </span>
            {conectando && <Loader2 className="hc-gira" />}
          </span>
        </button>
      </div>
      <CaveiraLuz />
    </section>
  );
}

/**
 * Traçado de "frequência cardíaca" com a onda REAL da voz do Mentor (AnalyserNode, domínio do tempo): a linha nasce na esfera e rola de
 * ponta a ponta do card. Sem fala, fica a linha de base reta; quando ele fala, a onda sobe e desce junto com o áudio.
 */
export function Frequencia({ nivel, vivo = true }: { nivel: React.RefObject<(() => Bands) | null>; vivo?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const vivoRef = useRef(vivo);
  useEffect(() => { vivoRef.current = vivo; }, [vivo]);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    let pico = 0.12; // controle automático de ganho: voz baixa ou alta chega na mesma altura
    let ativo = 0; // 0 = em espera, 1 = voz no máximo: a transição é gradual
    let raf = 0;
    let w = 1, h = 1;
    const ajustar = () => {
      const r = cv.getBoundingClientRect();
      w = cv.width = Math.max(1, Math.round(r.width * dpr)); h = cv.height = Math.max(1, Math.round(r.height * dpr));
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(cv);
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let fase = 0, ultimoTs = 0;
    const quadro = (ts: number) => {
      const emVoz = vivoRef.current;
      const b = emVoz ? nivel.current?.() : null;
      const osc = b?.osc;
      const vol = b?.vol ?? 0;
      ctx.clearRect(0, 0, w, h);
      const meio = h / 2;
      // nível da voz (0..1) a partir da onda real, com controle automático de ganho; em espera fica em 0
      let alvoN = 0;
      if (emVoz && osc && vol > 0) {
        let q = 0;
        for (let i = 0; i < osc.length; i++) { const v = (osc[i]! - 128) / 128; q += v * v; }
        const rms = Math.sqrt(q / osc.length);
        pico += (Math.max(rms, 0.02) - pico) * (rms > pico ? 0.35 : 0.02);
        alvoN = Math.min(1, rms / Math.max(pico, 0.04));
      }
      ativo += (alvoN - ativo) * (alvoN > ativo ? 0.35 : 0.12);
      const lv = reduzido ? ativo * 0.3 : ativo;
      const dt = Math.min(0.05, ultimoTs ? (ts - ultimoTs) / 1000 : 0.016); ultimoTs = ts;
      fase += (reduzido ? 0 : dt) * (0.9 + lv * 5);
      // desenho nítido: traço de osciloscópio com passo de 1 pixel físico, brilho neon por camadas e bordas que se dissolvem; falando, a onda REAL do áudio entra no traço
      const x0 = 0, x1 = w, A = h * 0.2 * (1 + lv * 1.6), passo = Math.max(1, Math.round(dpr)), lim = h * 0.38;
      const N = osc ? osc.length : 0;
      const real = (u: number) => {
        if (!N || lv < 0.03) return 0;
        const f = u * (N - 1), i = Math.floor(f), t = f - i;
        const a0 = ((osc![i]! - 128) / 128), a1 = ((osc![Math.min(N - 1, i + 1)]! - 128) / 128);
        return (a0 + (a1 - a0) * t) / Math.max(pico * 2.2, 0.06);
      };
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgba(255,70,84,0)"); g.addColorStop(0.1, "rgba(255,70,84,1)"); g.addColorStop(0.5, "rgba(255,168,174,1)"); g.addColorStop(0.9, "rgba(255,70,84,1)"); g.addColorStop(1, "rgba(255,70,84,0)");
      const ng = ctx.createLinearGradient(0, 0, w, 0);
      ng.addColorStop(0, "rgba(255,255,255,0)"); ng.addColorStop(0.12, "rgba(255,236,238,0.95)"); ng.addColorStop(0.5, "rgba(255,255,255,1)"); ng.addColorStop(0.88, "rgba(255,236,238,0.95)"); ng.addColorStop(1, "rgba(255,255,255,0)");
      ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.globalCompositeOperation = "lighter";
      const camadas: [number, number, number, number, number, number][] = [[1, 1, 0, 3, 0.7, 1], [0.5, 0.7, 1.7, 5, -1.1, 0.7], [0.28, 0.5, 3.1, 8, 1.6, 0.55]];
      camadas.forEach(([al, am, ph, fr, ve, lw], k) => {
        const trilha = (pass: number) => {
          ctx.beginPath();
          for (let x = x0; x <= x1; x += passo) {
            const u = (x - x0) / (x1 - x0), env = 0.4 + 0.6 * Math.sin(Math.PI * u) ** 1.1;
            const sint = Math.sin(u * Math.PI * 2 * fr + fase * ve + ph) * 0.7 + Math.sin(u * Math.PI * 2 * fr * 2.3 - fase * 0.6 + ph) * 0.3;
            const bruto = A * am * env * (sint * (1 - Math.min(0.75, lv * 0.75 * (k === 0 ? 1 : 0.4))) + (k === 0 ? real(u) * lv * 1.4 : 0)) + pass * 0;
            const y = meio + lim * Math.tanh(bruto / lim); // limite suave: a onda nunca encosta nas bordas do miolo
            if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        };
        // 1) halo largo e suave  2) corpo vermelho  3) núcleo quente e fino (só na linha principal)
        ctx.strokeStyle = g; ctx.shadowColor = "rgba(255,40,56,0.95)";
        ctx.globalAlpha = Math.min(1, al * 0.35 * (1 + lv)); ctx.lineWidth = dpr * 5 * lw; ctx.shadowBlur = dpr * 14; trilha(0);
        ctx.globalAlpha = Math.min(1, al * (0.8 + lv * 0.2)); ctx.lineWidth = dpr * 1.7 * lw; ctx.shadowBlur = dpr * 6; trilha(1);
        if (k === 0) { ctx.strokeStyle = ng; ctx.shadowBlur = 0; ctx.globalAlpha = 0.9; ctx.lineWidth = dpr * 0.9; trilha(2); }
      });
      ctx.shadowBlur = 0; ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [nivel]);
  return <canvas ref={ref} className="hc-freq" aria-hidden />;
}

/** Fecho da página: marca, lema e links legais. */
function Rodape() {
  return (
    <footer className="hc-rodape">
      <span className="hc-rodape-fio" aria-hidden />
      {/* eslint-disable-next-line @next/next/no-img-element -- logo oficial para fundo claro */}
      <img src="/images/aprovum-logo-novo.png" alt="APROVUM Concursos" width={1000} height={542} loading="lazy" decoding="async" />
      <p><em>Disciplina</em> hoje, <em>resultado</em> amanhã.</p>
      <nav aria-label="Links legais"><Link href="/termos">Termos</Link><Link href="/privacidade">Privacidade</Link><Link href="/cookies">Cookies</Link><Link href="/reembolso">Reembolso</Link></nav>
    </footer>
  );
}
