-- Correção de redação avulsa (R$ 5,00 por redação, só PIX) para quem está no plano gratuito.
-- Reaproveita mp_payments: nova oferta 'redacao' e a redação paga fica ligada ao pagamento.
-- Uma redação só é corrigida uma vez; "paga" = existe pagamento aprovado dessa redação.
-- Rollback: delete from public.mp_payments where offer='redacao'; drop index if exists public.mp_payments_submission;
--           alter table public.mp_payments drop column if exists submission_id;
--           alter table public.mp_payments drop constraint if exists mp_payments_offer_check;
--           alter table public.mp_payments add constraint mp_payments_offer_check check (offer in ('mensal','semestral','anual','vitalicio'));
alter table public.mp_payments drop constraint if exists mp_payments_offer_check;
alter table public.mp_payments add constraint mp_payments_offer_check check (offer in ('mensal','semestral','anual','vitalicio','redacao'));
alter table public.mp_payments add column if not exists submission_id uuid references public.writing_submissions (id) on delete set null;
create index if not exists mp_payments_submission on public.mp_payments (submission_id, status) where submission_id is not null;
