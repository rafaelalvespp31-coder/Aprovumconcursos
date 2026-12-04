"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { BookOpenText, Bell, ChartNoAxesCombined, ChevronDown, ChevronRight, Loader2, Trophy } from "lucide-react";
import { MentorVoz, type EstadoVoz, type ResultadoComando } from "@/components/mentor/mentor-voz";
import type { Comando } from "@/domain/mentor/navegacao";
import type { Bands } from "@/components/mentor/voz-orbe";
import { FundoAprovum } from "@/components/ui/fundo-aprovum";
import "@/components/ui/borda-viva.css";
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

export function HomeClara({ concursos = [], metas = {}, saudacaoNome, inicial, nomeLabel, sinoLigado, aoSino, aoAbrirFolha, toque, navegacao, falando, aoFalando }: Props) {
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
            <Link href="/painel" aria-current="page">Início</Link>
            <Link href="/desempenho">Desempenho</Link>
            <Link href="/trilhas">Aulas</Link>
            <Link href="/mentor">Mentor IA</Link>
            <button type="button" onClick={() => window.dispatchEvent(new Event("hc:mais"))}>Mais</button>
          </nav>
          <div className="hc-conta">
            <button type="button" className="hc-sino bv" data-ligado={sinoLigado ? "" : undefined} aria-label={sinoLigado ? "Notificações ativadas" : "Notificações"} aria-haspopup="dialog" onClick={aoSino}>
              <Bell aria-hidden />
            </button>
            <Link href="/perfil" className="hc-perfil bv" aria-label={`Perfil${nomeLabel ? ` de ${nomeLabel}` : ""}`}>
              <span className="hc-perfil-foto" aria-hidden>{inicial}</span>
              <ChevronDown aria-hidden />
            </Link>
          </div>
        </header>

        <MentorFaixa navegacao={navegacao} falando={falando} aoFalando={aoFalando} />

        <nav className="hc-cards" aria-label="Escolha por onde começar">
          {CARDS.map((c) => {
            const vitrine = c.id === "concursos" && concursos.length > 0;
            const corpo = (
              <>
                {vitrine && <RotorConcursos lista={concursos} />}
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
  const sub = aoVivo ? (e?.speaking ? "Mentor falando…" : "Mentor ouvindo…") : conectando ? "Conectando…" : aviso ?? "Pergunte, estude e evolua...";

  return (
    <section className="hc-mentor" aria-label="Mentor IA" data-estado={aoVivo ? "ao-vivo" : conectando ? "conectando" : "parado"} data-fala={mentorFalando ? "" : undefined}>
      {falando && <MentorVoz semTela autoStart boasVindas navegacao={navegacao} onEstado={estado} onLevel={(fn) => { nivelRef.current = fn; }} />}
      <span className="hc-robo" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- robô do Mentor (recorte da arte aprovada) */}
        <img src="/home/ref/robo.webp" alt="" width={564} height={340} decoding="async" fetchPriority="high" />
      </span>
      <div className="hc-mentor-pill bv">
        {aoVivo && <span className="hc-mentor-casca" aria-hidden />}
        <Frequencia nivel={nivelRef} vivo={aoVivo} />
        <div className="hc-mentor-txt">
          <span className="hc-mentor-nome"><b>Mentor IA</b><i className="hc-on" aria-hidden /></span>
          <span className={aoVivo ? "hc-mentor-sub sr" : "hc-mentor-sub"} role="status" aria-live="polite">{sub}</span>
        </div>
        <button type="button" className="hc-mic bv" aria-pressed={aoVivo} disabled={conectando} aria-label={aoVivo ? "Encerrar conversa por voz" : "Falar com o Mentor IA por voz"} onClick={alternar}>
          <span className="hc-mic-halo" aria-hidden />
          <span className="hc-mic-bola" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element -- orbe animado (WebP) em vermelho, no lugar do ícone de microfone */}
            <img className="hc-mic-orbe" src="/home/mentor-orbe.webp" alt="" width={200} height={200} decoding="async" />
            {conectando && <Loader2 className="hc-gira" />}
          </span>
        </button>
      </div>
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
    const N = 384; // pontos desenhados por quadro (a forma de onda real tem 1024 amostras)
    const alvo = new Float32Array(N); // forma de onda do quadro (-1..1)
    const exibe = new Float32Array(N); // o que aparece: segue o alvo com um leve amortecimento (suave, sem tremor)
    let pico = 0.12; // controle automático de ganho: voz baixa ou alta ocupa a mesma altura
    let ativo = 0; // 0 = linha de base, 1 = voz: a transição entre os dois é gradual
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
    const suavizar = (v: Float32Array) => { // média móvel de 9 pontos: tira o chiado agudo e deixa o traço limpo
      const t = Float32Array.from(v);
      for (let k = 0; k < v.length; k++) { let a = 0, n = 0; for (let j = -4; j <= 4; j++) { const q = t[k + j]; if (q !== undefined) { a += q; n++; } } v[k] = a / n; }
    };
    let fase = 0;
    const quadro = (ts: number) => {
      const emVoz = vivoRef.current;
      const b = emVoz ? nivel.current?.() : null;
      const osc = b?.osc;
      const vol = b?.vol ?? 0;
      ctx.clearRect(0, 0, w, h);
      const meio = h / 2;
      const g = ctx.createLinearGradient(0, 0, w, 0);
      if (!emVoz) {
        // em espera: três fios finíssimos que respiram na faixa vazia do card, entre o texto e a esfera
        fase = ts / 1000;
        const x0 = w * 0.42, x1 = w * 0.87, A = h * 0.1;
        g.addColorStop(0, "rgba(255,58,72,0)"); g.addColorStop(0.25, "rgba(255,58,72,1)"); g.addColorStop(0.75, "rgba(255,58,72,1)"); g.addColorStop(1, "rgba(255,58,72,0)");
        ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.75, dpr * 0.75);
        [[0.5, 1, 0, 3, 0.7], [0.28, 0.7, 1.7, 5, -1.1], [0.14, 0.5, 3.1, 8, 1.6]].forEach(([al, am, ph, fr, ve]) => {
          ctx.globalAlpha = al!;
          ctx.beginPath();
          for (let x = x0; x <= x1; x += 2) {
            const u = (x - x0) / (x1 - x0), env = Math.sin(Math.PI * u) ** 1.4;
            const y = meio + A * am! * env * (Math.sin(u * Math.PI * 2 * fr! + fase * (reduzido ? 0 : 0.9) * ve! + ph!) * 0.7 + Math.sin(u * Math.PI * 2 * (fr! * 2.3) - fase * (reduzido ? 0 : 0.6) + ph!) * 0.3);
            if (x === x0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
          }
          ctx.stroke();
        });
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(quadro);
        return;
      }
      if (osc && vol > 0) {
        // gatilho de osciloscópio: começa no cruzamento por zero em subida, para a onda ficar parada e legível
        const L = osc.length, janela = Math.min(L - 1, 760);
        let ini = 0;
        for (let i = 1; i < L - janela; i++) { if (osc[i - 1]! < 128 && osc[i]! >= 128) { ini = i; break; } }
        for (let k = 0; k < N; k++) {
          const f = ini + (k / (N - 1)) * janela, i0 = Math.floor(f), t = f - i0;
          alvo[k] = ((osc[i0]! * (1 - t) + osc[Math.min(L - 1, i0 + 1)]! * t) - 128) / 128;
        }
        suavizar(alvo);
        let mx = 0;
        for (let k = 0; k < N; k++) if (Math.abs(alvo[k]!) > mx) mx = Math.abs(alvo[k]!);
        pico += (Math.max(mx, 0.05) - pico) * (mx > pico ? 0.4 : 0.03);
      } else alvo.fill(0);
      ativo += ((osc && vol > 0 ? 1 : 0) - ativo) * 0.12;
      const ganho = Math.min(7, 0.82 / pico) * (reduzido ? 0.3 : 1);
      for (let k = 0; k < N; k++) exibe[k]! += (alvo[k]! * ganho - exibe[k]!) * 0.7;
      const esc = meio * 0.5;
      g.addColorStop(0, "rgba(255,58,72,0)"); g.addColorStop(0.12, "rgba(255,58,72,1)"); g.addColorStop(0.5, "rgba(255,214,218,1)"); g.addColorStop(0.88, "rgba(255,58,72,1)"); g.addColorStop(1, "rgba(255,58,72,0)");
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      // linha de base de um fio
      ctx.globalAlpha = 0.22 * (1 - ativo * 0.6); ctx.strokeStyle = g; ctx.lineWidth = Math.max(0.75, dpr * 0.75);
      ctx.beginPath(); ctx.moveTo(0, Math.round(meio) + 0.5); ctx.lineTo(w, Math.round(meio) + 0.5); ctx.stroke();
      const X = (k: number) => (k / (N - 1)) * w;
      // onda principal + dois ecos mais baixos e quase transparentes; a ponta de cada lado se afina
      const camadas: [number, number, number][] = [[1, Math.min(1, 0.3 + ativo), 0.8], [0.58, 0.26 * ativo, 0.7], [0.34, 0.14 * ativo, 0.7]];
      for (const [esc2, alfa, esp] of camadas) {
        ctx.globalAlpha = alfa; ctx.lineWidth = Math.max(0.7, dpr * esp);
        const Y = (k: number) => { const aba = Math.sin((Math.PI * k) / (N - 1)) ** 0.7; return meio - Math.max(-1.1, Math.min(1.1, exibe[k]!)) * esc * esc2 * aba; };
        ctx.beginPath(); ctx.moveTo(X(0), Y(0));
        for (let k = 1; k < N - 1; k++) ctx.quadraticCurveTo(X(k), Y(k), (X(k) + X(k + 1)) / 2, (Y(k) + Y(k + 1)) / 2);
        ctx.lineTo(X(N - 1), Y(N - 1));
        ctx.stroke();
      }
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
