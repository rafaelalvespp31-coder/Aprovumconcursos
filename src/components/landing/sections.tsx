import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, BrainCircuit, Check, ChevronRight, ClipboardCheck, Fingerprint, FileDown, FileText, Flame, KeyRound, Landmark, Layers3, ListChecks, Mic, PenLine, Play, Plus, Shield, ShieldCheck, Siren, Sparkles } from "lucide-react";
import { LandingFx } from "./landing-fx";
import "./landing-x.css";

const CARREIRAS = ["PRF", "Polícia Federal", "Polícia Militar", "Polícia Civil", "Guarda Municipal", "Polícia Penal", "Bombeiros"];

const TILES: Array<{ icon: LucideIcon; sigla: string; nome: string }> = [
  { icon: Shield, sigla: "PRF", nome: "Polícia Rodoviária Federal" },
  { icon: ShieldCheck, sigla: "PF", nome: "Polícia Federal" },
  { icon: Siren, sigla: "PM", nome: "Polícia Militar" },
  { icon: Fingerprint, sigla: "PC", nome: "Polícia Civil" },
  { icon: Landmark, sigla: "GCM", nome: "Guarda Municipal" },
  { icon: KeyRound, sigla: "PP", nome: "Polícia Penal" },
  { icon: Flame, sigla: "CBM", nome: "Bombeiros" },
  { icon: Plus, sigla: "Mais", nome: "Outras carreiras policiais" },
];

/** Hero: palco escuro com o Mentor, a esfera viva, promessa objetiva e chamadas. */
export function LandingHero({ primaryHref, primaryLabel }: { primaryHref: string; primaryLabel: string }) {
  return (
    <section id="inicio" className="lx-hero scroll-mt-24">
      <span className="lx-hero-brilho" aria-hidden />
      <div className="lx-hero-texto">
        <p className="lx-chip">
          <span className="lx-ponto" aria-hidden /> Exclusivo · Carreiras policiais
        </p>
        <h1 className="lx-h1">
          <span>Você não precisa estudar mais.</span> <span className="lp-pincel">Precisa aprender melhor.</span>
        </h1>
        <p className="lx-sub">
          Um tema, um artigo de lei, um capítulo ou uma matéria — sem precisar do edital. Feito só para quem vai vestir a farda: aula sob medida, questões em 3 níveis, redação corrigida por IA e um Mentor que conversa com você em voz.
        </p>
        <div className="lx-botoes">
          <Link href={primaryHref} className="lx-btn lx-btn-vermelho">
            {primaryLabel} <ChevronRight className="size-5" aria-hidden />
          </Link>
          <a href="#recursos" className="lx-btn lx-btn-vidro">
            <Play className="size-3.5 fill-current" aria-hidden /> Ver na prática
          </a>
        </div>
        <ul className="lx-selos" aria-label="Carreiras atendidas">
          {["PRF", "PF", "PM", "PC", "GCM", "PP", "CBM"].map((c) => <li key={c}>{c}</li>)}
        </ul>
      </div>
      <div className="lx-hero-arte" aria-hidden>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/home/mentor-caveira.webp" alt="" width={1086} height={732} fetchPriority="high" className="lx-mentor" />
        <video className="lx-orbe" src="/home/orb.mp4?v=2" autoPlay loop muted playsInline preload="metadata" />
        <span className="lx-flutua lx-f1"><Mic className="size-4" /> Mentor por voz</span>
        <span className="lx-flutua lx-f2"><PenLine className="size-4" /> Redação com IA</span>
        <span className="lx-flutua lx-f3"><FileDown className="size-4" /> PDF do conteúdo</span>
      </div>
    </section>
  );
}

/** Faixa que corre sem parar: para quem é. */
export function LandingTicker() {
  const itens = [...CARREIRAS, ...CARREIRAS];
  return (
    <div className="lx-ticker" aria-label="Carreiras policiais atendidas">
      <div className="lx-ticker-trilho" aria-hidden>
        {itens.map((c, i) => (
          <span key={i}>
            {c}
            <i />
          </span>
        ))}
      </div>
    </div>
  );
}

