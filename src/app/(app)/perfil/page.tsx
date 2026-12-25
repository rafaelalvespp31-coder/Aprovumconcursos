import { getDashboard, getProfile, getStudyStats } from "@/server/queries";
import { requireUser } from "@/server/auth";
import { computeGamification } from "@/domain/progress/gamification";
import { getPartnerStatus } from "@/server/services/partner";
import { getMyAvatarGender, loadMyAvatar } from "@/server/services/avatar";
import { getBankRoles } from "@/server/services/bank";
import { signOut } from "../../(auth)/actions";
import type { AdminItem, AdminNote } from "./painel-admin";
import { getProfilePhoto } from "@/server/services/profile-photo";
import { cookies } from "next/headers";
import { Perfil } from "@/components/perfil-cracha/perfil";
import { BotaoSair } from "@/components/perfil-cracha/conta";
import type { PlanoInfo } from "@/components/perfil-cracha/tipos";
import { formatWhatsapp } from "@/domain/contact/whatsapp";
import { normalizeCouponCode } from "@/domain/partners/coupon";
import { PARTNER_COOKIE } from "@/server/services/referrals";
import { mpConfigured } from "@/server/services/payments";
import { listRaioXRequests, studentLabel } from "@/server/services/strategic";
import { getPlanUsage } from "@/server/services/plans";
import { FREE_LIMITS, PERIOD_LABELS, PLAN_LABELS, effectivePlan, type BillingPeriod } from "@/domain/plans/limits";

export const metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [{ profile, subscription }, stats, dash, roles, usage, partner, avatarGender, avatar, fotoAluno] = await Promise.all([getProfile(), getStudyStats(), getDashboard(), getBankRoles(user.id), getPlanUsage(user.id), getPartnerStatus(user.id), getMyAvatarGender(user.id).catch(() => null), loadMyAvatar(user.id).catch(() => null), getProfilePhoto(user.id).catch(() => null)]);
  const pedidos = roles.admin ? await listRaioXRequests({ onlyPending: true, limit: 50 }).catch(() => []) : [];
  const notes: AdminNote[] = pedidos.map((r) => ({
    id: r.prepId, title: `Novo pedido de Raio-X: ${r.examName}`,
    detail: `Aluno: ${studentLabel(r)}${[r.role, r.board, r.year].filter(Boolean).length ? ` · ${[r.role, r.board, r.year].filter(Boolean).join(" · ")}` : ""}`,
    when: new Date(r.createdAt).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short" }), href: `/admin/estrategico/importar?exam=${r.examId}`,
  }));
  const staff = roles.admin || roles.autor || roles.revisor;
  const adminItems: AdminItem[] = [
    ...(roles.admin ? [{ href: "/admin/catalogo/enviar", label: "Catalogar aula" }] : []),
    { href: "/banco/importar", label: "Cadastrar questões" },
    { href: "/banco", label: "Banco de questões" },
    ...(roles.admin ? [
      { href: "/admin/catalogo", label: "Catálogo" }, { href: "/admin/catalogo/plano", label: "Plano de tópicos" }, { href: "/admin/catalogo/banners", label: "Banners" },
      { href: "/admin/fila", label: "Fila da IA" }, { href: "/admin/alunos", label: "Alunos e planos" }, { href: "/admin/avatares", label: "Avatares" },
      { href: "/admin/concursos", label: "Concursos" }, { href: "/admin/estrategico", label: "Estratégico", badge: notes.length }, { href: "/admin/editais", label: "Editais" }, { href: "/admin/redacao", label: "Redação Elite" }, { href: "/admin/feedbacks", label: "Feedbacks" },
      { href: "/admin/aprovados", label: "Aprovados" }, { href: "/admin/depoimentos", label: "Depoimentos" }, { href: "/admin/socio", label: "Sócio admin" },
    ] : []),
  ];
  const sub = subscription as unknown as { plan_id: string; status: string; current_period_end?: string | null; billing_period?: string | null } | null;
  const eff = effectivePlan(sub ? { planId: sub.plan_id, status: sub.status, currentPeriodEnd: sub.current_period_end ?? null } : null);
  const dia = (iso: string) => new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const plano: PlanoInfo = {
    nome: PLAN_LABELS[eff.planId], pago: eff.paid || usage.paid,
    linhas: [
      ...(eff.paid && sub?.billing_period ? [{ t: "Período", v: PERIOD_LABELS[sub.billing_period as BillingPeriod] ?? "" }] : []),
      ...(eff.paid ? [{ t: "Válido até", v: sub?.current_period_end ? dia(sub.current_period_end) : "Sem vencimento" }] : []),
      ...(eff.state === "expirado" ? [{ t: "Plano pago", v: `Vencido em ${dia(sub!.current_period_end!)}`, alerta: true }] : []),
      ...(usage.unlimited ? [] : [{ t: "Questões hoje", v: `Restam ${usage.questionsLeft} de ${FREE_LIMITS.questionsPerDay}` }, { t: "Modo Jogo hoje", v: `Restam ${usage.gameLeft} de ${FREE_LIMITS.gameQuestionsPerDay}` }]),
    ],
    texto: usage.promoUntil && !usage.paid
      ? `Degustação premium ativa até ${new Date(usage.promoUntil).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}: tudo liberado, sem limite diário. Depois você volta ao seu plano, sem perder nada do que estudou.`
      : usage.unlimited
        ? "Seu plano é ilimitado: aulas, questões e Modo Jogo sem limite diário."
        : `No plano gratuito você estuda ${FREE_LIMITS.lessonsPerDay} aula, ${FREE_LIMITS.questionsPerDay} questões e ${FREE_LIMITS.gameQuestionsPerDay} questões do Modo Jogo por dia. Os planos pagos liberam tudo sem limite.`,
  };
  const pr = profile as { created_at?: string; whatsapp?: string | null; motto?: string | null; birth_date?: string | null } | null, art = avatar?.portrait ?? null;
  const chave = process.env.NEXT_PUBLIC_MERCADO_PAGO_PUBLIC_KEY?.trim();
  const mp = chave && mpConfigured() ? { publicKey: chave, email: user.email ?? null, refCupom: normalizeCouponCode((await cookies()).get(PARTNER_COOKIE)?.value) } : null;
  return (
    <Perfil
      mp={mp}
      sair={<form action={signOut}><BotaoSair /></form>}
      d={{
        email: user.email ?? null, desde: pr?.created_at ?? null, agora: new Date().toISOString(),
        campos: { nome: profile?.display_name ?? "", whatsapp: formatWhatsapp(pr?.whatsapp), nascimento: pr?.birth_date ?? "", frase: pr?.motto ?? "", genero: avatarGender ?? "m", questoes: String(profile?.daily_questions_goal ?? ""), aulas: String(profile?.weekly_lessons_goal ?? "") },
        fotoAluno,
        fotoPropria: art ? { src: art.src, aspecto: art.aspect, eixo: art.centerX, parte: 1, corte: Math.max(0.14, Math.min(0.32, art.waistY * 0.415)) } : null,
        g: computeGamification(stats), temas: stats.themesPassed, hoje: dash.today.answered, aulasSemana: dash.weekLessonsCompleted,
        plano, equipe: staff ? { admin: !!roles.admin, itens: adminItems, notas: notes } : null, socio: !!(partner.isPartner && partner.active),
      }}
    />
  );
}
