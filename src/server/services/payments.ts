import "server-only";
import { sendPushToAudience } from "./push";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { createAdminClient } from "../supabase";
import { logEvent } from "../observability";
import { UserFacingError, enforceRateLimit } from "./trails";
import { OFFERS, isOfferKey, type OfferKey } from "@/domain/plans/offers";
import { CURSO_OFFER, type CursoOferta } from "@/domain/plans/curso";
import { accessEnd, isValidCpf, mapStatus, toCents, type PayStatus } from "@/domain/payments/mercadopago";
import { effectivePlan } from "@/domain/plans/limits";
import { cancelOnRefund, rewardOnPurchase } from "./referral";
import { recordRedemption, resolveCoupon, syncRedemption } from "./coupons";
import { REDACAO_LABEL, REDACAO_OFFER, REDACAO_PRICE_CENTS } from "@/domain/payments/redacao";
import { validarParaEnvio } from "@/domain/redacao/texto";

/** Configuração do Mercado Pago (o Access Token fica só no servidor). */
export function mpConfigured(): boolean {
  return !!process.env.MERCADO_PAGO_ACCESS_TOKEN;
}
function payments(): Payment {
  const token = process.env.MERCADO_PAGO_ACCESS_TOKEN;
  if (!token) throw new UserFacingError("O pagamento online ainda não está disponível. Tente mais tarde.", "mp_not_configured");
  return new Payment(new MercadoPagoConfig({ accessToken: token, options: { timeout: 15000 } }));
}
const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "https://aprovumconcursos.com.br").replace(/\/$/, "");

interface Row {
  id: string;
  user_id: string;
  offer: OfferKey | typeof REDACAO_OFFER | typeof CURSO_OFFER;
  contest_id: string | null;
  submission_id: string | null;
  amount_cents: number;
  status: PayStatus;
  mp_payment_id: number | null;
  mp_status: string | null;
  mp_status_detail: string | null;
  method: string | null;
  installments: number | null;
  total_paid_cents: number | null;
  pix_qr_code: string | null;
  pix_qr_base64: string | null;
  pix_expires_at: string | null;
  approved_at: string | null;
  applied_at: string | null;
  created_at: string;
}
const COLS = "id, user_id, offer, contest_id, submission_id, amount_cents, status, mp_payment_id, mp_status, mp_status_detail, method, installments, total_paid_cents, pix_qr_code, pix_qr_base64, pix_expires_at, approved_at, applied_at, created_at";

/** Resposta do Mercado Pago (só os campos que usamos). */
interface MpPayment {
  id?: number;
  status?: string;
  status_detail?: string;
  currency_id?: string;
  transaction_amount?: number;
  external_reference?: string;
  payment_method_id?: string;
  payment_type_id?: string;
  installments?: number;
  date_approved?: string | null;
  date_of_expiration?: string | null;
  transaction_details?: { total_paid_amount?: number };
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string } };
}

const str = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export interface CreateInput {
  offer: unknown;
  formData: unknown;
  /** Identificador do dispositivo (antifraude do Mercado Pago). */
  deviceId?: unknown;
  /** IP do comprador (antifraude do Mercado Pago). */
  ip?: string | null;
  email: string | null;
  /** Concurso do curso (só para offer = "curso"). */
  contestId?: unknown;
  /** Redação que será corrigida (só para offer = "redacao"). */
  submissionId?: unknown;
  /** Código do cupom de parceiro (opcional). O desconto é calculado aqui, no servidor. */
  coupon?: unknown;
  /** Origem guardada pelo link do parceiro (cookies do servidor). */
  refCode?: string | null;
  visitorId?: string | null;
}

export interface PublicPayment {
  id: string;
  offer: OfferKey | typeof REDACAO_OFFER | typeof CURSO_OFFER;
  submissionId: string | null;
  status: PayStatus;
  method: string | null;
  installments: number | null;
  amountCents: number;
  totalPaidCents: number | null;
  statusDetail: string | null;
  pix: { qrCode: string; qrBase64: string | null; expiresAt: string | null } | null;
  createdAt: string;
}

