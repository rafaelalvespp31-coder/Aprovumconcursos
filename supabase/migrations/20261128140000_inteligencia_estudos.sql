-- APROVUM Inteligência de Estudos: disponibilidade semanal do aluno e cronograma gerado (versões + atividades).
-- Só o dono lê; a escrita passa pelo servidor (que valida o dono em cada ação). O histórico nunca é apagado:
-- um plano novo desativa o anterior (active=false) e as atividades do plano antigo continuam guardadas.
-- Rollback: drop table if exists public.study_activities, public.study_schedules, public.study_availability;

create table if not exists public.study_availability (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  windows    jsonb not null default '[]'::jsonb check (jsonb_typeof(windows) = 'array' and jsonb_array_length(windows) <= 42),
  block_min  int not null default 50 check (block_min between 20 and 120),
  break_min  int not null default 10 check (break_min between 0 and 30),
  updated_at timestamptz not null default now()
);

create table if not exists public.study_schedules (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  edital_id    uuid references public.edital_preparations (id) on delete set null,
  contest_name text not null,
  version      int not null default 1,
  active       boolean not null default true,
  params       jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create unique index if not exists study_schedules_ativo on public.study_schedules (user_id) where active;
create index if not exists study_schedules_user on public.study_schedules (user_id, created_at desc);

create table if not exists public.study_activities (
  id          uuid primary key default gen_random_uuid(),
  schedule_id uuid not null references public.study_schedules (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  day         date not null,
  start_min   int not null check (start_min between 0 and 1439),
  end_min     int not null check (end_min between 1 and 1440 and end_min > start_min),
  kind        text not null check (kind in ('teoria','questoes','revisao','simulado','erros')),
  subject     text not null,
  topic       text not null,
  goal        text not null,
  questions   int not null default 0 check (questions between 0 and 500),
  review_step int,
  status      text not null default 'pendente' check (status in ('pendente','em_andamento','concluido','reprogramado')),
  started_at  timestamptz,
  done_at     timestamptz,
  actual_min  int check (actual_min between 0 and 720),
  correct     int check (correct between 0 and 500),
  difficulty  text check (difficulty in ('nenhuma','baixa','media','alta')),
  manual      boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists study_activities_dia on public.study_activities (user_id, day, start_min);
create index if not exists study_activities_plano on public.study_activities (schedule_id);

alter table public.study_availability enable row level security;
alter table public.study_schedules enable row level security;
alter table public.study_activities enable row level security;
create policy "dono le" on public.study_availability for select to authenticated using (user_id = (select auth.uid()));
create policy "dono le" on public.study_schedules for select to authenticated using (user_id = (select auth.uid()));
create policy "dono le" on public.study_activities for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.study_availability, public.study_schedules, public.study_activities from anon, authenticated;
grant select on public.study_availability, public.study_schedules, public.study_activities to authenticated;

comment on table public.study_availability is 'Janelas de estudo por dia da semana do aluno (windows: [{weekday, start, end}]).';
comment on table public.study_schedules is 'Versões do cronograma gerado para o aluno (uma ativa por vez).';
comment on table public.study_activities is 'Atividades do cronograma, por dia e horário, com status e registro de execução.';
