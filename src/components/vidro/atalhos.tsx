"use client";
import { usePathname } from "next/navigation";
import { BookOpen, CalendarDays, ChartColumn, ClipboardList, CirclePlus, Gamepad2, LayoutGrid, Lightbulb, PenLine, RotateCcw, SquarePen, Target, TrendingUp, TriangleAlert, Trophy, Folders } from "lucide-react";
import { MenuVidro, type OpcaoVidro } from "./menu-vidro";

const I = { "aria-hidden": true } as const;
/** Quatro grupos de estudo; cada um vira uma cápsula com três ferramentas. Só rotas que já existem. */
const grupos = (b: string): OpcaoVidro[] => [
  { id: "estudar", rotulo: "Estudar", icone: <BookOpen {...I} />, ferramentas: [
    { id: "/trilhas", href: `${b}/trilhas`, rotulo: "Meu estudo", icone: <Folders {...I} /> },
    { id: "/meu-plano-de-estudo", href: `${b}/meu-plano-de-estudo`, rotulo: "Meu plano de estudo", icone: <CalendarDays {...I} /> },
    { id: "/revisoes", href: `${b}/revisoes`, rotulo: "Revisões", icone: <RotateCcw {...I} /> },
  ] },
  { id: "questoes", rotulo: "Questões", icone: <ClipboardList {...I} />, ferramentas: [
    { id: "/questoes/cadernos/novo", href: `${b}/questoes/cadernos/novo`, rotulo: "Novo caderno", icone: <CirclePlus {...I} /> },
    { id: "/questoes/cadernos", href: `${b}/questoes/cadernos`, rotulo: "Meus cadernos", icone: <ClipboardList {...I} /> },
    { id: "/quiz", href: `${b}/quiz`, rotulo: "Modo Jogo", icone: <Gamepad2 {...I} /> },
  ] },
  { id: "redacao", rotulo: "Redação", icone: <PenLine {...I} />, ferramentas: [
    { id: "/redacao/escrever", href: `${b}/redacao/escrever`, rotulo: "Escrever redação", icone: <SquarePen {...I} /> },
    { id: "/redacao/temas", href: `${b}/redacao/temas`, rotulo: "Temas", icone: <Lightbulb {...I} /> },
    { id: "/redacao/evolucao", href: `${b}/redacao/evolucao`, rotulo: "Evolução na redação", icone: <TrendingUp {...I} /> },
  ] },
  { id: "evolucao", rotulo: "Evolução", icone: <Target {...I} />, ferramentas: [
    { id: "/desempenho", href: `${b}/desempenho`, rotulo: "Desempenho", icone: <ChartColumn {...I} /> },
    { id: "/meu-plano-de-estudo/erros", href: `${b}/meu-plano-de-estudo/erros`, rotulo: "Meus erros", icone: <TriangleAlert {...I} /> },
    { id: "/concursos", href: `${b}/concursos`, rotulo: "Concursos", icone: <Trophy {...I} /> },
  ] },
];

/** Páginas de navegação. Aula, prova, escrita, jogo e a página da esfera ficam livres (têm barra própria ou pedem foco). */
const ONDE = [/^\/trilhas$/, /^\/questoes(\/cadernos)?$/, /^\/redacao(\/(temas|historico|evolucao|exercicios))?$/, /^\/concursos(\/lista)?$/, /^\/desempenho$/, /^\/revisoes$/, /^\/perfil$/, /^\/depoimentos$/, /^\/meu-plano-de-estudo(\/(cronograma|desempenho|erros|meu-dia))?$/];

export function AtalhosVidro({ basePath = "" }: { basePath?: string }) {
  const p = usePathname().slice(basePath.length) || "/";
  if (!ONDE.some((r) => r.test(p))) return null;
  const opcoes = grupos(basePath);
  const atual = opcoes.flatMap((o) => o.ferramentas ?? []).find((f) => f.id === p)?.id ?? null;
  return <div className="vd-doca"><MenuVidro rotulo="Atalhos" icone={<LayoutGrid {...I} />} opcoes={opcoes} atual={atual} /></div>;
}