function toPublic(r: Row): PublicPayment {
  return {
    id: r.id,
    offer: r.offer,
    submissionId: r.submission_id,
    status: r.status,
    method: r.method,
    installments: r.installments,
    amountCents: r.amount_cents,
    totalPaidCents: r.total_paid_cents,
    statusDetail: r.mp_status_detail,
    pix: r.status === "pendente" && r.pix_qr_code ? { qrCode: r.pix_qr_code, qrBase64: r.pix_qr_base64, expiresAt: r.pix_expires_at } : null,
    createdAt: r.created_at,
  };
}

/** Cria o pagamento no Mercado Pago. O valor vem do catálogo do servidor, nunca do navegador. */
export async function createPayment(userId: string, input: CreateInput): Promise<PublicPayment> {
  if (input.offer === REDACAO_OFFER) return createRedacaoPayment(userId, input);
  const curso = input.offer === CURSO_OFFER ? await ofertaDoCurso(input.contestId) : null;
  if (!curso && !isOfferKey(input.offer)) throw new UserFacingError("Plano inválido.", "invalid_plan");
  const offer = curso ? CURSO_OFFER : (input.offer as OfferKey);
  const fd = (input.formData && typeof input.formData === "object" ? input.formData : {}) as Record<string, unknown>;
  const methodId = str(fd.payment_method_id, 40).toLowerCase();
  if (!/^[a-z0-9_]{2,40}$/.test(methodId)) throw new UserFacingError("Escolha a forma de pagamento.", "invalid_input");
  const isPix = methodId === "pix";
  const token = str(fd.token, 200);
  if (!isPix && !token) throw new UserFacingError("Dados do cartão incompletos.", "invalid_input");
  const installments = isPix ? 1 : Number(fd.installments);
  if (!Number.isInteger(installments) || installments < 1 || installments > 12) throw new UserFacingError("Parcelamento inválido.", "invalid_input");
  const payerIn = (fd.payer && typeof fd.payer === "object" ? fd.payer : {}) as Record<string, unknown>;
  const email = str(payerIn.email, 120) || input.email || "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new UserFacingError("Informe um e-mail válido para o pagamento.", "invalid_input");
  const idIn = (payerIn.identification && typeof payerIn.identification === "object" ? payerIn.identification : null) as Record<string, unknown> | null;
  const identification = idIn && str(idIn.number, 20) ? { type: str(idIn.type, 10) || "CPF", number: str(idIn.number, 20).replace(/\D/g, "") } : undefined;

  // PIX: o CPF do pagador é obrigatório (o antifraude do Mercado Pago recusa PIX sem ele).
  if (isPix && !isValidCpf(identification?.number)) throw new UserFacingError("Informe um CPF válido para gerar o PIX.", "invalid_input");

  await enforceRateLimit(userId, "pay_create", 8);
  const price = curso ? { label: `Curso ${curso.nome}`, cents: curso.priceCents } : OFFERS[offer as OfferKey];
  const db = createAdminClient();
  if (curso && (await db.from("course_access").select("user_id").eq("user_id", userId).eq("contest_id", curso.contestId).maybeSingle()).data) throw new UserFacingError("Você já tem este curso.", "already_owned");
  // Cupom de parceiro: conferido de novo aqui (nunca confia no valor que o navegador mostrou). Desconto só sobre o preço vigente do plano. O curso não usa cupom.
  const couponCode = !curso && typeof input.coupon === "string" ? input.coupon.trim() : "";
  const resolved = couponCode ? await resolveCoupon(couponCode, offer as OfferKey, userId) : null;
  const amountCents = resolved ? resolved.quote.finalCents : price.cents;
  const ins = await db
    .from("mp_payments")
    .insert({ user_id: userId, offer, ...(curso ? { contest_id: curso.contestId } : {}), amount_cents: amountCents, list_amount_cents: price.cents, discount_cents: resolved?.quote.discountCents ?? 0, coupon_id: resolved?.coupon.id ?? null, method: isPix ? "pix" : "cartao", installments })
    .select(COLS)
    .single();
  if (ins.error || !ins.data) throw new Error(ins.error?.message ?? "falha ao registrar o pagamento");
  const row = ins.data as unknown as Row;
  if (resolved) {
    try {
      await recordRedemption(row.id, userId, resolved, input.visitorId, input.refCode);
    } catch (e) {
      await db.from("mp_payments").update({ status: "cancelado", mp_status: "error", mp_status_detail: "falha ao registrar o cupom", updated_at: new Date().toISOString() }).eq("id", row.id);
      throw e;
    }
  }

  // Dados que o antifraude do Mercado Pago usa para confiar no pagamento: nome do pagador e dispositivo.
  const prof = await db.from("profiles").select("display_name, created_at, whatsapp").eq("id", userId).maybeSingle();
  const fullName = str(prof.data?.display_name, 80);
  const [firstName, ...rest] = fullName.split(/\s+/).filter(Boolean);
  const lastName = rest.join(" ");
  const deviceId = str(input.deviceId, 120).replace(/[^\w.\-:]/g, "");
  // Mais sinais reais do comprador melhoram a análise de risco: telefone, data de cadastro e IP.
  let digits = str((prof.data as { whatsapp?: unknown } | null)?.whatsapp, 25).replace(/\D/g, "");
  if (digits.length >= 12 && digits.startsWith("55")) digits = digits.slice(2);
  const phone = digits.length === 10 || digits.length === 11 ? { area_code: digits.slice(0, 2), number: digits.slice(2) } : undefined;
  const cadastro = (prof.data as { created_at?: unknown } | null)?.created_at;
  const registration = typeof cadastro === "string" && !Number.isNaN(Date.parse(cadastro)) ? new Date(cadastro).toISOString() : undefined;
  const ip = str(input.ip, 60).replace(/[^0-9a-fA-F:.]/g, "");

  let mp: MpPayment;
  try {
    const body: Record<string, unknown> = {
      transaction_amount: amountCents / 100,
      description: `APROVUM — ${price.label}`,
      payment_method_id: methodId,
      installments,
      payer: { email, ...(firstName ? { first_name: firstName } : {}), ...(lastName ? { last_name: lastName } : {}), ...(identification ? { identification } : {}) },
      additional_info: {
        items: [{ id: offer, title: `APROVUM — ${price.label}`, description: curso ? `Curso completo do concurso ${curso.nome}` : `Acesso à plataforma APROVUM (${price.label})`, category_id: "learnings", quantity: 1, unit_price: amountCents / 100 }],
        ...(firstName || phone || registration ? { payer: { ...(firstName ? { first_name: firstName } : {}), ...(lastName ? { last_name: lastName } : {}), ...(phone ? { phone } : {}), ...(registration ? { registration_date: registration } : {}) } } : {}),
        ...(ip ? { ip_address: ip } : {}),
      },
      external_reference: row.id,
      notification_url: `${siteUrl()}/api/webhooks/mercadopago`,
      statement_descriptor: "APROVUM",
      metadata: { user_id: userId, offer, ...(curso ? { contest_id: curso.contestId } : {}), ...(resolved ? { coupon: resolved.coupon.code } : {}) },
    };
    if (!isPix) {
      body.token = token;
      const issuer = str(fd.issuer_id, 20);
      if (/^\d+$/.test(issuer)) body.issuer_id = Number(issuer);
    } else {
      body.date_of_expiration = new Date(Date.now() + 60 * 60 * 1000).toISOString().replace("Z", "-00:00");
    }
    mp = (await payments().create({ body: body as never, requestOptions: { idempotencyKey: row.id, ...(deviceId ? { meliSessionId: deviceId } : {}) } })) as MpPayment;
  } catch (e) {
    const err = e as { message?: string; error?: string; status?: number; cause?: unknown };
    // Motivo devolvido pelo Mercado Pago (sem dados sensíveis): ajuda a diagnosticar no banco.
    let why = String(err?.message ?? e);
    try {
      const c = Array.isArray(err?.cause) ? (err.cause as Array<{ code?: unknown; description?: unknown }>).map((x) => `${x?.code ?? ""}:${x?.description ?? ""}`).join(" | ") : "";
      why = `${err?.status ?? ""} ${why} ${c}`.trim();
    } catch {
      /* mantém a mensagem simples */
    }
    await db.from("mp_payments").update({ status: "recusado", mp_status: "error", mp_status_detail: why.slice(0, 280), updated_at: new Date().toISOString() }).eq("id", row.id);
    await logEvent("payments.create.failed", { error: why.slice(0, 300) });
    if (e instanceof UserFacingError) throw e;
    throw new UserFacingError("Não foi possível processar o pagamento. Confira os dados e tente novamente.", "payment_failed");
  }
  const updated = await recordFromMp(row, mp);
  return toPublic(updated);
}


