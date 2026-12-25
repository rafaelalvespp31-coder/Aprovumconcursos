import { getQuizHome, startRound, DAILY_GOAL } from "@/server/services/quiz";
import { getLives, mensagemTravado } from "@/server/services/game-lives";
import { tipoValido } from "@/domain/quiz/tipos";
import { QuizView } from "./quiz-view";
import { requireUser } from "@/server/auth";
import { getPlanUsage } from "@/server/services/plans";
import { UserFacingError } from "@/server/services/trails";
import { EstadoJogo } from "@/components/jogo/estado";

export const metadata = { title: "Modo Jogo" };

export default async function QuizPage({ searchParams }: { searchParams: Promise<{ tema?: string; tipo?: string }> }) {
  const sp = await searchParams;
  const tipo = tipoValido(sp.tipo);
  const home = await getQuizHome();
  if (!home.topics.length) {
    return (
      <EstadoJogo titulo="Ainda sem missões">Ainda não há conteúdos do catálogo com texto de lei para o Modo Jogo. Volte em breve.</EstadoJogo>
    );
  }
  // Tema escolhido, ou o de menor progresso.
  const chosen =
    home.topics.find((t) => t.id === sp.tema) ??
    [...home.topics].sort((a, b) => a.mastered / a.total - b.mastered / b.total)[0]!;
  const user = await requireUser("/quiz");
  const usage = await getPlanUsage(user.id);
  let round: Awaited<ReturnType<typeof startRound>> | null = null;
  let limit: string | null = null;
  let exhausted = false;
  let tipoUsado = tipo;
  try {
    try {
      round = await startRound(chosen.id, tipo);
    } catch (e) {
      // Link com um tipo que já não tem perguntas inéditas: abre o jogo misturado em vez de travar.
      if (e instanceof UserFacingError && e.code === "quiz_sem_tipo") { tipoUsado = "todas"; round = await startRound(chosen.id, "todas"); } else throw e;
    }
  } catch (e) {
    // Plano gratuito: as questões do dia acabaram; ou o aluno já respondeu todas as perguntas do jogo.
    if (!(e instanceof UserFacingError)) throw e;
    limit = e.message;
    exhausted = e.code === "quiz_exhausted";
    if (e.code === "quiz_locked") {
      const l = await getLives(user.id);
      limit = l.lockedUntil ? mensagemTravado(l.lockedUntil) : e.message;
      return (
        <EstadoJogo testid="jogo-sem-vidas" titulo={`Sem vidas (${l.max} de ${l.max} perdidas)`} acao={{ href: "/questoes", rotulo: "Estudar em Questões enquanto isso" }}>{limit}</EstadoJogo>
      );
    }
  }
  if (!round && exhausted) {
    return (
      <EstadoJogo testid="jogo-esgotado" titulo="Você zerou o Modo Jogo" acao={{ href: "/questoes", rotulo: "Ir para Questões" }}>{limit}</EstadoJogo>
    );
  }
  if (!round) {
    return (
      <EstadoJogo testid="limite-jogo" titulo="Modo Jogo travado até amanhã" acao={{ href: "/questoes", rotulo: "Estudar em Questões enquanto isso" }}>{limit}</EstadoJogo>
    );
  }
  return (
    <QuizView
        aviso={!usage.unlimited && usage.gameLeft !== null && (
          <p className="jg-cota" data-testid="cota-jogo">
            Plano gratuito: {usage.gameLeft === 1 ? "resta 1 questão" : `restam ${usage.gameLeft} questões`} no Modo Jogo hoje.
          </p>
        )}
        key={`${round.topic.id}:${tipoUsado}`} home={home} initialTipo={tipoUsado} initialRound={round} lives={round.lives.max} dailyGoal={DAILY_GOAL} />
  );
}
