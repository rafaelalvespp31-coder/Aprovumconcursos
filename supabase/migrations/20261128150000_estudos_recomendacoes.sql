-- Decisões do aluno sobre ajustes sugeridos ao cronograma (aceitar/rejeitar), para não repetir a mesma sugestão.
-- Só o dono lê; a escrita passa pelo servidor. Rollback: drop table if exists public.study_recommendations;
create table if not exists public.study_recommendations (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  chave      text not null check (char_length(chave) between 1 and 400),
  cenario    text not null check (cenario in ('dificuldade','alto_desempenho','atraso')),
  status     text not null check (status in ('aceita','rejeitada')),
  payload    jsonb not null default '{}'::jsonb,
  decided_at timestamptz not null default now(),
  unique (user_id, chave)
);
alter table public.study_recommendations enable row level security;
create policy "dono le" on public.study_recommendations for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.study_recommendations from anon, authenticated;
grant select on public.study_recommendations to authenticated;
comment on table public.study_recommendations is 'Ajustes sugeridos ao cronograma e a decisão do aluno (aceita/rejeitada).';
