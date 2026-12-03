"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { AudioLines, BookOpenText, Bell, ChartNoAxesColumn, ChartNoAxesCombined, ChevronDown, ChevronRight, Gamepad2, House, Loader2, Mic, PenLine, PhoneOff, Play, Settings, SquareCheckBig, Trophy, X, Crown, LayoutDashboard } from "lucide-react";
import { MentorVoz, type EstadoVoz, type ResultadoComando } from "@/components/mentor/mentor-voz";
import type { Comando } from "@/domain/mentor/navegacao";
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

/** Atalhos do "Mais": tudo o que a home antiga oferecia além dos três acessos, mais o que o menu antigo tinha. */
const MAIS = [
  { href: "/redacao", rotulo: "Laboratório de Redação", Icone: PenLine },
  { href: "/quiz", rotulo: "Modo Jogo", Icone: Gamepad2 },
  { href: "/questoes", rotulo: "Questões e Simulados", Icone: SquareCheckBig },
  { href: "/area-do-aluno", rotulo: "Área do Aluno", Icone: LayoutDashboard },
  { href: "/plano", rotulo: "Meu Plano", Icone: Crown },
  { href: "/perfil", rotulo: "Perfil e configurações", Icone: Settings },
] as const;

interface Props {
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

/** Home clara (branco / branco-gelo): cabeçalho, faixa do Mentor IA com robô, três cards e menu inferior. */
export function HomeClara({ saudacaoNome, inicial, nomeLabel, sinoLigado, aoSino, aoAbrirFolha, toque, navegacao, falando, aoFalando }: Props) {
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
            <button type="button" className="hc-sino" data-ligado={sinoLigado ? "" : undefined} aria-label={sinoLigado ? "Notificações ativadas" : "Notificações"} aria-haspopup="dialog" onClick={aoSino}>
              <Bell aria-hidden />
            </button>
            <Link href="/perfil" className="hc-perfil" aria-label={`Perfil${nomeLabel ? ` de ${nomeLabel}` : ""}`}>
              <span className="hc-perfil-foto" aria-hidden>{inicial}</span>
              <ChevronDown aria-hidden />
            </Link>
          </div>
        </header>

        <MentorFaixa navegacao={navegacao} falando={falando} aoFalando={aoFalando} />

        <nav className="hc-cards" aria-label="Escolha por onde começar">
          {CARDS.map((c) => {
            const corpo = (
              <>
                <span className="hc-card-arte" aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element -- arte do card (WebP em public/home/ref) */}
                  <img src={`/home/ref/${c.arte}.webp`} alt="" width={652} height={680} loading="eager" decoding="async" />
                </span>
                <span className="hc-card-corpo">
                  <span className="hc-card-ico" aria-hidden><c.Icone /></span>
                  <span className="hc-card-titulo">{c.titulo}</span>
                  <span className="hc-card-desc">{c.texto}</span>
                </span>
                <span className="hc-card-seta" aria-hidden><ChevronRight /></span>
              </>
            );
            return "folha" in c ? (
              <button key={c.id} type="button" className="hc-card" data-card={c.id} data-toca={toque === c.id ? "" : undefined} aria-label={`${c.titulo}. ${c.texto}`} onClick={(e) => aoAbrirFolha(c.folha, e.currentTarget)}>{corpo}</button>
            ) : (
              <Link key={c.id} href={c.href} className="hc-card" data-card={c.id} aria-label={`${c.titulo}. ${c.texto}`}>{corpo}</Link>
            );
          })}
        </nav>
      </div>
      <MenuHome />
    </div>
  );
}

