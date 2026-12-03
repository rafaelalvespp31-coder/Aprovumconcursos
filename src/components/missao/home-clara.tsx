"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type PointerEvent as PE } from "react";
import { BookOpenText, Bell, ChartNoAxesCombined, ChevronDown, ChevronRight, Loader2, Trophy } from "lucide-react";
import { MentorVoz, type EstadoVoz, type ResultadoComando } from "@/components/mentor/mentor-voz";
import type { Comando } from "@/domain/mentor/navegacao";
import type { Bands } from "@/components/mentor/voz-orbe";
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
  { id: "concursos", titulo: "Concursos", texto: "Explore os concursos e acesse os editais.", Icone: Trophy, arte: "concursos", folha: "concursos" as Folha },
  { id: "materias", titulo: "Matérias", texto: "Estude por disciplina e tópico.", Icone: BookOpenText, arte: "materias", folha: "materias" as Folha },
  { id: "estudo", titulo: "Meu Estudo", texto: "Acompanhe seu desempenho e metas.", Icone: ChartNoAxesCombined, arte: "estudo", href: "/trilhas" },
] as const;

/** Concurso catalogado (só o que a vitrine precisa). */
export interface ConcursoVitrine { id: string; nome: string; uf: string | null; vagas: number | null; imagem: string }

