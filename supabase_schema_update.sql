-- ============================================================================
-- Gym Tracker · Actualización de esquema
--
-- Ejecuta este archivo completo en el SQL Editor de Supabase si ya tenías
-- creadas las tablas de la versión anterior. Es idempotente: se puede ejecutar
-- varias veces sin duplicar columnas, índices ni políticas.
--
-- Añade:
--   · user_profiles      (peso, estatura, edad, objetivo y plan semanal)
--   · scheduled_workouts (entrenamientos programados, completados o cancelados)
--   · workout_sessions.duration_seconds, .mode y .changes (metadatos del historial)
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Perfil corporal del usuario
-- ----------------------------------------------------------------------------

create table if not exists public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users (id) on delete cascade,
  weight_kg numeric,
  height_cm numeric,
  age integer,
  goal text,
  weekly_plan jsonb not null default '{}'::jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Por si la tabla ya existía con una versión parcial.
alter table public.user_profiles add column if not exists weight_kg numeric;
alter table public.user_profiles add column if not exists height_cm numeric;
alter table public.user_profiles add column if not exists age integer;
alter table public.user_profiles add column if not exists goal text;
alter table public.user_profiles add column if not exists weekly_plan jsonb not null default '{}'::jsonb;
alter table public.user_profiles add column if not exists created_at timestamptz default now();
alter table public.user_profiles add column if not exists updated_at timestamptz default now();

-- ----------------------------------------------------------------------------
-- Entrenamientos programados en el calendario
-- ----------------------------------------------------------------------------

create table if not exists public.scheduled_workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  routine_day_id uuid references public.routine_days (id) on delete set null,
  routine_name text not null,
  scheduled_date date not null,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'completed', 'cancelled')),
  mode text not null default 'guided'
    check (mode in ('guided', 'free')),
  session_id uuid references public.workout_sessions (id) on delete set null,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.scheduled_workouts add column if not exists routine_day_id uuid references public.routine_days (id) on delete set null;
alter table public.scheduled_workouts add column if not exists routine_name text;
alter table public.scheduled_workouts add column if not exists scheduled_date date;
alter table public.scheduled_workouts add column if not exists status text not null default 'scheduled';
alter table public.scheduled_workouts add column if not exists mode text not null default 'guided';
alter table public.scheduled_workouts add column if not exists session_id uuid references public.workout_sessions (id) on delete set null;
alter table public.scheduled_workouts add column if not exists created_at timestamptz default now();
alter table public.scheduled_workouts add column if not exists updated_at timestamptz default now();

-- ----------------------------------------------------------------------------
-- Metadatos de las sesiones (duración, modo y cambios de ejercicio)
-- ----------------------------------------------------------------------------

alter table public.workout_sessions add column if not exists duration_seconds integer;
alter table public.workout_sessions add column if not exists mode text not null default 'guided';
alter table public.workout_sessions add column if not exists changes jsonb not null default '[]'::jsonb;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'workout_sessions_mode_check'
  ) then
    alter table public.workout_sessions
      add constraint workout_sessions_mode_check
      check (mode in ('guided', 'free'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'scheduled_workouts_status_check'
  ) then
    alter table public.scheduled_workouts
      add constraint scheduled_workouts_status_check
      check (status in ('scheduled', 'completed', 'cancelled'));
  end if;

  if not exists (
    select 1 from pg_constraint where conname = 'scheduled_workouts_mode_check'
  ) then
    alter table public.scheduled_workouts
      add constraint scheduled_workouts_mode_check
      check (mode in ('guided', 'free'));
  end if;
end
$$;

-- ----------------------------------------------------------------------------
-- Índices
-- ----------------------------------------------------------------------------

create unique index if not exists user_profiles_user_id_key
  on public.user_profiles (user_id);

create index if not exists scheduled_workouts_user_date_idx
  on public.scheduled_workouts (user_id, scheduled_date);

create index if not exists scheduled_workouts_user_status_idx
  on public.scheduled_workouts (user_id, status);

create index if not exists scheduled_workouts_user_session_idx
  on public.scheduled_workouts (user_id, session_id);

-- ----------------------------------------------------------------------------
-- Row Level Security: cada usuario solo accede a sus filas
-- ----------------------------------------------------------------------------

alter table public.user_profiles enable row level security;
alter table public.scheduled_workouts enable row level security;

drop policy if exists "user_profiles_owner" on public.user_profiles;
create policy "user_profiles_owner" on public.user_profiles
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "scheduled_workouts_owner" on public.scheduled_workouts;
create policy "scheduled_workouts_owner" on public.scheduled_workouts
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- ----------------------------------------------------------------------------
-- Permisos (el rol anon no recibe acceso a las tablas)
-- ----------------------------------------------------------------------------

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.user_profiles to authenticated;
grant select, insert, update, delete on public.scheduled_workouts to authenticated;
