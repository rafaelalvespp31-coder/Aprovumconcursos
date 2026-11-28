-- Caderno de erros do aluno: cada erro classificado por tipo, com o que aprendeu. Só o dono lê; escrita via servidor.
-- Rollback: drop table if exists public.study_errors;
create table if not exists public.study_errors (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  day        date not null default current_date,
  subject    text not null check (char_length(subject) between 1 and 120),
  topic      text not null check (char_length(topic) between 1 and 160),
  tipo       text not null check (tipo in ('conteudo','interpretacao','atencao','pegadinha','chute','tempo')),
  anotacao   text not null default '' check (char_length(anotacao) <= 600),
  resolvido  boolean not null default false,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists study_errors_user_day on public.study_errors (user_id, day desc);
alter table public.study_errors enable row level security;
create policy "dono le" on public.study_errors for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.study_errors from anon, authenticated;
grant select on public.study_errors to authenticated;
comment on table public.study_errors is 'Caderno de erros: erro, tipo, anotação e se já foi superado.';
