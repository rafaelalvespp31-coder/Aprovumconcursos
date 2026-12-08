-- Plano mensal: contador diário de usos (redação, marcar trecho, explicações). Só o servidor (service role) lê e grava.
create table if not exists public.mensal_daily_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  kind text not null,
  used int not null default 0,
  primary key (user_id, day, kind)
);
alter table public.mensal_daily_usage enable row level security;

-- Soma 1 uso no dia se ainda couber; devolve false (sem gravar) quando o limite já foi atingido.
create or replace function public.bump_mensal_usage(p_user uuid, p_kind text, p_day date, p_max int)
returns boolean language plpgsql security definer set search_path = public as $$
declare v int;
begin
  insert into public.mensal_daily_usage (user_id, day, kind, used) values (p_user, p_day, p_kind, 0) on conflict do nothing;
  update public.mensal_daily_usage set used = used + 1 where user_id = p_user and day = p_day and kind = p_kind and used < p_max returning used into v;
  return v is not null;
end $$;

-- Devolve 1 uso (quando a ação falhou depois de reservar).
create or replace function public.refund_mensal_usage(p_user uuid, p_kind text, p_day date)
returns void language sql security definer set search_path = public as $$
  update public.mensal_daily_usage set used = greatest(0, used - 1) where user_id = p_user and day = p_day and kind = p_kind;
$$;

revoke all on function public.bump_mensal_usage(uuid, text, date, int) from public, anon, authenticated;
revoke all on function public.refund_mensal_usage(uuid, text, date) from public, anon, authenticated;
grant execute on function public.bump_mensal_usage(uuid, text, date, int) to service_role;
grant execute on function public.refund_mensal_usage(uuid, text, date) to service_role;