/**
 * Correção avulsa de redação (plano gratuito): R$ 5,00 por redação, só PIX. O valor é o do servidor.
 * Reaproveita o PIX ainda válido da mesma redação (abrir a página de novo não gera outra cobrança)
 * e devolve o pagamento aprovado se a redação já foi paga.
 */
async function createRedacaoPayment(userId: string, input: CreateInput): Promise<PublicPayment> {
  const submissionId = typeof input.submissionId === "string" ? input.submissionId : "";
  if (!/^[0-9a-f-]{36}$/i.test(submissionId)) throw new UserFacingError("Redação inválida.", "invalid_input");
  const db = createAdminClient();
  const sub = await db.from("writing_submissions").select("id, body, status").eq("id", submissionId).eq("user_id", userId).maybeSingle();
  if (!sub.data) throw new UserFacingError("Redação não encontrada.", "not_found");
  if (!["rascunho", "falhou"].includes(sub.data.status as string)) throw new UserFacingError("Esta redação já foi enviada para correção.", "locked");
  const v = validarParaEnvio(sub.data.body as string);
  if (!v.ok) throw new UserFacingError(v.error, "invalid");

  const prev = await db.from("mp_payments").select(COLS).eq("user_id", userId).eq("offer", REDACAO_OFFER).eq("submission_id", submissionId).in("status", ["aprovado", "pendente"]).order("created_at", { ascending: false }).limit(5);
  const rows = (prev.data ?? []) as unknown as Row[];
  const paid = rows.find((r) => r.status === "aprovado");
  if (paid) return toPublic(paid);
  const open = rows.find((r) => r.pix_qr_code && r.pix_expires_at && Date.parse(r.pix_expires_at) > Date.now() + 2 * 60 * 1000);
  if (open) return toPublic(open);

  const fd = (input.formData && typeof input.formData === "object" ? input.formData : {}) as Record<string, unknown>;
  const payerIn = (fd.payer && typeof fd.payer === "object" ? fd.payer : {}) as Record<string, unknown>;
  const email = str(payerIn.email, 120) || input.email || "";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new UserFacingError("Informe um e-mail válido para o pagamento.", "invalid_input");
  const idIn = (payerIn.identification && typeof payerIn.identification === "object" ? payerIn.identification : null) as Record<string, unknown> | null;
  const cpf = idIn ? str(idIn.number, 20).replace(/\D/g, "") : "";
  // O antifraude do Mercado Pago recusa PIX sem o CPF do pagador.
  if (!isValidCpf(cpf)) throw new UserFacingError("Informe um CPF válido para gerar o PIX.", "invalid_input");

  await enforceRateLimit(userId, "pay_create", 8);
  const ins = await db.from("mp_payments").insert({ user_id: userId, offer: REDACAO_OFFER, submission_id: submissionId, amount_cents: REDACAO_PRICE_CENTS, list_amount_cents: REDACAO_PRICE_CENTS, discount_cents: 0, method: "pix", installments: 1 }).select(COLS).single();
  if (ins.error || !ins.data) throw new Error(ins.error?.message ?? "falha ao registrar o pagamento");
  const row = ins.data as unknown as Row;

  const prof = await db.from("profiles").select("display_name").eq("id", userId).maybeSingle();
  const [firstName, ...rest] = str(prof.data?.display_name, 80).split(/\s+/).filter(Boolean);
  const lastName = rest.join(" ");
  const deviceId = str(input.deviceId, 120).replace(/[^\w.\-:]/g, "");
  const ip = str(input.ip, 60).replace(/[^0-9a-fA-F:.]/g, "");
  let mp: MpPayment;
  try {
    const body: Record<string, unknown> = {
      transaction_amount: REDACAO_PRICE_CENTS / 100,
      description: `APROVUM — ${REDACAO_LABEL}`,
      payment_method_id: "pix",
      installments: 1,
      payer: { email, ...(firstName ? { first_name: firstName } : {}), ...(lastName ? { last_name: lastName } : {}), identification: { type: "CPF", number: cpf } },
      additional_info: {
        items: [{ id: REDACAO_OFFER, title: `APROVUM — ${REDACAO_LABEL}`, description: "Correção de uma redação pela IA da APROVUM", category_id: "learnings", quantity: 1, unit_price: REDACAO_PRICE_CENTS / 100 }],
        ...(ip ? { ip_address: ip } : {}),
      },
      external_reference: row.id,
      notification_url: `${siteUrl()}/api/webhooks/mercadopago`,
      statement_descriptor: "APROVUM",
      metadata: { user_id: userId, offer: REDACAO_OFFER, submission_id: submissionId },
      date_of_expiration: new Date(Date.now() + 60 * 60 * 1000).toISOString().replace("Z", "-00:00"),
    };
    mp = (await payments().create({ body: body as never, requestOptions: { idempotencyKey: row.id, ...(deviceId ? { meliSessionId: deviceId } : {}) } })) as MpPayment;
  } catch (e) {
    const err = e as { message?: string; status?: number };
    const why = `${err?.status ?? ""} ${String(err?.message ?? e)}`.trim();
    await db.from("mp_payments").update({ status: "recusado", mp_status: "error", mp_status_detail: why.slice(0, 280), updated_at: new Date().toISOString() }).eq("id", row.id);
    await logEvent("payments.create.failed", { error: why.slice(0, 300), offer: REDACAO_OFFER });
    if (e instanceof UserFacingError) throw e;
    throw new UserFacingError("Não foi possível gerar o PIX agora. Tente novamente.", "payment_failed");
  }
  return toPublic(await recordFromMp(row, mp));
}

