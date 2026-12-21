import Link from "next/link";
import Image from "next/image";
import { ArrowRight, BookOpen, Brain, CalendarDays, ChartColumn, ChevronRight, ClipboardCheck, Crosshair, FileText, Gavel, Landmark, Map as Mapa, Monitor, Activity, PlusCircle, Scale, ShieldCheck, Users } from "lucide-react";
import type { ReactNode } from "react";

/** Os três módulos do carrossel: conteúdo real em HTML (links verdadeiros); a "peça física" fica no CSS/SVG. */
export type Modulo = { id: string; n: string; nome: string; href: string; tema: "perola" | "preto"; corpo: ReactNode };

const Seta = () => <ChevronRight className="cm-chev" aria-hidden="true" strokeWidth={2.4} />;

function Fitas({ tema }: { tema: "perola" | "preto" }) {
  const id = tema;
  return (
    <svg className="cm-fitas" viewBox="0 0 340 600" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-r1`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ff3b2e" /><stop offset=".45" stopColor="#c40a0a" /><stop offset="1" stopColor="#3a0000" /></linearGradient>
        <linearGradient id={`${id}-r2`} x1="1" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff5a4a" /><stop offset=".5" stopColor="#d40f0f" /><stop offset="1" stopColor="#5a0000" /></linearGradient>
        <linearGradient id={`${id}-k`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#4a4a4f" /><stop offset=".35" stopColor="#111" /><stop offset="1" stopColor="#000" /></linearGradient>
        <linearGradient id={`${id}-c`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".85" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
      </defs>
      {/* canto superior direito */}
      <path d="M232 0C292 4 340 52 340 126V0Z" fill={`url(#${id}-r2)`} />
      <path d="M262 0C310 10 340 50 340 96" fill="none" stroke={`url(#${id}-c)`} strokeWidth="1.2" opacity=".7" />
      {/* faixa vermelha à esquerda */}
      <path d="M0 318C52 292 104 326 108 396C112 478 70 548 0 600Z" fill={`url(#${id}-r1)`} />
      <path d="M0 330C46 308 92 336 96 398C100 470 64 530 14 574" fill="none" stroke={`url(#${id}-c)`} strokeWidth="1.4" opacity=".55" />
      {/* língua preta sobre a faixa */}
      <path d="M0 452C44 440 88 470 84 528C82 560 66 584 40 600H0Z" fill={`url(#${id}-k)`} />
      <path d="M0 462C38 452 78 480 76 530" fill="none" stroke="#ff4a3d" strokeWidth="1.2" opacity=".75" />
      {/* arco escuro na borda direita */}
      <path d="M340 318C322 372 322 486 340 566Z" fill={`url(#${id}-k)`} opacity={tema === "perola" ? 0.9 : 0.6} />
      <path d="M340 512C316 560 270 590 214 600H340Z" fill={`url(#${id}-r2)`} />
    </svg>
  );
}

function Cta({ href, icone, antes, forte }: { href: string; icone: ReactNode; antes: string; forte: string }) {
  return (
    <Link href={href} className="cm-cta" data-in>
      <span className="cm-cta-ico" aria-hidden="true">{icone}</span>
      <i className="cm-cta-div" aria-hidden="true" />
      <span className="cm-cta-tx">{antes} <b>{forte}</b></span>
      <span className="cm-cta-bola" aria-hidden="true"><ArrowRight strokeWidth={2.4} /></span>
    </Link>
  );
}

const Marca = ({ escura }: { escura: boolean }) =>
  escura ? (
    <Image className="cm-logo" src="/modulos/logo-branco.webp" alt="Aprovum Concursos" width={130} height={29} sizes="130px" unoptimized />
  ) : (
    <Image className="cm-logo" src="/hero/n/logo-nome.webp" alt="Aprovum Concursos" width={118} height={29} sizes="118px" unoptimized />
  );

const concursos: Modulo = {
  id: "concursos", n: "01", nome: "Concursos", href: "/concursos", tema: "perola",
  corpo: (
    <>
      <Marca escura={false} />
      <i className="cm-fio" aria-hidden="true" />
      <Image className="cm-isotipo" src="/modulos/isotipo-metalico.webp" alt="" width={137} height={111} unoptimized aria-hidden="true" />
      <h3 className="cm-tit" data-in>Concursos<br />em <em>destaque</em></h3>
      <p className="cm-sub" data-in>As melhores oportunidades para a sua <b>carreira</b>.</p>
      <ul className="cm-tiles" data-in>
        {[
          ["Carreiras Policiais", <ShieldCheck key="a" />],
          ["Concursos Federais", <Landmark key="b" />],
          ["Concursos Estaduais", <Mapa key="c" />],
          ["Concursos Municipais", <Users key="d" />],
        ].map(([t, ic]) => (
          <li key={t as string}><Link href="/concursos" className="cm-tile"><span className="cm-tile-ic" aria-hidden="true">{ic}</span><span>{t}</span><i aria-hidden="true" /></Link></li>
        ))}
      </ul>
      <Cta href="/concursos" icone={<Crosshair strokeWidth={1.6} />} antes="Explorar" forte="Concursos" />
    </>
  ),
};

const DISC: [string, ReactNode][] = [
  ["Direito Constitucional", <Gavel key="1" />], ["Direito Penal", <Scale key="2" />], ["Legislação Especial", <FileText key="3" />],
  ["Raciocínio Lógico", <Brain key="4" />], ["Informática", <Monitor key="5" />], ["e muito mais…", <PlusCircle key="6" />],
];
const materias: Modulo = {
  id: "materias", n: "02", nome: "Matérias", href: "/materias", tema: "preto",
  corpo: (
    <>
      <Marca escura />
      <i className="cm-fio" aria-hidden="true" />
      <div className="cm-livros" aria-hidden="true">
        {["Direito Constitucional", "Direito Penal", "Legislação Especial", "Raciocínio Lógico"].map((t) => <span key={t}><b>{t}</b></span>)}
      </div>
      <h3 className="cm-tit" data-in>Matérias<br /><em>com profundidade</em></h3>
      <p className="cm-sub" data-in>Estudo completo e organizado por disciplinas.</p>
      <ul className="cm-linhas" data-in>
        {DISC.map(([t, ic]) => (
          <li key={t}><Link href="/materias" className="cm-linha"><span className="cm-linha-ic" aria-hidden="true">{ic}</span><span>{t}</span><Seta /></Link></li>
        ))}
      </ul>
      <Cta href="/materias" icone={<BookOpen strokeWidth={1.6} />} antes="Acessar" forte="Matérias" />
    </>
  ),
};

const meuEstudo: Modulo = {
  id: "meu-estudo", n: "03", nome: "Meu Estudo", href: "/meu-plano-de-estudo", tema: "perola",
  corpo: (
    <>
      <Marca escura={false} />
      <i className="cm-fio" aria-hidden="true" />
      {/* Valor ilustrativo: ainda não há leitura do progresso real nesta seção */}
      <div className="cm-anel" role="img" aria-label="Exemplo ilustrativo de progresso: 85% concluído" data-placeholder>
        <b>85<small>%</small></b><span>Concluído</span><em>exemplo</em>
      </div>
      <h3 className="cm-tit" data-in>Meu Estudo<br />mais <em>inteligente</em></h3>
      <p className="cm-sub" data-in>Acompanhe seu progresso, planeje seus estudos e conquiste <b>seus objetivos</b>.</p>
      <ul className="cm-linhas cm-claras" data-in>
        {[
          ["Seu Desempenho", <ChartColumn key="1" />, "/desempenho"],
          ["Seu Plano de Estudos", <CalendarDays key="2" />, "/meu-plano-de-estudo"],
          ["Relatórios Detalhados", <ClipboardCheck key="3" />, "/meu-plano-de-estudo/desempenho"],
        ].map(([t, ic, h]) => (
          <li key={t as string}><Link href={h as string} className="cm-linha"><span className="cm-linha-ic" aria-hidden="true">{ic}</span><span>{t}</span><Seta /></Link></li>
        ))}
      </ul>
      <Cta href="/meu-plano-de-estudo" icone={<Activity strokeWidth={1.6} />} antes="Acessar" forte="Meu Estudo" />
    </>
  ),
};

export const MODULOS: Modulo[] = [concursos, materias, meuEstudo];
export { Fitas };
