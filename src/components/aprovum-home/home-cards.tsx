"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { ASSETS } from "./assets";
import { CardArt } from "./card-art";

type Card = {
  id: string;
  titulo: string;
  desc: string;
  href: string;
  /** arte oficial; sem ela, composição gráfica própria (CardArt) */
  img?: string;
  pos?: string;
  art?: "redacao" | "aulas" | "jogo";
};

/** Destinos reais da plataforma (rotas do app). */
const CARDS: Card[] = [
  { id: "concursos", titulo: "CONCURSOS", desc: "Editais abertos e previstos para escolher a sua carreira.", href: "/concursos", img: ASSETS.concursos, pos: "42% 50%" },
  { id: "materias", titulo: "MATÉRIAS", desc: "Disciplinas organizadas para estudar do básico ao avançado.", href: "/nova-trilha?modo=lista", img: ASSETS.materias, pos: "46% 50%" },
  { id: "redacao", titulo: "LABORATÓRIO DE REDAÇÃO", desc: "Escreva, receba correção e evolua a cada texto.", href: "/redacao", art: "redacao" },
  { id: "aulas", titulo: "MINHAS AULAS", desc: "Retome de onde parou, módulo por módulo.", href: "/trilhas", art: "aulas" },
  { id: "jogo", titulo: "MODO JOGO", desc: "Treine questões em modo missão e suba de nível.", href: "/quiz", art: "jogo" },
  { id: "questoes", titulo: "QUESTÕES E SIMULADOS", desc: "Treine, avalie e acompanhe o seu desempenho.", href: "/questoes", img: ASSETS.questoes, pos: "50% 50%" },
];

/**
 * Seis cards funcionais da home. Dimensões (desktop) definidas em aprovum-home.css conforme a especificação:
 * área = tela − margem (~6%, 64–160 px) · espaço 22–40 px · largura = (área − 2 espaços) ÷ 3 ·
 * altura = min(altura − 460 px, 24% da largura) entre 340 e 640 px · cantos 36–50 px · painel 128–164 px · degradê 46–70 px.
 */
export function HomeCards() {
  const gridRef = useRef<HTMLUListElement>(null);

  // sombra dinâmica: acompanha o ponteiro sobre cada card
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid || window.matchMedia("(pointer: coarse)").matches) return;
    const move = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(".ahc");
      if (!card) return;
      const r = card.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;
      const ny = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--sx", (nx * -26).toFixed(1));
      card.style.setProperty("--sy", (ny * -16).toFixed(1));
      card.style.setProperty("--hx", `${((nx + 0.5) * 100).toFixed(0)}%`);
      card.style.setProperty("--hy", `${((ny + 0.5) * 100).toFixed(0)}%`);
    };
    const leave = (e: PointerEvent) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>(".ahc");
      if (!card) return;
      card.style.removeProperty("--sx");
      card.style.removeProperty("--sy");
    };
    grid.addEventListener("pointermove", move, { passive: true });
    grid.addEventListener("pointerout", leave, { passive: true });
    return () => {
      grid.removeEventListener("pointermove", move);
      grid.removeEventListener("pointerout", leave);
    };
  }, []);

  return (
    <section id="recursos" className="ahc-sec" aria-labelledby="h-cards">
      <div className="ahc-head">
        <p className="ah-eyebrow ah-rv"><i />TUDO NO MESMO LUGAR</p>
        <h2 id="h-cards" className="ah-h ah-h-md ah-rv"><span>ESCOLHA POR ONDE</span><span><b>COMEÇAR.</b></span></h2>
      </div>
      <ul ref={gridRef} className="ahc-grid">
        {CARDS.map((c, i) => (
          <li key={c.id} className="ah-rv" style={{ "--i": i } as React.CSSProperties}>
            <Link href={c.href} className="ahc" data-card={c.id} data-testid={`home-card-${c.id}`}>
              <span className="ahc-img" aria-hidden>
                {c.img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.img} alt="" loading="lazy" decoding="async" width={1672} height={941} style={{ objectPosition: c.pos }} />
                ) : (
                  <CardArt kind={c.art!} />
                )}
              </span>
              <span className="ahc-panel">
                <span className="ahc-txt">
                  <b>{c.titulo}</b>
                  <small>{c.desc}</small>
                </span>
                <span className="ahc-go" aria-hidden><ArrowUpRight /></span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
