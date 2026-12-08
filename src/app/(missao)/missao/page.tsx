import { requireUser } from "@/server/auth";
import { carregarMissao } from "@/server/services/missao";
import { getShellSummary, getStudySeconds, getStudyStats, listTrailProgress } from "@/server/queries";
import { CentralMissao } from "@/components/missao/central-missao";
import { cursosDoAluno } from "@/server/services/curso-acesso";

export const metadata = { title: "Central de Missão" };
export const dynamic = "force-dynamic";

/** Central de Missão (antiga home): Mentor, a pergunta e os quadrados dos concursos publicados e das matérias catalogadas. O restante do app segue nas rotas de sempre. */
export default async function MissaoPage({ searchParams }: { searchParams: Promise<{ curso?: string; folha?: string }> }) {
  const { curso, folha } = await searchParams;
  const user = await requireUser("/missao");
  // O plano pinta o menu inferior do celular (mesmas cores do resto do app); em paralelo, sem atrasar a home.
  const [dados, plano, indicadores, cursos] = await Promise.all([
    carregarMissao(user.id).catch(() => ({ primeiroNome: null, objetivo: null, materias: [], concursos: [] })),
    getShellSummary(user.email ?? null).then((r) => r.plan).catch(() => "gratuito" as const),
    // números reais do aluno (tempo de estudo, questões, acerto e aulas concluídas); se alguma consulta falhar, o campo some em vez de inventar
    Promise.all([getStudySeconds(), getStudyStats(), listTrailProgress()])
      .then(([segundos, stats, trilhas]) => {
        const aulas = Object.values(trilhas).reduce((a, t) => ({ done: a.done + t.done, total: a.total + t.total }), { done: 0, total: 0 });
        return {
          horas: Math.floor(segundos / 3600),
          questoes: stats.answered,
          aproveitamento: stats.answered > 0 ? Math.round((stats.correct / stats.answered) * 100) : null,
          concluido: aulas.total > 0 ? Math.round((aulas.done / aulas.total) * 100) : 0,
        };
      })
      .catch(() => null),
    cursosDoAluno(user.id).catch(() => [] as string[]),
  ]);
  return <CentralMissao {...dados} email={user.email} plano={plano} indicadores={indicadores} cursos={cursos} folhaInicial={folha === "materias" || folha === "concursos" ? folha : null} abrirCurso={curso && /^[0-9a-f-]{36}$/i.test(curso) ? curso : null} />;
}
