-- ============================================================================
-- Gym Tracker · Esquema Supabase (alineado con tus tablas actuales)
--
-- Este archivo refleja EXACTAMENTE las columnas que ya tienes:
--   exercises:        id, user_id, name, muscle_group, notes, created_at
--   routine_days:     id, user_id, name, day_order, exercises, created_at
--   workout_sessions: id, user_id, routine_day_id, routine_name,
--                     started_at, finished_at
--   set_logs:         id, user_id, session_id, exercise_id, set_number,
--                     weight_kg, reps, rir, completed, created_at
--
-- Es idempotente. Si las tablas ya existen solo añade RLS, políticas,
-- índices y permisos; no modifica columnas ni borra datos.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Tablas (solo se crean si no existen)
-- ----------------------------------------------------------------------------

create table if not exists public.exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id),
  name text not null,
  muscle_group text not null,
  notes text,
  created_at timestamptz default now()
);

create table if not exists public.routine_days (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id),
  name text not null,
  day_order integer not null default 0,
  exercises jsonb not null default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists public.workout_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id),
  routine_day_id uuid references public.routine_days (id),
  routine_name text not null,
  started_at timestamptz default now(),
  finished_at timestamptz
);

create table if not exists public.set_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id),
  session_id uuid not null references public.workout_sessions (id),
  exercise_id uuid not null references public.exercises (id),
  set_number integer not null,
  weight_kg numeric not null,
  reps integer not null,
  rir integer,
  completed boolean default false,
  created_at timestamptz default now()
);

-- ----------------------------------------------------------------------------
-- Índices (no únicos: no alteran ni bloquean tus datos actuales)
-- ----------------------------------------------------------------------------

create index if not exists exercises_user_idx
  on public.exercises (user_id, name);

create index if not exists routine_days_user_order_idx
  on public.routine_days (user_id, day_order);

create index if not exists workout_sessions_user_started_idx
  on public.workout_sessions (user_id, started_at desc);

create index if not exists workout_sessions_active_idx
  on public.workout_sessions (user_id, routine_day_id, started_at desc)
  where finished_at is null;

create index if not exists set_logs_user_created_idx
  on public.set_logs (user_id, created_at desc);

create index if not exists set_logs_exercise_idx
  on public.set_logs (exercise_id, created_at desc);

create index if not exists set_logs_session_idx
  on public.set_logs (session_id);

-- ----------------------------------------------------------------------------
-- Row Level Security: cada usuario solo ve y modifica sus filas
-- ----------------------------------------------------------------------------

alter table public.exercises enable row level security;
alter table public.routine_days enable row level security;
alter table public.workout_sessions enable row level security;
alter table public.set_logs enable row level security;

drop policy if exists "exercises_owner" on public.exercises;
create policy "exercises_owner" on public.exercises
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "routine_days_owner" on public.routine_days;
create policy "routine_days_owner" on public.routine_days
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "workout_sessions_owner" on public.workout_sessions;
create policy "workout_sessions_owner" on public.workout_sessions
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "set_logs_owner" on public.set_logs;
create policy "set_logs_owner" on public.set_logs
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Permisos (el rol anon no recibe acceso a las tablas)
-- ----------------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.exercises to authenticated;
grant select, insert, update, delete on public.routine_days to authenticated;
grant select, insert, update, delete on public.workout_sessions to authenticated;
grant select, insert, update, delete on public.set_logs to authenticated;
