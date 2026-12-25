import { computeGamification } from "@/domain/progress/gamification";
import { dashboard, studyStats } from "../fixtures";
import { Demo } from "./demo";

/** `?novo=1`: aluno que acabou de entrar. `?equipe=1`: administrador. */
export default async function Page({ searchParams }: { searchParams: Promise<{ novo?: string; equipe?: string }> }) {
  const { novo, equipe } = await searchParams;
  const s = novo ? { ...studyStats, answered: 0, correct: 0, activeDays: [], maxInDay: 0, themesPassed: 0, themesMastered: 0, modulesClosed: 0 } : studyStats;
  return (
    <Demo
      d={{
        email: "exemplo@nivelaprovado.dev", desde: novo ? "2026-10-10T09:00:00Z" : "2026-06-01T12:00:00Z", agora: "2026-10-10T12:00:00Z",
        campos: { nome: novo ? "" : "Rafael Alves", whatsapp: "", nascimento: "", frase: novo ? "" : "VOU CHEGAR EM VOCÊ. ABREU !!!", genero: novo ? "f" : "m", questoes: novo ? "" : "20", aulas: novo ? "" : "5" },
        fotoAluno: null, fotoPropria: null, g: computeGamification(s), temas: s.themesPassed, hoje: novo ? 0 : dashboard.today.answered, aulasSemana: novo ? 0 : dashboard.weekLessonsCompleted,
        plano: { nome: equipe ? "Vitalício" : "Gratuito", pago: !!equipe, linhas: equipe ? [{ t: "Válido até", v: "Sem vencimento" }] : [{ t: "Questões hoje", v: "Restam 7 de 20" }, { t: "Modo Jogo hoje", v: "Restam 5 de 5" }], texto: equipe ? "Seu plano é ilimitado: aulas, questões e Modo Jogo sem limite diário." : "No plano gratuito você estuda 1 aula, 20 questões e 5 questões do Modo Jogo por dia. Os planos pagos liberam tudo sem limite." },
        equipe: equipe ? { admin: true, itens: [{ href: "/admin/catalogo/enviar", label: "Catalogar aula" }, { href: "/banco/importar", label: "Cadastrar questões" }, { href: "/banco", label: "Banco de questões" }], notas: [{ id: "1", title: "Novo pedido de Raio-X", detail: "Aluno: exemplo", when: "hoje", href: "/admin" }] } : null,
        socio: false,
      }}
    />
  );
}
