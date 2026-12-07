"use client";

import Link from "next/link";
import { type CSSProperties, type PointerEvent } from "react";
import { BookMarked, Brain, Calculator, Car, Gavel, Globe, HeartHandshake, Landmark, Laptop, MessageSquareMore, Scale, Shield, type LucideIcon } from "lucide-react";
import { dividirPorGrupo, filtrarMaterias, type GrupoMateria, type MateriaCatalogo } from "@/domain/missao/materias";
import { MateriasEstante, type Fita } from "@/components/aprovum-ai/materias-estante";
import "./materias-catalogo.css";
import "./catalogo-pagina.css";

const ICONES: Record<string, LucideIcon> = {
  lingua_portuguesa: MessageSquareMore,
  matematica: Calculator,
  raciocinio_logico: Brain,
  informatica: Laptop,
  direito_constitucional: Landmark,
  direito_administrativo: Scale,
  direito_penal: Gavel,
  direito_processual_penal: Scale,
  legislacao_especial: Shield,
  ctb_codigo_de_transito_brasileiro: Car,
  geopolitica: Globe,
  etica_e_cidadania: HeartHandshake,
  direitos_humanos: HeartHandshake,
};

/** Cada quadrado ganha uma cor própria (par claro/escuro), sempre a mesma para a mesma posição. */
const CORES: Array<[string, string]> = [
  ["#ff4d4d", "#8f0012"],
  ["#10d9a0", "#046b52"],
  ["#4d8dff", "#1b2f9c"],
  ["#b46bff", "#4a1a9c"],
  ["#ffb020", "#a24a00"],
  ["#22d3ee", "#0a5a78"],
  ["#ff5fa2", "#8a1450"],
  ["#9be53d", "#3b7510"],
];

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
export const estilo = (i: number): CSSProperties => ({ "--c1": CORES[i % CORES.length]![0], "--c2": CORES[i % CORES.length]![1], "--i": i }) as CSSProperties;
/** Recortes de arte do layout aprovado (public/home/catalogo): a matéria correspondente usa a sua; as de Direito usam a balança. */
const ARTES: Record<string, string> = {
  lingua_portuguesa: "lingua_portuguesa",
  matematica: "matematica",
  informatica: "informatica",
  etica_e_cidadania: "etica_e_cidadania",
  geopolitica: "geopolitica",
  raciocinio_logico: "raciocinio_logico",
  direito_constitucional: "etica_e_cidadania",
  direito_administrativo: "etica_e_cidadania",
  direito_penal: "etica_e_cidadania",
  direito_processual_penal: "etica_e_cidadania",
  direitos_humanos: "etica_e_cidadania",
};
export const arteDaMateria = (slug: string): string | null => (ARTES[slug] ? `/home/catalogo/${ARTES[slug]}.webp` : null);

export const iconeDaMateria = (slug: string): LucideIcon => ICONES[slug] ?? BookMarked;

/** O brilho segue o dedo/mouse dentro do quadrado (variáveis CSS, sem re-renderizar). */
export function seguir(e: PointerEvent<HTMLElement>) {
  const r = e.currentTarget.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width;
  const y = (e.clientY - r.top) / r.height;
  e.currentTarget.style.setProperty("--mx", `${Math.round(x * 100)}%`);
  e.currentTarget.style.setProperty("--my", `${Math.round(y * 100)}%`);
  e.currentTarget.style.setProperty("--rx", `${((0.5 - y) * 10).toFixed(1)}deg`);
  e.currentTarget.style.setProperty("--ry", `${((x - 0.5) * 12).toFixed(1)}deg`);
}
export function soltar(e: PointerEvent<HTMLElement>) {
  for (const v of ["--rx", "--ry"]) e.currentTarget.style.setProperty(v, "0deg");
}

/** Matérias do catálogo da plataforma, em dois grupos (básicas e específicas). Tocar num quadrado abre os assuntos e leva ao estudo. */
export function MateriasCatalogo({ materias, termo = "", grupos: mostrar = ["basicas", "especificas"] }: { materias: MateriaCatalogo[]; termo?: string; grupos?: GrupoMateria[] }) {
  if (!materias.length) return null;
  // A cor de cada matéria vem da posição no catálogo inteiro: não muda ao buscar.
  const posicao = new Map(materias.map((m, i) => [m.slug, i]));
  const grupos = dividirPorGrupo(filtrarMaterias(materias, termo));

  const lista = mostrar.flatMap((g) => grupos[g]);
  const fitas: Fita[] = lista.map((x) => ({ id: x.slug, nome: x.nome, pct: x.progresso ?? 0, topicos: x.assuntos.length, aulas: x.aulas, hue: ((posicao.get(x.slug) ?? 0) * 47 + 352) % 360 }));
  if (!fitas.length) return <p className="cat-vazio">Nenhuma matéria encontrada.</p>;
  return (
    <MateriasEstante
      fitas={fitas}
      detalhe={(f, fechar) => {
        const x = materias.find((y) => y.slug === f.id);
        if (!x) return null;
        return (
          <>
            {x.assuntos.map((a) => (
              <div key={a.titulo} className="me-top" style={{ ["--k" as string]: "#1F3FB0" }}>
                <b>{a.titulo}</b>
                <small><i />{plural(a.aulas, "aula", "aulas")}</small>
                <Link href={`/nova-trilha?modo=lista&materia=${encodeURIComponent(x.slug)}`} className="me-go" onClick={fechar}>Estudar</Link>
              </div>
            ))}
          </>
        );
      }}
    />
  );
}