interface Props {
  concursos?: ConcursoVitrine[];
  metas?: Record<string, { chips: string[]; progresso?: number }>;
  indicadores?: { horas: number; questoes: number; aproveitamento: number | null; concluido: number } | null;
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
    const t = window.setInterval(() => { if (!pausa.current && !document.hidden) setI((v) => (v + 1) % lista.length); }, 4600);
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
function useSaudacao() {
  const [t, setT] = useState<string | null>(null);
  useEffect(() => { const h = new Date().getHours(); queueMicrotask(() => setT(h < 5 ? "Boa madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite")); }, []);
  return t;
}

export function HomeClara({ concursos = [], metas = {}, indicadores = null, saudacaoNome, inicial, nomeLabel, sinoLigado, aoSino, aoAbrirFolha, toque, navegacao, falando, aoFalando }: Props) {
  const saudacao = useSaudacao();
  return (
    <div className="hc" data-testid="home-clara">
      <div className="hc-fundo" aria-hidden />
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

        {indicadores && <Resumo ind={indicadores} />}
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
        {aoVivo && <Frequencia nivel={nivelRef} />}
        <div className="hc-mentor-txt">
          <span className="hc-mentor-nome"><b>Mentor IA</b><i className="hc-on" aria-hidden /></span>
          <span className={aoVivo ? "hc-mentor-sub sr" : "hc-mentor-sub"} role="status" aria-live="polite">{sub}</span>
        </div>
        <Link href="/mentor" className="hc-mentor-seta bv" aria-label="Conversar com o Mentor IA por texto"><ChevronRight aria-hidden /></Link>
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
export function Frequencia({ nivel }: { nivel: React.RefObject<(() => Bands) | null> }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const PX = 3.2 * dpr; // largura de cada ponto do traçado
    let pontos: number[] = [];
    let raf = 0;
    let suave = 0; // filtro passa-baixa: tira o chiado e deixa a onda fluida, sem perder a forma real da voz
    let env = 0; // envelope do volume (sobe rápido, desce devagar) para a amplitude respirar
    const ajustar = () => {
      const r = cv.getBoundingClientRect();
      cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
      pontos = new Array<number>(Math.ceil(cv.width / PX) + 3).fill(0);
    };
    ajustar();
    const ro = new ResizeObserver(ajustar);
    ro.observe(cv);
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const quadro = () => {
      const b = nivel.current?.();
      const onda = b?.onda;
      const vol = b?.vol ?? 0;
      env += (vol - env) * (vol > env ? 0.35 : 0.06);
      // 2 pontos reais por quadro, filtrados
      for (const k of [1, 5]) {
        const v = onda ? onda[k]! : 0;
        suave += (v - suave) * 0.32;
        pontos.push(suave * (reduzido ? 0.25 : 1) * (0.55 + 0.45 * Math.min(1, env * 2.2)));
        pontos.shift();
      }
      const w = cv.width, h = cv.height, meio = h / 2, esc = meio * 0.8;
      ctx.clearRect(0, 0, w, h);
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      const X = (i: number) => w - (pontos.length - 1 - i) * PX;
      const Y = (i: number) => meio - pontos[i]! * esc;
      ctx.beginPath();
      ctx.moveTo(X(0), Y(0));
      for (let i = 1; i < pontos.length - 1; i++) ctx.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
      ctx.lineTo(X(pontos.length - 1), Y(pontos.length - 1));
      const g = ctx.createLinearGradient(0, 0, w, 0);
      g.addColorStop(0, "rgba(255,58,72,0)"); g.addColorStop(0.25, "rgba(255,58,72,0.55)"); g.addColorStop(0.7, "rgba(255,70,84,0.95)"); g.addColorStop(1, "#ff2a38");
      ctx.strokeStyle = g; ctx.lineWidth = 2.2 * dpr;
      ctx.shadowColor = "rgba(255,30,45,0.95)"; ctx.shadowBlur = 10 * dpr;
      ctx.stroke();
      raf = requestAnimationFrame(quadro);
    };
    raf = requestAnimationFrame(quadro);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [nivel]);
  return <canvas ref={ref} className="hc-freq" aria-hidden />;
}

/** Número que sobe até o valor quando entra na tela. */
function useContar(alvo: number, dec = 0) {
  const ref = useRef<HTMLElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduzido = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduzido) { queueMicrotask(() => setV(alvo)); return; }
    let raf = 0;
    const io = new IntersectionObserver(([en]) => {
      if (!en?.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const passo = (t: number) => { const k = Math.min(1, (t - t0) / 1100); setV(alvo * (1 - Math.pow(1 - k, 3))); if (k < 1) raf = requestAnimationFrame(passo); };
      raf = requestAnimationFrame(passo);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [alvo]);
  return { ref, texto: v.toLocaleString("pt-BR", { minimumFractionDigits: dec, maximumFractionDigits: dec }) };
}

function Tile({ rotulo, valor, dec = 0, sufixo = "", anel }: { rotulo: string; valor: number; dec?: number; sufixo?: string; anel?: number }) {
  const { ref, texto } = useContar(valor, dec);
  return (
    <div className="hc-tile bv" ref={ref as React.RefObject<HTMLDivElement>}>
      <span className="hc-tile-rot">{rotulo}</span>
      <b className="hc-tile-num">{texto}<small>{sufixo}</small></b>
      {anel != null ? (
        <svg className="hc-tile-anel" viewBox="0 0 36 36" aria-hidden><circle cx="18" cy="18" r="15" /><circle className="v" cx="18" cy="18" r="15" pathLength="100" strokeDasharray={`${Math.min(100, Math.max(0, anel))} 100`} /></svg>
      ) : <i className="hc-tile-barra" aria-hidden />}
    </div>
  );
}

/** Resumo real do aluno (números do próprio cadastro de estudo) no fim da página. */
function Resumo({ ind }: { ind: NonNullable<Props["indicadores"]> }) {
  return (
    <section className="hc-resumo" aria-label="Seu resumo de estudos">
      <header><div><small className="hc-kicker">Desempenho</small><h2>Seu resumo</h2></div><Link href="/desempenho" aria-label="Ver desempenho completo">Ver tudo<ChevronRight aria-hidden /></Link></header>
      <div className="hc-tiles">
        <Tile rotulo="Horas de estudo" valor={ind.horas} dec={ind.horas % 1 ? 1 : 0} sufixo="h" />
        <Tile rotulo="Questões feitas" valor={ind.questoes} />
        <Tile rotulo="Acertos" valor={ind.aproveitamento ?? 0} sufixo="%" anel={ind.aproveitamento ?? 0} />
        <Tile rotulo="Concluído" valor={ind.concluido} sufixo="%" anel={ind.concluido} />
      </div>
    </section>
  );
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