/** Cartão de painel tático: borda chanfrada com filete de luz, tag "///", índice, ícone com moldura. */
function Hud({ n, tag, icon: Icon, title, className = "", children }: { n: string; tag: string; icon: LucideIcon; title: string; className?: string; children: React.ReactNode }) {
  return (
    <article className={`lx-hud ${className}`}>
      <div className="lx-hud-b">
        <div className="lx-hud-in">
          <span className="lx-sheen" aria-hidden />
          <header className="lx-hud-top">
            <span className="lx-tag"><i>{"///"}</i> {tag}</span>
            <span className="lx-idx" aria-hidden>{n}</span>
          </header>
          <div className="lx-hud-cab">
            <span className="lx-hex" aria-hidden><Icon /></span>
            <h3>{title}</h3>
          </div>
          {children}
        </div>
      </div>
    </article>
  );
}

/** Seção de foco: só carreiras policiais. */
export function LandingCarreiras({ href, label }: { href: string; label: string }) {
  return (
    <section id="carreiras" className="lx-carr scroll-mt-24" aria-labelledby="lx-carr-h">
      <span className="lx-hero-brilho lx-carr-brilho" aria-hidden />
      <header className="lx-cab">
        <p className="lx-etiqueta lx-etiqueta-ouro"><i>{"///"}</i> Foco total</p>
        <h2 id="lx-carr-h" className="lx-h2 lx-h2-claro">Só carreiras policiais. <span className="lp-pincel">Nada de conteúdo genérico.</span></h2>
        <p className="lx-sub-claro">Conteúdo, questões e redação pensados para quem vai vestir a farda.</p>
      </header>
      <ul className="lx-tiles">
        {TILES.map(({ icon: Icon, sigla, nome }, i) => (
          <li key={sigla} className="lx-tile">
            <div className="lx-tile-b">
              <div className="lx-tile-in">
                <span className="lx-tile-idx" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                <Icon aria-hidden />
                <b>{sigla}</b>
                <span>{nome}</span>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Link href={href} className="lx-btn lx-btn-vermelho">{label} <ArrowRight className="size-5" aria-hidden /></Link>
    </section>
  );
}

/** Funcionalidades reais, em painéis táticos, cada um com uma miniatura. */
export function LandingFeatures({ stats }: { stats: { lessons: number; questions: number } | null }) {
  const fmt = (n: number) => n.toLocaleString("pt-BR");
  return (
    <section id="recursos" className="lx-recursos scroll-mt-24">
      <header className="lx-cab">
        <p className="lx-etiqueta"><i>{"///"}</i> Tudo em um só app</p>
        <h2 className="lx-h2">Estude, treine e seja corrigido. No celular.</h2>
      </header>
      <div className="lx-grade">
        <Hud n="01" tag="Mentor · por voz" icon={Mic} title="Mentor por voz" className="lx-g-mentor lx-hud-vermelho">
          <p>Fale e ele responde em voz alta. Tira dúvida, cobra meta e conhece o seu progresso.</p>
          <div className="lx-onda" aria-hidden>{Array.from({ length: 26 }).map((_, i) => <i key={i} style={{ ["--i" as string]: i }} />)}</div>
          <p className="lx-live"><span aria-hidden /> Voz grave e firme · direto ao ponto</p>
        </Hud>

        <Hud n="02" tag="Redação · IA" icon={PenLine} title="Redação corrigida por IA" className="lx-g-redacao">
          <p>Escreva no app ou anexe o PDF. Veja a nota estimada, os pontos fortes e onde está perdendo pontos.</p>
          <div className="lx-nota" role="img" aria-label="Exemplo de correção: nota estimada 7,5">
            <div className="lx-nota-topo"><b>7,5</b><span>nota estimada<small>exemplo</small></span></div>
            {[["Critério 1", 82], ["Critério 2", 64], ["Critério 3", 74]].map(([n, v]) => (
              <div key={n} className="lx-barra"><span>{n}</span><i><b style={{ width: `${v}%` }} /></i><em>{v}%</em></div>
            ))}
          </div>
          <ul className="lx-pontos" aria-label="Exemplo de diagnóstico">
            <li className="lx-pf"><Check aria-hidden /> Ponto forte <small>exemplo</small></li>
            <li className="lx-pp"><PenLine aria-hidden /> Onde perde pontos <small>exemplo</small></li>
            <li className="lx-pm"><Sparkles aria-hidden /> O que mudar, trecho por trecho</li>
          </ul>
          <span className="lx-selo">no plano gratuito, R$ 5,00 por redação</span>
        </Hud>

        <Hud n="03" tag="Aulas · módulos" icon={Layers3} title="Aula sob medida" className="lx-g-aula">
          <p>Cole o tema ou o artigo. A IA monta a aula só dentro do escopo, sem edital.</p>
          <ol className="lx-mods" aria-label="Exemplo de módulos de uma aula">
            <li className="ok">Conceito e fundamentação<small>módulo</small></li>
            <li className="ok">Elementos e classificação<small>módulo</small></li>
            <li className="ok">Comparações e diferenças<small>módulo</small></li>
            <li>Flashcards de fixação<small>revisão</small></li>
          </ol>
          <span className="lx-ex">exemplo ilustrativo</span>
        </Hud>

        <Hud n="04" tag="Domínio · 3 níveis" icon={ListChecks} title="Questões em 3 níveis" className="lx-g-niveis">
          <p>Fácil, médio e difícil, com gabarito comentado. Passou de 90% em cada, libera o PDF.</p>
          <div className="lx-lv" role="img" aria-label="Exemplo de progresso nos três níveis">
            {[["Fácil", 100, true], ["Médio", 68, false], ["Difícil", 12, false]].map(([n, v, w]) => (
              <div key={String(n)}><span>{n}</span><i><b className={w ? "w" : undefined} style={{ width: `${v}%` }} /></i></div>
            ))}
          </div>
          <p className="lx-meta"><span>Meta por nível</span><b>90% de acerto</b></p>
        </Hud>

        <Hud n="05" tag="Material · PDF" icon={FileDown} title="PDF do conteúdo" className="lx-g-pdf">
          <p>Aprovado, você leva o resumo só daquele assunto.</p>
          <div className="lx-pdf" aria-hidden><FileText /><span>conteudo.pdf<small>liberado após os 3 níveis</small></span></div>
        </Hud>

        <Hud n="06" tag="Catálogo · pronto" icon={Sparkles} title="Catálogo pronto" className="lx-g-catalogo">
          <p>Aulas e questões revisadas para começar agora, sem montar nada.</p>
          {stats ? (
            <div className="lx-contagem">
              <div><b>{fmt(stats.lessons)}</b><span>aulas</span></div>
              <div><b>{fmt(stats.questions)}</b><span>questões</span></div>
            </div>
          ) : (
            <p className="lx-ex">catálogo em constante expansão</p>
          )}
        </Hud>
      </div>
    </section>
  );
}

/** Mentor de voz: esfera viva e uma conversa de exemplo (identificada como exemplo). */
export function LandingMentor({ href, label }: { href: string; label: string }) {
  return (
    <section className="lx-mentor-sec" aria-labelledby="lx-mentor-h">
      <div className="lx-mentor-orbe" aria-hidden>
        <span className="lx-anel lx-anel1" />
        <span className="lx-anel lx-anel2" />
        <video src="/home/orb.mp4?v=2" autoPlay loop muted playsInline preload="metadata" />
      </div>
      <div className="lx-mentor-texto">
        <p className="lx-etiqueta lx-etiqueta-clara"><i>{"///"}</i> Mentor de voz</p>
        <h2 id="lx-mentor-h" className="lx-h2 lx-h2-claro">Toque na esfera. <span className="lp-pincel">Ele fala com você.</span></h2>
        <ul className="lx-lista">
          <li><Check aria-hidden /> Responde dúvidas em voz, na hora</li>
          <li><Check aria-hidden /> Conhece o seu plano e o seu progresso</li>
          <li><Check aria-hidden /> Direto, firme e sem enrolação</li>
        </ul>
        <div className="lx-conversa" role="img" aria-label="Exemplo de conversa com o Mentor">
          <p className="lx-bolha lx-aluno">Mentor, o que eu estudo hoje?</p>
          <p className="lx-bolha lx-ment">Revise o Art. 5º e faça as questões do nível médio. Falta pouco para liberar o seu PDF.</p>
          <small>Exemplo de conversa</small>
        </div>
        <Link href={href} className="lx-btn lx-btn-vermelho">{label} <ArrowRight className="size-5" aria-hidden /></Link>
      </div>
    </section>
  );
}

const STEPS: Array<{ icon: LucideIcon; title: string; text: string }> = [
  { icon: FileText, title: "Cole o conteúdo", text: "Cole o tema, matéria ou artigo de lei — ou escolha uma aula pronta." },
  { icon: BrainCircuit, title: "IA organiza", text: "A IA monta uma aula visual e objetiva, só dentro do escopo pedido." },
  { icon: ClipboardCheck, title: "Estude e evolua", text: "Responda às questões em 3 níveis e acompanhe seu progresso." },
  { icon: FileDown, title: "Baixe o PDF", text: "Aprovado nos três níveis (90% em cada), receba o PDF do conteúdo." },
];

/** Como funciona: quatro passos. */
export function LandingHowItWorks() {
  return (
    <section id="como-funciona" className="lx-como scroll-mt-24">
      <LandingFx />
      <header className="lx-cab">
        <p className="lx-etiqueta"><i>{"///"}</i> Como funciona?</p>
        <h2 className="lx-h2">Simples, direto e feito para o seu resultado.</h2>
        <p className="lx-sub-escuro">Você não precisa de horas de estudo. Precisa de método.</p>
      </header>
      <ol className="lx-passos">
        {STEPS.map(({ icon: Icon, title, text }, i) => (
          <li key={title} className="lx-hud lx-step">
            <div className="lx-hud-b">
              <div className="lx-hud-in">
                <span className="lx-sheen" aria-hidden />
                <span className="lx-passo-num" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
                <span className="lx-hex" aria-hidden><Icon /></span>
                <h3><span className="sr-only">Passo {i + 1}: </span>{title}</h3>
                <p>{text}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Banner final de conversão. */
export function LandingFinalCta({ href, label }: { href: string; label: string }) {
  return (
    <section className="lx-final" aria-labelledby="lx-final-h">
      <span className="lx-hero-brilho" aria-hidden />
      <video className="lx-final-orbe" src="/home/orb.mp4?v=2" autoPlay loop muted playsInline preload="none" aria-hidden />
      <p className="lx-etiqueta lx-etiqueta-clara"><i>{"///"}</i> Sua vez</p>
      <h2 id="lx-final-h" className="lx-h2 lx-h2-claro">Está pronto para fazer parte <span className="lp-pincel">dessa missão?</span></h2>
      <Link href={href} className="lx-btn lx-btn-vermelho lx-btn-xl">{label} <ArrowRight className="size-5" aria-hidden /></Link>
    </section>
  );
}

/** Rodapé: logo, links das seções e direitos. Sem redes sociais (nenhum perfil oficial cadastrado no projeto). */
export function LandingFooter() {
  return (
    <footer className="lp-rodape">
      <Link href="/" aria-label="APROVUM — início" className="lp-rodape-logo">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/aprovum-logo-novo-claro.png" alt="APROVUM — Sua preparação. Seu próximo cargo." width={1000} height={550} />
      </Link>
      <nav aria-label="Rodapé" className="lp-rodape-nav">
        <a href="#inicio">Início</a>
        <a href="#como-funciona">Como Funciona</a>
        <a href="#recursos">Recursos</a>
        <Link href="/entrar">Entrar</Link>
        <Link href="/cadastro">Criar conta</Link>
        <Link href="/privacidade">Privacidade</Link>
        <Link href="/termos">Termos</Link>
        <Link href="/cookies">Cookies</Link>
        <Link href="/reembolso">Reembolso</Link>
      </nav>
      <p className="lp-rodape-copy">
        © {new Date().getFullYear()} APROVUM. Todos os direitos reservados.
        <br />
        Conteúdo gerado com apoio de IA, com verificação de cobertura e sinalização de pontos não verificados.
      </p>
    </footer>
  );
}
