"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ComponentType } from "react";
import { ArrowLeft, Bell, BookOpen, ChevronDown, ChevronRight, Clock3, Gamepad2, Loader2, PlayCircle, SquareCheckBig, SquarePen, Target, Trophy } from "lucide-react";
import type { ConcursoCard, MateriaCatalogo } from "@/domain/missao/materias";
import type { Bands } from "@/components/mentor/skull-orb-fx";
import { FalarComMentor, type FaseMentor } from "./falar-mentor";
import { useNavegarPorVoz } from "./navegar-por-voz";
import { PainelEscolha } from "./painel-escolha";
import { OfertaCurso, RX_PMSP } from "./oferta-curso";
import { IntroMentor } from "./intro-mentor";
import { EsferaViva } from "./esfera-viva";
import { FolhaAvisos } from "./folha-avisos";
import { usePush } from "@/components/push/use-push";
import { MenuInferior } from "@/components/menu/menu-inferior";
import "./central-missao.css";
import "./catalogo-pagina.css";

/** Números reais do aluno mostrados no topo da home (null = não foi possível ler agora). */
export interface IndicadoresHome {
  horas: number;
  questoes: number;
  /** Acertos / respondidas, em %. null enquanto não respondeu nenhuma questão. */
  aproveitamento: number | null;
  /** Aulas concluídas / aulas das trilhas, em %. */
  concluido: number;
}

export interface CentralMissaoProps {
  primeiroNome: string | null;
  email: string | null;
  objetivo: string | null;
  /** Matérias catalogadas na plataforma (aulas publicadas). */
  materias: MateriaCatalogo[];
  /** Concursos com edital publicado pela equipe. */
  concursos: ConcursoCard[];
  /** Mostra a abertura (retrato + "Começar a estudar") antes da Central. O servidor liga na primeira visita da sessão. */
  intro?: boolean;
  /** Plano do aluno (mantido por compatibilidade; o menu da home é próprio). */
  plano?: "gratuito" | "pago" | "vitalicio";
  /** Concursos cujo curso o aluno já comprou. */
  cursos?: string[];
  indicadores?: IndicadoresHome | null;
}

type Folha = "concursos" | "materias";

const FOLHAS: Record<Folha, { titulo: string; kicker: string; sub: string }> = {
  concursos: { titulo: "Concursos", kicker: "Escolha o seu concurso", sub: "Conquiste seu cargo público com a preparação certa." },
  materias: { titulo: "Matérias", kicker: "Escolha a matéria", sub: "Organize seus estudos e domine cada conteúdo da sua preparação." },
};

/** Brasas que sobem pela arte (posição e tempo fixos: nada aleatório no render). */
const BRASAS = Array.from({ length: 14 }, (_, i) => ({ x: 6 + ((i * 53) % 88), d: ((i * 0.83) % 7).toFixed(2), t: (6 + ((i * 5) % 6)).toString() }));

/** Posições (px na arte de referência 1672×941) de cada área clicável da versão desktop. */
const DK_CARD: Record<string, [number, number, number, number]> = {
  concursos: [160, 452, 645, 114], materias: [870, 452, 647, 114], aulas: [160, 577, 645, 106],
  redacao: [870, 577, 647, 106], jogo: [160, 694, 645, 103], questoes: [870, 694, 647, 103],
};
const DK_W = 1672, DK_H = 941;
const dkEstilo = ([x, y, w, h]: [number, number, number, number]) => ({ left: `${(x / DK_W) * 100}%`, top: `${(y / DK_H) * 100}%`, width: `${(w / DK_W) * 100}%`, height: `${(h / DK_H) * 100}%` });

const mq = "(min-width: 1000px)";
const assinar = (cb: () => void) => { const m = window.matchMedia(mq); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); };
/** true em tela larga (desktop): a Central usa a arte de referência horizontal. */
const useDesktop = () => useSyncExternalStore(assinar, () => window.matchMedia(mq).matches, () => false);

const fmt = (n: number) => n.toLocaleString("pt-BR");

