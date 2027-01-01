-- Hybrid Fitness — target Supabase schema (draft).
-- Mirrors src/data/types.ts (snake_case columns). Apply with the Supabase SQL editor
-- or `supabase db push`. Not used while EXPO_PUBLIC_DATA_BACKEND=mock.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text not null,
  role text not null check (role in ('client', 'coach')) default 'client',
  coach_id uuid references public.profiles,
  avatar_color text default '#E10600',
  goal text,
  start_weight_kg numeric,
  created_at timestamptz default now()
);

create table public.challenges (
  client_id uuid primary key references public.profiles on delete cascade,
  name text not null default 'ALL-IN',
  start_date date not null,
  length_days int not null default 75
);

create table public.habits (
  id text primary key,
  label text not null,
  icon text not null,
  sort int not null default 0
);

create table public.habit_logs (
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  completed text[] not null default '{}',
  primary key (client_id, date)
);

create table public.exercises (
  id text primary key,
  name text not null,
  muscle text,
  equipment text,
  kind text not null default 'weight_reps' check (kind in ('weight_reps','reps_only','duration')),
  owner_id uuid references public.profiles on delete cascade -- null = global library, set = custom exercise
);

create table public.workout_templates (
  id text primary key,
  name text not null,
  focus text,
  est_minutes int,
  exercises jsonb not null -- TemplateExercise[]
);