/** Grava o que o Mercado Pago informou e, se aprovado e conferido, libera o plano. */
async function recordFromMp(row: Row, mp: MpPayment): Promise<Row> {
  const db = createAdminClient();
  const status = mapStatus(mp.status);
  const amountOk = toCents(mp.transaction_amount) === row.amount_cents && (mp.currency_id ?? "BRL") === "BRL";
  const qr = mp.point_of_interaction?.transaction_data;
  const upd = {
    mp_payment_id: typeof mp.id === "number" ? mp.id : row.mp_payment_id,
    mp_status: mp.status ?? null,
    mp_status_detail: mp.status_detail ?? null,
    method: mp.payment_method_id === "pix" ? "pix" : (mp.payment_type_id ?? row.method),
    installments: mp.installments ?? row.installments,
    total_paid_cents: toCents(mp.transaction_details?.total_paid_amount),
    pix_qr_code: qr?.qr_code ?? row.pix_qr_code,
    pix_qr_base64: qr?.qr_code_base64 ?? row.pix_qr_base64,
    pix_expires_at: mp.date_of_expiration ?? row.pix_expires_at,
    // Valor ou moeda diferentes do pedido: nunca vira aprovado.
    status: status === "aprovado" && !amountOk ? ("pendente" as PayStatus) : status,
    approved_at: status === "aprovado" && amountOk ? (mp.date_approved ?? new Date().toISOString()) : row.approved_at,
    updated_at: new Date().toISOString(),
  };
  if (status === "aprovado" && !amountOk) await logEvent("payments.amount_mismatch", { paymentId: row.id, mp: mp.transaction_amount, expected: row.amount_cents });
  const { data, error } = await db.from("mp_payments").update(upd).eq("id", row.id).select(COLS).single();
  if (error || !data) throw new Error(error?.message ?? "falha ao atualizar o pagamento");
  const out = data as unknown as Row;
  await syncRedemption(out.id, out.status, out.approved_at);
  if (out.offer === REDACAO_OFFER) {
    // Correção avulsa: não mexe na assinatura. Aprovado = a redação pode ser enviada (ver redacaoPaga).
    if (out.status === "aprovado" && !row.approved_at) await sendPushToAudience("admins", { title: "Correção de redação paga", body: "R$ 5,00 · PIX", url: "/admin/pagamentos", tag: `pago-${row.id}` }).catch(() => undefined);
    return out;
  }
  if (out.status === "aprovado") await activate(out);
  else if (out.status === "reembolsado" && out.applied_at) await revoke(out);
  return out;
}