type Icone = ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
interface CardDef { id: string; titulo: string; texto: string; icone: Icone; arte: string; folha?: Folha; href?: string }
const CARDS: CardDef[] = [
  { id: "concursos", titulo: "CONCURSOS", texto: "Editais, cargos e objetivos.", icone: Target, arte: "concursos", folha: "concursos" },
  { id: "materias", titulo: "MATÉRIAS", texto: "Conteúdo por disciplinas.", icone: BookOpen, arte: "materias", folha: "materias" },
  { id: "redacao", titulo: "LABORATÓRIO\nDE REDAÇÃO", texto: "Escrita e correção.", icone: SquarePen, arte: "redacao", href: "/redacao" },
  { id: "aulas", titulo: "MEU ESTUDO", texto: "Aulas, revisões e videoaulas.", icone: PlayCircle, arte: "aulas", href: "/trilhas" },
  { id: "jogo", titulo: "MODO JOGO", texto: "Aprenda jogando.", icone: Gamepad2, arte: "jogo", href: "/quiz" },
  { id: "questoes", titulo: "QUESTÕES E\nSIMULADOS", texto: "Treino, provas e avaliação.", icone: SquareCheckBig, arte: "questoes", href: "/questoes" },
];

/** Home pós-login (celular): saudação com os números reais, Mentor por voz, seis caminhos e menu técnico inferior. */
export function CentralMissao({ primeiroNome, email, materias, concursos, intro: introInicial = false, indicadores = null, plano = "gratuito", cursos = [] }: CentralMissaoProps) {
  // abertura: "ativa" (cobre a Central), "revelando" (a Central entra por baixo do clarão), "fim"
  const [intro, setIntro] = useState<"ativa" | "revelando" | "fim">(introInicial ? "ativa" : "fim");
  const [falando, setFalando] = useState(false);
  const [fase, setFase] = useState<FaseMentor>("repouso");
  const [folha, setFolha] = useState<Folha | null>(null);
  const [toque, setToque] = useState<string | null>(null);
  // Contas gratuitas e em degustação veem o card do curso da PM SP ao abrir a página, os Concursos e "Estudar agora".
  const [oferta, setOferta] = useState<{ continuar?: () => void } | null>(null);
  const jaTemPmsp = concursos.some((c) => cursos.includes(c.id) && RX_PMSP.test(c.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")));
  const gratuito = plano === "gratuito" && !jaTemPmsp;
  const imagemPmsp = concursos.find((c) => RX_PMSP.test(c.nome.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")) && c.imagem)?.imagem ?? null;
  const nivel = useRef<(() => Bands) | null>(null);
  const gatilho = useRef<HTMLElement | null>(null);
  const fechar = useRef<HTMLButtonElement>(null);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);

  const desk = useDesktop();
  const nome = primeiroNome ?? (email ? email.split("@")[0]! : null);
  const saudacaoNome = primeiroNome ? primeiroNome.charAt(0).toLocaleUpperCase("pt-BR") + primeiroNome.slice(1) : "Guerreiro";
  const [avisos, setAvisos] = useState(false);
  const push = usePush();
  const aoFase = useCallback((f: FaseMentor) => setFase(f), []);

  const abrir = (qual: Folha, el: HTMLElement) => {
    gatilho.current = el;
    setToque(qual);
    clearTimeout(temporizador.current);
    // dá tempo da elevação do card antes da folha cobrir a tela
    temporizador.current = setTimeout(() => { setFolha(qual); setToque(null); if (qual === "concursos" && gratuito) setOferta({}); }, 220);
  };
  useEffect(() => () => clearTimeout(temporizador.current), []);

  // o Mentor abre menus e páginas pelo que o aluno pede falando
  const abrirMenuPorVoz = useCallback((qual: Folha) => { clearTimeout(temporizador.current); setToque(null); setFolha(qual); }, []);
  const fecharMenuPorVoz = useCallback(() => setFolha(null), []);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const navegar = useNavegarPorVoz({ concursos, abrirMenu: abrirMenuPorVoz, fecharMenu: fecharMenuPorVoz, aoAbrir: setAbrindo });

  const voltar = useCallback(() => {
    setFolha(null);
    requestAnimationFrame(() => gatilho.current?.focus());
  }, []);

  useEffect(() => {
    if (!folha) return;
    fechar.current?.focus();
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") voltar(); };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [folha, voltar]);

  // uma vez por sessão, quando a página termina de abrir
  useEffect(() => {
    if (!gratuito || intro !== "fim") return;
    try {
      if (sessionStorage.getItem("oferta-curso-pagina") === "1") return;
      sessionStorage.setItem("oferta-curso-pagina", "1");
    } catch { /* sem sessionStorage: mostra mesmo assim */ }
    const t = setTimeout(() => setOferta((o) => o ?? {}), 600);
    return () => clearTimeout(t);
  }, [gratuito, intro]);
  const fecharOferta = useCallback(() => setOferta((o) => { o?.continuar?.(); return null; }), []);

  const pct = Math.max(0, Math.min(100, indicadores?.concluido ?? 0));
  const contagem = (id: string) =>
    id === "concursos" && concursos.length ? `${concursos.length} ${concursos.length === 1 ? "concurso" : "concursos"}` : id === "materias" && materias.length ? `${materias.length} ${materias.length === 1 ? "matéria" : "matérias"}` : null;

  return (
    <main className="hm" data-fase={fase} data-folha={folha ?? undefined} data-intro={intro} data-menu={intro === "fim" ? "1" : undefined}>
      <div className="hm-rolagem">
        <div className="hm-col">
          <section className="hm-heroi" aria-label="Início">
            {/* arte única do herói (caveira, esfera com o A, mão e pedras); tudo o que é vivo fica por cima */}
            <div className="hm-cena">
            {/* eslint-disable-next-line @next/next/no-img-element -- arte do Mentor; WebP já otimizado em public/home */}
            <img className="hm-arte" src="/home/n-hero2.webp?v=4" alt="" width={1030} height={1527} fetchPriority="high" decoding="async" aria-hidden />
            <span className="hm-olho hm-olho-e" aria-hidden />
            <span className="hm-olho hm-olho-d" aria-hidden />
            <EsferaViva fonte={nivel} fase={fase} />
            <span className="hm-brasas" aria-hidden>{BRASAS.map((b, i) => <i key={i} style={{ left: `${b.x}%`, animationDelay: `${b.d}s`, animationDuration: `${b.t}s` }} />)}</span>
            </div>

            <div className="hm-ui">
              <header className="hm-topo">
                <div className="hm-conta">
                  <button type="button" className="hm-sino" data-ligado={push.estado === "ligado" ? "" : undefined} aria-label={push.estado === "ligado" ? "Notificações ativadas" : "Notificações"} aria-haspopup="dialog" onClick={() => setAvisos(true)}><Bell aria-hidden /></button>
                  <Link href="/perfil" className="hm-perfil" aria-label={`Perfil${nome ? ` de ${nome}` : ""}`}>
                    <span className="hm-perfil-foto" aria-hidden>{(nome ?? "A").slice(0, 1).toUpperCase()}</span>
                    <ChevronDown className="hm-perfil-seta" aria-hidden />
                  </Link>
                </div>
              </header>

              <div className="hm-painel">
              <div className="hm-saudacao">
                <h1 className="hm-ola">Olá,<br /><em>{saudacaoNome}!</em></h1>
                <p className="hm-frase">Disciplina hoje te<br />aproxima da aprovação.</p>
                <span className="hm-traco" aria-hidden />
              </div>

              <div className="hm-metricas">
                <div className="hm-anel" role="img" aria-label={`${pct}% concluído`}>
                  <svg viewBox="0 0 100 100" aria-hidden>
                    <circle className="trilho" cx="50" cy="50" r="44" pathLength="100" />
                    <circle className="prog" cx="50" cy="50" r="44" pathLength="100" style={{ ["--p" as string]: pct }} />
                  </svg>
                  <div className="hm-anel-txt"><b>{pct}%</b><span>Concluído <i aria-hidden>↑</i></span></div>
                </div>
                <ul className="hm-numeros">
                  <li><Clock3 aria-hidden /><div><b>{indicadores ? `${fmt(indicadores.horas)}h` : "—"}</b><span>Estudadas</span></div></li>
                  <li><SquareCheckBig aria-hidden /><div><b>{indicadores ? fmt(indicadores.questoes) : "—"}</b><span>Questões</span></div></li>
                  <li><Trophy aria-hidden /><div><b>{indicadores?.aproveitamento != null ? `${indicadores.aproveitamento}%` : "—"}</b><span>Aproveitamento</span></div></li>
                </ul>
              </div>
              </div>

              <div className="hm-voz">
                {!desk && <FalarComMentor navegacao={navegar} ativo={falando} onAtivo={setFalando} onNivel={(fn) => { nivel.current = fn; }} onConn={() => {}} onFase={aoFase} />}
              </div>
            </div>
          </section>

          <nav className="hm-cards" aria-label="Escolha por onde começar">
            <p className="hm-cards-cab"><span>Central de missão</span><b>Por onde você começa hoje?</b></p>
            {CARDS.map((c, i) => {
              const Ic = c.icone;
              const chip = contagem(c.id);
              const corpo = (
                <>
                  <span className="hm-card-borda" aria-hidden />
                  <span className="hm-card-face">
                    {/* eslint-disable-next-line @next/next/no-img-element -- arte do card, WebP em public/home */}
                    <img className="hm-card-arte" src={`/home/n-card-${c.arte}.webp`} alt="" width={232} height={180} loading={i < 2 ? "eager" : "lazy"} decoding="async" />
                    <span className="hm-card-ico" aria-hidden><Ic /></span>
                    {chip && <span className="hm-card-chip">{chip}</span>}
                    <span className="hm-card-texto">
                      <span className="hm-card-titulo">{c.titulo}</span>
                      <span className="hm-card-desc">{c.texto}</span>
                    </span>
                    <span className="hm-card-seta" aria-hidden><ChevronRight /></span>
                  </span>
                </>
              );
              const estilo = { ["--k" as string]: i };
              return c.folha ? (
                <button key={c.id} type="button" className="hm-card" data-card={c.id} data-toca={toque === c.id ? "" : undefined} style={estilo} onClick={(e) => abrir(c.folha!, e.currentTarget)}>{corpo}</button>
              ) : (
                <Link key={c.id} href={c.href!} className="hm-card" data-card={c.id} style={estilo}>{corpo}</Link>
              );
            })}
          </nav>
          {/* os dedos passam por cima dos cards (cópia recortada da mão), como se saíssem da tela */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="hm-dedos" src="/home/n-hero2-dedos.webp?v=6" alt="" width={2060} height={440} decoding="async" aria-hidden />

        </div>
      </div>

      {/* Desktop: a arte de referência (1672×941) é o fundo; por cima ficam só os links, o nome e os números vivos */}
      <div className="dk">
        <div className="dk-palco">
          {/* eslint-disable-next-line @next/next/no-img-element -- arte de referência do desktop */}
          <img className="dk-fundo" src="/home/desk-fundo.webp?v=2" alt="" width={1672} height={941} fetchPriority="high" decoding="async" aria-hidden />
          <EsferaViva fonte={nivel} fase={fase} className="dk-orbe" />
          {/* eslint-disable-next-line @next/next/no-img-element -- dedos recortados da arte, por cima do orbe */}
          <img className="dk-dedos" src="/home/desk-dedos.webp?v=1" alt="" width={1672} height={150} decoding="async" aria-hidden />
          <div className="dk-conta">
            <button type="button" className="dk-sino" data-ligado={push.estado === "ligado" ? "" : undefined} aria-label={push.estado === "ligado" ? "Notificações ativadas" : "Notificações"} aria-haspopup="dialog" onClick={() => setAvisos(true)}><Bell aria-hidden /></button>
            <Link href="/perfil" className="dk-perfil" aria-label={`Perfil${nome ? ` de ${nome}` : ""}`}>
              <span className="dk-perfil-foto" aria-hidden>{(nome ?? "A").slice(0, 1).toUpperCase()}</span>
              <ChevronDown className="dk-perfil-seta" aria-hidden />
            </Link>
          </div>
          <h1 className="dk-ola">Olá,<br /><em>{saudacaoNome}!</em></h1>
          <p className="dk-frase">Disciplina hoje te<br />aproxima da aprovação.</p>
          <span className="dk-traco" aria-hidden />
          <div className="dk-anel" role="img" aria-label={`${pct}% concluído`}>
            <svg viewBox="0 0 100 100" aria-hidden>
              <circle className="trilho" cx="50" cy="50" r="44" pathLength="100" />
              <circle className="prog" cx="50" cy="50" r="44" pathLength="100" style={{ ["--p" as string]: pct }} />
            </svg>
            <div><b>{pct}%</b><span>Concluído <i aria-hidden>↑</i></span></div>
          </div>
          <ul className="dk-numeros">
            <li><Clock3 aria-hidden /><div><b>{indicadores ? `${fmt(indicadores.horas)}h` : "—"}</b><span>Estudadas</span></div></li>
            <li><SquareCheckBig aria-hidden /><div><b>{indicadores ? fmt(indicadores.questoes) : "—"}</b><span>Questões</span></div></li>
            <li><Trophy aria-hidden /><div><b>{indicadores?.aproveitamento != null ? `${indicadores.aproveitamento}%` : "—"}</b><span>Aproveitamento</span></div></li>
          </ul>
          <div className="dk-voz" data-ativo={falando ? "" : undefined}>
            {desk && <FalarComMentor navegacao={navegar} ativo={falando} onAtivo={setFalando} onNivel={(fn) => { nivel.current = fn; }} onConn={() => {}} onFase={aoFase} />}
          </div>
          {CARDS.map((c) => {
            const chip = contagem(c.id);
            const pos = dkEstilo(DK_CARD[c.id]!);
            const rotulo = `${c.titulo.replace("\n", " ")}. ${c.texto}`;
            return (
              <div key={c.id} className="dk-cartao" style={pos}>
                {c.folha ? (
                  <button type="button" className="dk-card" data-card={c.id} aria-label={rotulo} onClick={(e) => abrir(c.folha!, e.currentTarget)} />
                ) : (
                  <Link href={c.href!} className="dk-card" data-card={c.id} aria-label={rotulo} />
                )}
                {chip && <span className="dk-chip" data-card={c.id}>{chip}</span>}
              </div>
            );
          })}
          <nav className="dk-menu" aria-label="Menu principal">
            <Link href="/painel" className="dk-mb dk-mb-1" aria-label="Início" aria-current="page" />
            <Link href="/area-do-aluno" className="dk-mb dk-mb-2" aria-label="Área do Aluno" />
            <Link href="/mentor" className="dk-mb dk-mb-3" aria-label="Mentor" />
            <Link href="/plano" className="dk-mb dk-mb-4" aria-label="Meu Plano" />
            <Link href="/perfil" className="dk-mb dk-mb-5" aria-label="Configurações" />
          </nav>
        </div>
      </div>

      {intro === "fim" && !folha && !desk && <MenuInferior plano={plano} />}

      {folha && (
        <div className="hm-folha" role="dialog" aria-modal="true" aria-label={FOLHAS[folha].titulo}>
          <div className="hm-folha-rolagem">
            <div className="hm-folha-conteudo">
              <header className="cat-cab" data-pagina={folha}>
                <button ref={fechar} type="button" className="cat-voltar" onClick={voltar} aria-label="Voltar para a tela inicial">
                  <ArrowLeft aria-hidden />
                </button>
                <div className="cat-titulos">
                  <p className="cat-kicker">{FOLHAS[folha].kicker}</p>
                  <h1 className="cat-titulo">{FOLHAS[folha].titulo}</h1>
                </div>
                <p className="cat-sub">{FOLHAS[folha].sub}</p>
                {folha === "concursos" && (
                  // eslint-disable-next-line @next/next/no-img-element -- arte do troféu (WebP em public/home/catalogo)
                  <img className="cat-cab-trofeu" src="/home/catalogo/trofeu.webp" alt="" width={404} height={336} decoding="async" />
                )}
              </header>
              <PainelEscolha concursos={concursos} materias={materias} somente={folha} interceptar={gratuito ? (continuar) => setOferta({ continuar }) : undefined} />
            </div>
          </div>
        </div>
      )}
      {oferta && <OfertaCurso imagem={imagemPmsp} aoFechar={fecharOferta} />}
      {avisos && <FolhaAvisos aoFechar={() => setAvisos(false)} push={push} />}
      {abrindo && (
        <div className="hm-abrindo" role="status" aria-live="polite"><Loader2 size={18} className="hm-gira" aria-hidden />{abrindo}</div>
      )}
      {intro !== "fim" && <IntroMentor aoRevelar={() => setIntro("revelando")} aoFim={() => setIntro("fim")} />}
    </main>
  );
}