-- Client-built routines (coach templates live in workout_templates)
create table public.routine_folders (
  id text primary key,
  owner_id uuid references public.profiles on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

create table public.routines (
  id text primary key,
  owner_id uuid references public.profiles on delete cascade,
  folder_id text references public.routine_folders on delete set null,
  name text not null,
  exercises jsonb not null, -- TemplateExercise[] incl. setPlan
  updated_at timestamptz default now()
);

create table public.programs (
  id text primary key,
  name text not null,
  description text,
  weeks int not null,
  schedule jsonb not null -- { "1": "tpl-lower-a", ... }
);

create table public.assigned_workouts (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  template_id text references public.workout_templates,
  program_id text references public.programs,
  completed_log_id text
);

create table public.workout_logs (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  assigned_id text references public.assigned_workouts,
  template_id text,
  name text not null,
  date date not null,
  started_at timestamptz not null,
  duration_sec int not null,
  exercises jsonb not null, -- ExerciseLog[] (sets incl. drop/warm-up, RPE)
  notes text
);

-- Runna-style training block; sessions (assigned_runs) point at it
create table public.run_plans (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  name text not null,
  goal text,
  start_date date not null,
  weeks int not null,
  other_days jsonb             -- { "3": "Hyrox" }: non-running days in the week view
);

-- gamification: starting XP per pillar, the client's checklist (PillarHabit[]) and chosen title
create table public.game_profiles (
  client_id uuid primary key references public.profiles on delete cascade,
  base_xp jsonb not null default '{"run":0,"lift":0,"fuel":0,"mind":0}',
  habits jsonb not null default '[]',
  title_id text
);

-- manual pillar checks per day (XP itself is derived, see src/lib/xp.ts)
create table public.pillar_logs (
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  done text[] not null default '{}',
  primary key (client_id, date)
);

create table public.assigned_runs (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  type text not null check (type in ('easy','threshold','tempo','long','intervals','race')),
  target_km numeric not null,
  target_pace_sec int,
  target_pace_max_sec int,
  title text,
  plan_id text references public.run_plans on delete set null,
  week int,
  steps jsonb,                 -- RunWorkoutItem[]: steps and repeat blocks with distance/time + pace targets
  notes text,
  completed_run_id text
);

create table public.run_logs (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  assigned_id text references public.assigned_runs,
  date date not null,
  type text not null,
  distance_km numeric not null,
  duration_sec int not null,
  avg_hr int,
  max_hr int,
  notes text,
  splits jsonb,                -- RunSplit[] per km (manual entry now; Apple Health / Strava import later)
  source text not null default 'manual' check (source in ('manual','apple_health','strava','garmin')),
  external_id text,            -- id in the source system, for de-duplicating imports
  started_at timestamptz,
  elevation_gain_m numeric,
  route_polyline text,
  unique (client_id, source, external_id)
);

create table public.macro_targets (
  client_id uuid primary key references public.profiles on delete cascade,
  kcal int not null,
  protein_g int not null,
  carbs_g int not null,
  fat_g int not null,
  updated_at timestamptz default now()
);

create table public.food_entries (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','snacks')),
  name text not null,
  servings numeric not null default 1,
  kcal numeric not null,
  protein_g numeric not null,
  carbs_g numeric not null,
  fat_g numeric not null,
  fiber_g numeric,
  food_id text,
  brand text,
  portion text,
  grams numeric,
  food jsonb
);

-- Food tab v2: favourites (food snapshot), custom foods and saved meals
create table public.favorite_foods (
  client_id uuid references public.profiles on delete cascade,
  food_id text not null,
  food jsonb not null,
  added_at timestamptz not null default now(),
  primary key (client_id, food_id)
);

create table public.custom_foods (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  food jsonb not null,
  updated_at timestamptz not null default now()
);

create table public.saved_meals (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  name text not null,
  items jsonb not null,
  created_at timestamptz not null default now()
);

create table public.daily_metrics (
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  steps int,
  weight_kg numeric,
  primary key (client_id, date)
);

create table public.check_ins (
  id text primary key,
  client_id uuid references public.profiles on delete cascade,
  date date not null,
  weight_kg numeric not null,
  photo_paths text[] default '{}', -- Supabase Storage bucket "checkin-photos"
  answers jsonb not null,
  coach_reply text
);

create table public.notifications (
  id text primary key,
  user_id uuid references public.profiles on delete cascade,
  title text not null,
  body text not null,
  kind text not null,
  read boolean not null default false,
  created_at timestamptz default now()
);

create table public.settings (
  user_id uuid primary key references public.profiles on delete cascade,
  workout_reminders boolean default true,
  habit_reminders boolean default true,
  checkin_reminders boolean default true,
  coach_messages boolean default true,
  leaderboard_updates boolean default true,
  leaderboard_opt_out boolean default false,
  units text default 'metric'
);

-- ---------------------------------------------------------------------------
-- Row Level Security: clients see their own rows; a coach sees their clients'.
-- ---------------------------------------------------------------------------
create or replace function public.is_my_client(uid uuid) returns boolean
language sql stable security definer as $$
  select exists (select 1 from public.profiles p where p.id = uid and p.coach_id = auth.uid());
$$;

do $$
declare t text;
begin
  foreach t in array array['challenges','habit_logs','assigned_workouts','workout_logs','run_plans','game_profiles','pillar_logs','assigned_runs',
                           'run_logs','macro_targets','food_entries','favorite_foods','custom_foods','saved_meals','daily_metrics','check_ins'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format($p$create policy "%1$s_owner_or_coach" on public.%1$I
      for all using (client_id = auth.uid() or public.is_my_client(client_id))
      with check (client_id = auth.uid() or public.is_my_client(client_id))$p$, t);
  end loop;
end $$;

alter table public.profiles enable row level security;
create policy "profiles_read" on public.profiles for select
  using (id = auth.uid() or coach_id = auth.uid() or id = (select coach_id from public.profiles where id = auth.uid()));
create policy "profiles_update_self" on public.profiles for update using (id = auth.uid());

alter table public.notifications enable row level security;
create policy "notifications_owner" on public.notifications for all using (user_id = auth.uid());

alter table public.settings enable row level security;
create policy "settings_owner" on public.settings for all using (user_id = auth.uid());

-- Leaderboard: implement as a security-definer view/RPC that applies the
-- POINTS rules from src/lib/scoring.ts and excludes leaderboard_opt_out users.
