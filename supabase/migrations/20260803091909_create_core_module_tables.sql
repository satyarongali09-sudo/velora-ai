-- Core table names requested for Velora. Supabase owns `auth.users`; it is the
-- canonical users table and must not be duplicated in the public schema.

create table public.connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider text not null check (char_length(trim(provider)) between 1 and 64),
  display_name text not null check (char_length(trim(display_name)) between 1 and 160),
  external_account_id text,
  status text not null default 'active' check (status in ('active', 'paused', 'revoked', 'error')),
  credential_reference text,
  last_synced_at timestamptz,
  sync_error text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  content text not null default '',
  is_pinned boolean not null default false,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade
);

create table public.health_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  record_type text not null check (char_length(trim(record_type)) between 1 and 64),
  value numeric,
  unit text check (unit is null or char_length(trim(unit)) between 1 and 32),
  recorded_at timestamptz not null default now(),
  note text,
  source text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.finance_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  record_type text not null check (record_type in ('income', 'expense', 'transfer')),
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null default 'USD' check (currency = upper(currency)),
  category text,
  occurred_at timestamptz not null default now(),
  note text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  locale text not null default 'en' check (char_length(locale) between 2 and 16),
  theme text not null default 'system' check (theme in ('system', 'dark', 'light')),
  preferences jsonb not null default '{}'::jsonb check (jsonb_typeof(preferences) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

alter table public.calendar_events
  add column connection_id uuid;

alter table public.calendar_events
  add constraint calendar_events_connection_id_user_id_fkey
  foreign key (connection_id, user_id)
  references public.connections (id, user_id) on delete cascade;

create unique index connections_provider_account_active_key
  on public.connections (user_id, provider, external_account_id)
  where deleted_at is null and external_account_id is not null;
create index connections_user_status_idx
  on public.connections (user_id, status)
  where deleted_at is null;
create index notes_user_updated_idx
  on public.notes (user_id, updated_at desc)
  where deleted_at is null;
create index notes_user_project_idx
  on public.notes (user_id, project_id)
  where deleted_at is null;
create index health_records_user_type_recorded_idx
  on public.health_records (user_id, record_type, recorded_at desc)
  where deleted_at is null;
create index finance_records_user_occurred_idx
  on public.finance_records (user_id, occurred_at desc)
  where deleted_at is null;
create index finance_records_user_type_idx
  on public.finance_records (user_id, record_type, occurred_at desc)
  where deleted_at is null;
create unique index settings_user_active_key
  on public.settings (user_id)
  where deleted_at is null;

do $$
declare
  table_name text;
  core_tables text[] := array[
    'connections', 'notes', 'health_records', 'finance_records', 'settings'
  ];
begin
  foreach table_name in array core_tables loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from anon, authenticated', table_name);
    execute format('grant select, insert, update on table public.%I to authenticated', table_name);

    execute format(
      'create policy %I on public.%I for select to authenticated using ((select auth.uid()) = user_id)',
      table_name || '_select_own', table_name
    );
    execute format(
      'create policy %I on public.%I for insert to authenticated with check ((select auth.uid()) = user_id)',
      table_name || '_insert_own', table_name
    );
    execute format(
      'create policy %I on public.%I for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)',
      table_name || '_update_own', table_name
    );
    execute format(
      'create trigger %I before update on public.%I for each row execute function public.set_domain_record_updated_at()',
      table_name || '_set_updated_at', table_name
    );
  end loop;
end;
$$;

-- No browser DELETE permissions are granted. Soft deletion is an owner-scoped
-- UPDATE that writes deleted_at, and normal product reads filter active rows.