/** Libera o plano uma única vez (idempotente): quem "reivindica" o applied_at é quem aplica. */
async function activate(row: Row): Promise<void> {
  if (row.offer === REDACAO_OFFER) return;
  if (row.offer === CURSO_OFFER) return activateCurso(row);
  const db = createAdminClient();
  const claim = await db.from("mp_payments").update({ applied_at: new Date().toISOString() }).eq("id", row.id).eq("status", "aprovado").is("applied_at", null).select("id");
  if (claim.error) throw new Error(claim.error.message);
  if (!claim.data?.length) return; // já aplicado
  try {
    const { data: cur } = await db.from("subscriptions").select("plan_id, status, current_period_end").eq("user_id", row.user_id).maybeSingle();
    const eff = effectivePlan(cur ? { planId: cur.plan_id as string, status: cur.status as string, currentPeriodEnd: cur.current_period_end as string | null } : null);
    const end = accessEnd(row.offer, { end: (cur?.current_period_end as string | null) ?? null, paid: eff.paid });
    const now = new Date().toISOString();
    const lifetime = end === null;
    const up = await db.from("subscriptions").upsert(
      { user_id: row.user_id, plan_id: lifetime ? "premium" : "pro", status: "active", current_period_end: end, billing_period: lifetime ? null : row.offer, paid_at: now, updated_at: now },
      { onConflict: "user_id" },
    );
    if (up.error) throw new Error(up.error.message);
    const rec = await db.from("subscription_payments").insert({
      user_id: row.user_id,
      plan_id: lifetime ? "premium" : "pro",
      period: row.offer === "vitalicio" ? "anual" : row.offer,
      amount_cents: row.amount_cents,
      paid_at: now,
      period_end: end ?? new Date("2099-12-31T23:59:59Z").toISOString(),
      note: `Mercado Pago #${row.mp_payment_id ?? "?"} — ${OFFERS[row.offer].label}${lifetime ? " (vitalício)" : ""}`,
    });
    if (rec.error) throw new Error(rec.error.message);
    await logEvent("payments.activated", { paymentId: row.id, offer: row.offer });
    // Avisa a equipe no celular (nunca derruba a liberação do plano).
    await sendPushToAudience("admins", { title: "Novo plano pago", body: `${OFFERS[row.offer].label} · R$ ${(row.amount_cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, url: "/admin/pagamentos", tag: `pago-${row.id}` }).catch(() => undefined);
    // Indicação: plano pago do indicado dá copo + camisa a quem indicou e a ele (nunca derruba a liberação do plano).
    await rewardOnPurchase(row.user_id, row.id, row.offer).catch((e) => logEvent("referral.reward_failed", { paymentId: row.id, error: String((e as Error).message).slice(0, 200) }));
  } catch (e) {
    await db.from("mp_payments").update({ applied_at: null }).eq("id", row.id); // permite nova tentativa
    throw e;
  }
}

/** Curso pago: libera o concurso para o aluno (uma vez só; quem "reivindica" o applied_at é quem aplica). */
async function activateCurso(row: Row): Promise<void> {
  const db = createAdminClient();
  const claim = await db.from("mp_payments").update({ applied_at: new Date().toISOString() }).eq("id", row.id).eq("status", "aprovado").is("applied_at", null).select("id");
  if (claim.error) throw new Error(claim.error.message);
  if (!claim.data?.length || !row.contest_id) return;
  try {
    const up = await db.from("course_access").upsert({ user_id: row.user_id, contest_id: row.contest_id, payment_id: row.id }, { onConflict: "user_id,contest_id" });
    if (up.error) throw new Error(up.error.message);
    await logEvent("payments.curso_activated", { paymentId: row.id, contestId: row.contest_id });
    await sendPushToAudience("admins", { title: "Curso vendido", body: `R$ ${(row.amount_cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`, url: "/admin/pagamentos", tag: `pago-${row.id}` }).catch(() => undefined);
  } catch (e) {
    await db.from("mp_payments").update({ applied_at: null }).eq("id", row.id);
    throw e;
  }
}

/** Preço e nome do curso do concurso, lidos do banco (nunca do navegador). */
export async function ofertaDoCurso(contestId: unknown): Promise<CursoOferta> {
  const id = typeof contestId === "string" ? contestId : "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new UserFacingError("Curso inválido.", "invalid_input");
  const { data } = await createAdminClient().from("course_offers").select("contest_id, price_cents, installments, installment_cents, active, contest_catalog(name, role_name)").eq("contest_id", id).maybeSingle();
  const c = data as unknown as { contest_id: string; price_cents: number; installments: number; installment_cents: number; active: boolean; contest_catalog: { name: string; role_name: string | null } | null } | null;
  if (!c || !c.active || !c.contest_catalog) throw new UserFacingError("Este curso não está à venda.", "not_found");
  return { contestId: c.contest_id, nome: c.contest_catalog.name, cargo: c.contest_catalog.role_name, priceCents: c.price_cents, installments: c.installments, installmentCents: c.installment_cents };
}

/** Reembolso/estorno de um pagamento já liberado: volta ao gratuito se foi o último pagamento aplicado. */
async function revoke(row: Row): Promise<void> {
  if (row.offer === REDACAO_OFFER) return;
  if (row.offer === CURSO_OFFER) {
    await createAdminClient().from("course_access").delete().eq("payment_id", row.id);
    await logEvent("payments.curso_revoked", { paymentId: row.id });
    return;
  }
  const db = createAdminClient();
  const { data: last } = await db.from("mp_payments").select("id").eq("user_id", row.user_id).not("applied_at", "is", null).in("status", ["aprovado", "reembolsado"]).order("applied_at", { ascending: false }).limit(1);
  if (last?.[0]?.id !== row.id) return;
  const { error } = await db.from("subscriptions").update({ plan_id: "free", current_period_end: null, billing_period: null, updated_at: new Date().toISOString() }).eq("user_id", row.user_id);
  if (error) throw new Error(error.message);
  await logEvent("payments.revoked", { paymentId: row.id });
  await cancelOnRefund(row.id).catch(() => undefined);
}

/** Consulta o pagamento direto na API do Mercado Pago e atualiza o nosso registro (webhook e status). */
export async function syncPayment(mpId: number | string): Promise<{ ok: boolean; reason?: string }> {
  const id = Number(mpId);
  if (!Number.isSafeInteger(id) || id <= 0) return { ok: false, reason: "id inválido" };
  const mp = (await payments().get({ id })) as MpPayment;
  const ref = mp.external_reference ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(ref)) return { ok: false, reason: "sem referência" };
  const db = createAdminClient();
  const { data } = await db.from("mp_payments").select(COLS).eq("id", ref).maybeSingle();
  if (!data) return { ok: false, reason: "pedido desconhecido" };
  const row = data as unknown as Row;
  if (row.mp_payment_id && row.mp_payment_id !== id) return { ok: false, reason: "pagamento não corresponde ao pedido" };
  await recordFromMp(row, mp);
  return { ok: true };
}

/** Estado do pagamento do aluno; se ainda pendente, confirma agora direto no Mercado Pago. */
export async function getPaymentStatus(userId: string, id: string): Promise<PublicPayment | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = createAdminClient();
  let { data } = await db.from("mp_payments").select(COLS).eq("id", id).eq("user_id", userId).maybeSingle();
  if (!data) return null;
  let row = data as unknown as Row;
  if (row.status === "pendente" && row.mp_payment_id && mpConfigured()) {
    await syncPayment(row.mp_payment_id).catch(() => undefined);
    ({ data } = await db.from("mp_payments").select(COLS).eq("id", id).eq("user_id", userId).maybeSingle());
    if (data) row = data as unknown as Row;
  }
  return toPublic(row);
}

export async function listMyPayments(userId: string): Promise<PublicPayment[]> {
  const { data, error } = await createAdminClient().from("mp_payments").select(COLS).eq("user_id", userId).order("created_at", { ascending: false }).limit(30);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as Row[]).filter((r) => r.mp_payment_id || r.status !== "pendente").map(toPublic);
}

/** Registro de eventos de webhook já processados (evita processar duas vezes). Devolve false se já existia. */
export async function claimWebhookEvent(key: string, mpId: number | null): Promise<boolean> {
  const { error } = await createAdminClient().from("mp_webhook_events").insert({ event_key: key.slice(0, 200), mp_payment_id: mpId });
  if (!error) return true;
  if (error.code === "23505") return false;
  throw new Error(error.message);
}
export async function releaseWebhookEvent(key: string): Promise<void> {
  await createAdminClient().from("mp_webhook_events").delete().eq("event_key", key.slice(0, 200));
}