/** Faixa do Mentor IA: robô apoiado na borda, botão de voz bem visível e acesso à conversa por texto. */
function MentorFaixa({ navegacao, falando, aoFalando }: { navegacao: Props["navegacao"]; falando: boolean; aoFalando: (v: boolean) => void }) {
  const [e, setE] = useState<EstadoVoz | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const fase = falando ? e?.fase ?? "carregando" : "pronto";
  const aoVivo = fase === "ao-vivo";
  const conectando = falando && (fase === "carregando" || fase === "conectando");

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
    <section className="hc-mentor" aria-label="Mentor IA" data-estado={aoVivo ? "ao-vivo" : conectando ? "conectando" : "parado"}>
      {falando && <MentorVoz semTela autoStart boasVindas navegacao={navegacao} onEstado={estado} onLevel={() => {}} />}
      <span className="hc-robo" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element -- robô do Mentor (recorte da arte aprovada) */}
        <img src="/home/ref/robo.webp" alt="" width={564} height={340} decoding="async" fetchPriority="high" />
      </span>
      <div className="hc-mentor-pill">
        <div className="hc-mentor-txt">
          <span className="hc-mentor-nome"><span className="hc-mentor-onda" aria-hidden><AudioLines /></span><b>Mentor IA</b><i className="hc-on" aria-hidden /></span>
          <span className="hc-mentor-sub" role="status" aria-live="polite">{sub}</span>
        </div>
        <button type="button" className="hc-mic" aria-pressed={aoVivo} disabled={conectando} aria-label={aoVivo ? "Encerrar conversa por voz" : "Falar com o Mentor IA por voz"} onClick={alternar}>
          <span className="hc-mic-halo" aria-hidden />
          <span className="hc-mic-bola" aria-hidden>{conectando ? <Loader2 className="hc-gira" /> : aoVivo ? <PhoneOff /> : <Mic />}</span>
        </button>
        <Link href="/mentor" className="hc-mentor-seta" aria-label="Conversar com o Mentor IA por texto"><ChevronRight aria-hidden /></Link>
      </div>
    </section>
  );
}

/** Menu inferior: Início, Desempenho, A (Mentor), Aulas e Mais. */
function MenuHome() {
  const path = usePathname() ?? "";
  const [mais, setMais] = useState(false);
  const fechar = useRef<HTMLButtonElement>(null);
  const ativo = path === "/painel" || path.startsWith("/painel/") ? "inicio" : path.startsWith("/desempenho") ? "desempenho" : path.startsWith("/trilhas") || path.startsWith("/aula") ? "aulas" : null;

  useEffect(() => {
    const abrir = () => setMais(true);
    window.addEventListener("hc:mais", abrir);
    return () => window.removeEventListener("hc:mais", abrir);
  }, []);
  useEffect(() => {
    if (!mais) return;
    fechar.current?.focus();
    const tecla = (ev: KeyboardEvent) => { if (ev.key === "Escape") setMais(false); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [mais]);

  return (
    <>
      <nav className="hc-menu" aria-label="Menu principal" data-testid="menu-inferior">
        <div className="hc-menu-barra">
          <Link href="/painel" className="hc-mi" aria-label="Início" aria-current={ativo === "inicio" ? "page" : undefined}><House aria-hidden /><span>Início</span></Link>
          <Link href="/desempenho" className="hc-mi" aria-label="Desempenho" aria-current={ativo === "desempenho" ? "page" : undefined}><ChartNoAxesColumn aria-hidden /><span>Desempenho</span></Link>
          <span className="hc-mi-vao" aria-hidden />
          <Link href="/trilhas" className="hc-mi" aria-label="Aulas" aria-current={ativo === "aulas" ? "page" : undefined}><Play aria-hidden /><span>Aulas</span></Link>
          <button type="button" className="hc-mi" aria-label="Mais opções" aria-haspopup="dialog" aria-expanded={mais} onClick={() => setMais(true)}>
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="6.5" cy="6.5" r="3" /><circle cx="17.5" cy="6.5" r="3" /><circle cx="6.5" cy="17.5" r="3" /><circle cx="17.5" cy="17.5" r="3" /></svg>
            <span>Mais</span>
          </button>
        </div>
        <Link href="/mentor" className="hc-a" aria-label="Mentor IA">
          <span className="hc-a-aro" aria-hidden />
          {/* eslint-disable-next-line @next/next/no-img-element -- logo A branca no botão central */}
          <img src="/images/aprovum-a-claro.png" alt="" width={800} height={348} decoding="async" />
        </Link>
      </nav>

      {mais && (
        <div className="hc-mais" role="dialog" aria-modal="true" aria-label="Mais opções">
          <button type="button" className="hc-mais-fundo" aria-label="Fechar" tabIndex={-1} onClick={() => setMais(false)} />
          <div className="hc-mais-folha">
            <div className="hc-mais-cab"><b>Mais</b><button ref={fechar} type="button" aria-label="Fechar" onClick={() => setMais(false)}><X aria-hidden /></button></div>
            <ul>
              {MAIS.map((m) => (
                <li key={m.href}><Link href={m.href} onClick={() => setMais(false)}><span className="hc-mais-ico" aria-hidden><m.Icone /></span><span>{m.rotulo}</span><ChevronRight aria-hidden /></Link></li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </>
  );
}
