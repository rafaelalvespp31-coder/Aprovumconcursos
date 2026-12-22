import Link from "next/link";
import Image from "next/image";

/**
 * Os três módulos. A face de cada cartão é a arte aprovada (recorte fiel da referência, com transparência real);
 * por cima ficam áreas clicáveis em HTML (links verdadeiros, com nome acessível), posicionadas em % da arte.
 */
type Alvo = { rotulo: string; href: string; caixa: [number, number, number, number]; tipo: "tile" | "linha" | "cta" };
export type Modulo = { id: string; n: string; nome: string; face: string; w: number; h: number; alt: string; alvos: Alvo[]; extra?: "ilustrativo" };

export const MODULOS: Modulo[] = [
  {
    id: "concursos", n: "01", nome: "Concursos", face: "/modulos/face-concursos.webp", w: 529, h: 855,
    alt: "Concursos em destaque: as melhores oportunidades para a sua carreira",
    alvos: [
      { rotulo: "Carreiras Policiais", href: "/concursos", caixa: [62, 358, 223, 154], tipo: "tile" },
      { rotulo: "Concursos Federais", href: "/concursos", caixa: [302, 362, 198, 148], tipo: "tile" },
      { rotulo: "Concursos Estaduais", href: "/concursos", caixa: [62, 520, 223, 145], tipo: "tile" },
      { rotulo: "Concursos Municipais", href: "/concursos", caixa: [302, 525, 198, 140], tipo: "tile" },
      { rotulo: "Explorar Concursos", href: "/concursos", caixa: [62, 690, 436, 98], tipo: "cta" },
    ],
  },
  {
    id: "materias", n: "02", nome: "Matérias", face: "/modulos/face-materias.webp", w: 518, h: 857,
    alt: "Matérias com profundidade: estudo completo e organizado por disciplinas",
    alvos: [
      { rotulo: "Direito Constitucional", href: "/materias", caixa: [75, 390, 381, 54], tipo: "linha" },
      { rotulo: "Direito Penal", href: "/materias", caixa: [75, 445, 381, 54], tipo: "linha" },
      { rotulo: "Legislação Especial", href: "/materias", caixa: [75, 498, 381, 54], tipo: "linha" },
      { rotulo: "Raciocínio Lógico", href: "/materias", caixa: [75, 551, 381, 54], tipo: "linha" },
      { rotulo: "Informática", href: "/materias", caixa: [75, 604, 381, 48], tipo: "linha" },
      { rotulo: "E muito mais", href: "/materias", caixa: [75, 652, 381, 42], tipo: "linha" },
      { rotulo: "Acessar Matérias", href: "/materias", caixa: [69, 705, 410, 92], tipo: "cta" },
    ],
  },
  {
    id: "meu-estudo", n: "03", nome: "Meu Estudo", face: "/modulos/face-meu-estudo.webp", w: 540, h: 878,
    alt: "Meu Estudo mais inteligente: acompanhe seu progresso, planeje seus estudos e conquiste seus objetivos. Exemplo ilustrativo: 85% concluído",
    extra: "ilustrativo",
    alvos: [
      { rotulo: "Seu Desempenho", href: "/desempenho", caixa: [35, 428, 455, 90], tipo: "linha" },
      { rotulo: "Seu Plano de Estudos", href: "/meu-plano-de-estudo", caixa: [35, 524, 455, 82], tipo: "linha" },
      { rotulo: "Relatórios Detalhados", href: "/meu-plano-de-estudo/desempenho", caixa: [35, 610, 455, 82], tipo: "linha" },
      { rotulo: "Acessar Meu Estudo", href: "/trilhas", caixa: [48, 715, 445, 86], tipo: "cta" },
    ],
  },
];

export function Face({ m }: { m: Modulo }) {
  return (
    <>
      <Image className="cmod-face" src={m.face} alt={m.alt} width={m.w * 2} height={m.h * 2} sizes="(min-width: 1000px) 360px, 330px" unoptimized draggable={false} />
      {m.extra === "ilustrativo" && <span className="cmod-ilus" aria-hidden="true" style={{ left: `${(389 / m.w) * 100}%`, top: `${(404 / m.h) * 100}%` }}>exemplo ilustrativo</span>}
      {m.alvos.map((a) => (
        <Link
          key={a.rotulo}
          href={a.href}
          className="cmod-alvo"
          data-tipo={a.tipo}
          aria-label={a.rotulo}
          style={{ left: `${(a.caixa[0] / m.w) * 100}%`, top: `${(a.caixa[1] / m.h) * 100}%`, width: `${(a.caixa[2] / m.w) * 100}%`, height: `${(a.caixa[3] / m.h) * 100}%` }}
        >
          {/* recorte da própria arte: é ele que salta em relevo (a face embaixo não muda) */}
          <i
            className="cmod-peca"
            aria-hidden="true"
            style={{
              backgroundSize: `${(m.w / a.caixa[2]) * 100}% ${(m.h / a.caixa[3]) * 100}%`,
              backgroundPosition: `${(a.caixa[0] / (m.w - a.caixa[2])) * 100}% ${(a.caixa[1] / (m.h - a.caixa[3])) * 100}%`,
            }}
          />
        </Link>
      ))}
    </>
  );
}
