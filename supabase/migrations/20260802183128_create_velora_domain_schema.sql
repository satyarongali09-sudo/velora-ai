-- Velora domain schema. All records are directly owned by auth.users so RLS can
-- remain simple, auditable, and consistent across product modules.

create type public.project_status as enum ('active', 'paused', 'completed', 'archived');
create type public.task_status as enum ('inbox', 'planned', 'in_progress', 'completed', 'cancelled');
create type public.task_priority as enum ('low', 'medium', 'high', 'critical');
create type public.calendar_connection_provider as enum ('google', 'outlook', 'apple', 'manual');
create type public.calendar_event_status as enum ('confirmed', 'tentative', 'cancelled');
create type public.knowledge_item_kind as enum ('note', 'document', 'bookmark', 'file', 'canvas');
create type public.memory_origin as enum ('user', 'ai', 'import', 'system');
create type public.focus_session_status as enum ('planned', 'active', 'completed', 'abandoned');
create type public.habit_frequency as enum ('daily', 'weekly', 'custom');
create type public.finance_account_kind as enum ('cash', 'bank', 'credit_card', 'investment', 'loan', 'other');
create type public.finance_transaction_kind as enum ('income', 'expense', 'transfer');
create type public.notification_priority as enum ('low', 'normal', 'high', 'urgent');
create type public.notification_channel as enum ('in_app', 'email', 'push');
create type public.notification_status as enum ('pending', 'sent', 'read', 'dismissed', 'failed');

alter table public.profiles
  add column deleted_at timestamptz;

-- Projects and tasks
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 160),
  description text,
  status public.project_status not null default 'active',
  color text,
  icon text,
  start_date date,
  target_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  check (target_date is null or start_date is null or target_date >= start_date)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  project_id uuid,
  parent_task_id uuid,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text,
  status public.task_status not null default 'inbox',
  priority public.task_priority not null default 'medium',
  due_at timestamptz,
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz,
  estimated_minutes integer check (estimated_minutes is null or estimated_minutes > 0),
  completed_at timestamptz,
  sort_order numeric(18, 6) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (project_id, user_id)
    references public.projects (id, user_id) on delete cascade,
  foreign key (parent_task_id, user_id)
    references public.tasks (id, user_id) on delete cascade,
  check (scheduled_end_at is null or scheduled_start_at is null or scheduled_end_at >= scheduled_start_at),
  check (parent_task_id is null or parent_task_id <> id)
);

create table public.task_dependencies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null,
  depends_on_task_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete cascade,
  foreign key (depends_on_task_id, user_id)
    references public.tasks (id, user_id) on delete cascade,
  check (task_id <> depends_on_task_id)
);

create table public.task_labels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 48),
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.task_label_assignments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid not null,
  label_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete cascade,
  foreign key (label_id, user_id)
    references public.task_labels (id, user_id) on delete cascade
);

-- Calendar
create table public.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  provider public.calendar_connection_provider not null,
  external_account_id text,
  display_name text not null check (char_length(trim(display_name)) between 1 and 160),
  credential_reference text,
  sync_cursor text,
  last_synced_at timestamptz,
  sync_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  calendar_connection_id uuid,
  external_event_id text,
  title text not null check (char_length(trim(title)) between 1 and 240),
  description text,
  location text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'UTC' check (char_length(timezone) between 1 and 64),
  is_all_day boolean not null default false,
  status public.calendar_event_status not null default 'confirmed',
  is_busy boolean not null default true,
  recurrence_rule text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (calendar_connection_id, user_id)
    references public.calendar_connections (id, user_id) on delete cascade,
  check (ends_at >= starts_at)
);

create table public.calendar_event_task_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  calendar_event_id uuid not null,
  task_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (calendar_event_id, user_id)
    references public.calendar_events (id, user_id) on delete cascade,
  foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete cascade
);

-- Knowledge and memory
create table public.knowledge_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 240),
  content text,
  kind public.knowledge_item_kind not null default 'note',
  source_url text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  pinned_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.knowledge_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_item_id uuid not null,
  target_item_id uuid not null,
  relation text not null default 'related_to' check (char_length(trim(relation)) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (source_item_id, user_id)
    references public.knowledge_items (id, user_id) on delete cascade,
  foreign key (target_item_id, user_id)
    references public.knowledge_items (id, user_id) on delete cascade,
  check (source_item_id <> target_item_id)
);

create table public.knowledge_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 48),
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.knowledge_item_tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  knowledge_item_id uuid not null,
  tag_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (knowledge_item_id, user_id)
    references public.knowledge_items (id, user_id) on delete cascade,
  foreign key (tag_id, user_id)
    references public.knowledge_tags (id, user_id) on delete cascade
);

create table public.memories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  summary text not null check (char_length(trim(summary)) between 1 and 1000),
  details text,
  origin public.memory_origin not null default 'user',
  source_reference text,
  occurred_at timestamptz,
  importance smallint not null default 3 check (importance between 1 and 5),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.memory_relations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_memory_id uuid not null,
  target_memory_id uuid not null,
  relation text not null default 'related_to' check (char_length(trim(relation)) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (source_memory_id, user_id)
    references public.memories (id, user_id) on delete cascade,
  foreign key (target_memory_id, user_id)
    references public.memories (id, user_id) on delete cascade,
  check (source_memory_id <> target_memory_id)
);

-- Focus and habits
create table public.focus_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  task_id uuid,
  intention text check (char_length(trim(intention)) between 1 and 240),
  status public.focus_session_status not null default 'planned',
  planned_minutes integer not null default 25 check (planned_minutes between 1 and 1440),
  started_at timestamptz,
  ended_at timestamptz,
  completed_minutes integer not null default 0 check (completed_minutes >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (task_id, user_id)
    references public.tasks (id, user_id) on delete cascade,
  check (ended_at is null or started_at is null or ended_at >= started_at)
);

create table public.focus_distractions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  focus_session_id uuid not null,
  note text not null check (char_length(trim(note)) between 1 and 500),
  captured_at timestamptz not null default now(),
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (focus_session_id, user_id)
    references public.focus_sessions (id, user_id) on delete cascade
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  description text,
  frequency public.habit_frequency not null default 'daily',
  target_count integer not null default 1 check (target_count > 0),
  schedule jsonb not null default '{}'::jsonb check (jsonb_typeof(schedule) = 'object'),
  color text,
  started_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.habit_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  habit_id uuid not null,
  checkin_date date not null,
  count integer not null default 1 check (count > 0),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (habit_id, user_id)
    references public.habits (id, user_id) on delete cascade
);

-- Health
create table public.health_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  metric_type text not null check (char_length(trim(metric_type)) between 1 and 64),
  value numeric not null,
  unit text not null check (char_length(trim(unit)) between 1 and 32),
  recorded_at timestamptz not null default now(),
  source text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.health_checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  checkin_date date not null default current_date,
  mood smallint check (mood between 1 and 5),
  energy smallint check (energy between 1 and 5),
  stress smallint check (stress between 1 and 5),
  sleep_quality smallint check (sleep_quality between 1 and 5),
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Finance
create table public.finance_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 120),
  kind public.finance_account_kind not null,
  currency char(3) not null default 'USD' check (currency = upper(currency)),
  opening_balance numeric(14, 2) not null default 0,
  institution_name text,
  is_archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.finance_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  kind public.finance_transaction_kind not null,
  color text,
  icon text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id)
);

create table public.finance_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  account_id uuid not null,
  category_id uuid,
  transfer_account_id uuid,
  kind public.finance_transaction_kind not null,
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null default 'USD' check (currency = upper(currency)),
  occurred_at timestamptz not null default now(),
  merchant text,
  note text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (account_id, user_id)
    references public.finance_accounts (id, user_id) on delete cascade,
  foreign key (category_id, user_id)
    references public.finance_categories (id, user_id) on delete cascade,
  foreign key (transfer_account_id, user_id)
    references public.finance_accounts (id, user_id) on delete cascade,
  check (transfer_account_id is null or transfer_account_id <> account_id),
  check (
    (kind = 'transfer' and transfer_account_id is not null)
    or (kind <> 'transfer' and transfer_account_id is null)
  )
);

create table public.finance_budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(trim(name)) between 1 and 120),
  amount numeric(14, 2) not null check (amount > 0),
  currency char(3) not null default 'USD' check (currency = upper(currency)),
  period_start date not null,
  period_end date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  foreign key (category_id, user_id)
    references public.finance_categories (id, user_id) on delete cascade,
  check (period_end >= period_start)
);

-- Analytics and notifications
create table public.daily_metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  metric_date date not null,
  tasks_completed integer not null default 0 check (tasks_completed >= 0),
  focus_minutes integer not null default 0 check (focus_minutes >= 0),
  habit_completions integer not null default 0 check (habit_completions >= 0),
  schedule_adherence numeric(5, 2) check (schedule_adherence between 0 and 100),
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  event_type text not null check (char_length(trim(event_type)) between 1 and 96),
  entity_type text,
  entity_id uuid,
  occurred_at timestamptz not null default now(),
  properties jsonb not null default '{}'::jsonb check (jsonb_typeof(properties) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 160),
  body text,
  priority public.notification_priority not null default 'normal',
  channel public.notification_channel not null default 'in_app',
  status public.notification_status not null default 'pending',
  action_label text,
  action_url text,
  related_entity_type text,
  related_entity_id uuid,
  scheduled_for timestamptz,
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.notification_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  channel public.notification_channel not null,
  enabled boolean not null default true,
  quiet_hours_start time,
  quiet_hours_end time,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- Active-record uniqueness. Historical soft-deleted rows never block a rename
-- or a new check-in/budget for the same logical record.
create unique index projects_name_active_key on public.projects (user_id, lower(name)) where deleted_at is null;
create unique index task_dependencies_active_key on public.task_dependencies (user_id, task_id, depends_on_task_id) where deleted_at is null;
create unique index task_labels_name_active_key on public.task_labels (user_id, lower(name)) where deleted_at is null;
create unique index task_label_assignments_active_key on public.task_label_assignments (user_id, task_id, label_id) where deleted_at is null;
create unique index calendar_connections_provider_account_active_key on public.calendar_connections (user_id, provider, external_account_id) where deleted_at is null and external_account_id is not null;
create unique index calendar_events_external_active_key on public.calendar_events (user_id, calendar_connection_id, external_event_id) where deleted_at is null and external_event_id is not null;
create unique index calendar_event_task_links_active_key on public.calendar_event_task_links (user_id, calendar_event_id, task_id) where deleted_at is null;
create unique index knowledge_tags_name_active_key on public.knowledge_tags (user_id, lower(name)) where deleted_at is null;
create unique index knowledge_item_tags_active_key on public.knowledge_item_tags (user_id, knowledge_item_id, tag_id) where deleted_at is null;
create unique index knowledge_links_active_key on public.knowledge_links (user_id, source_item_id, target_item_id, relation) where deleted_at is null;
create unique index memory_relations_active_key on public.memory_relations (user_id, source_memory_id, target_memory_id, relation) where deleted_at is null;
create unique index habit_checkins_active_key on public.habit_checkins (user_id, habit_id, checkin_date) where deleted_at is null;
create unique index health_checkins_active_key on public.health_checkins (user_id, checkin_date) where deleted_at is null;
create unique index finance_accounts_name_active_key on public.finance_accounts (user_id, lower(name)) where deleted_at is null;
create unique index finance_categories_name_kind_active_key on public.finance_categories (user_id, kind, lower(name)) where deleted_at is null;
create unique index daily_metrics_active_key on public.daily_metrics (user_id, metric_date) where deleted_at is null;
create unique index notification_preferences_channel_active_key on public.notification_preferences (user_id, channel) where deleted_at is null;

-- Query-path indexes. Every user-owned table gets an ownership/deletion index;
-- the second index on high-traffic tables follows its primary retrieval pattern.
create index projects_user_status_idx on public.projects (user_id, status) where deleted_at is null;
create index tasks_user_status_due_idx on public.tasks (user_id, status, due_at) where deleted_at is null;
create index tasks_user_project_idx on public.tasks (user_id, project_id) where deleted_at is null;
create index tasks_user_schedule_idx on public.tasks (user_id, scheduled_start_at) where deleted_at is null;
create index task_dependencies_user_task_idx on public.task_dependencies (user_id, task_id) where deleted_at is null;
create index task_labels_user_idx on public.task_labels (user_id) where deleted_at is null;
create index task_label_assignments_user_task_idx on public.task_label_assignments (user_id, task_id) where deleted_at is null;
create index calendar_connections_user_idx on public.calendar_connections (user_id) where deleted_at is null;
create index calendar_events_user_starts_idx on public.calendar_events (user_id, starts_at) where deleted_at is null;
create index calendar_events_user_connection_idx on public.calendar_events (user_id, calendar_connection_id) where deleted_at is null;
create index calendar_event_task_links_user_task_idx on public.calendar_event_task_links (user_id, task_id) where deleted_at is null;
create index knowledge_items_user_kind_updated_idx on public.knowledge_items (user_id, kind, updated_at desc) where deleted_at is null;
create index knowledge_links_user_source_idx on public.knowledge_links (user_id, source_item_id) where deleted_at is null;
create index knowledge_tags_user_idx on public.knowledge_tags (user_id) where deleted_at is null;
create index knowledge_item_tags_user_item_idx on public.knowledge_item_tags (user_id, knowledge_item_id) where deleted_at is null;
create index memories_user_occurred_idx on public.memories (user_id, occurred_at desc) where deleted_at is null;
create index memories_user_importance_idx on public.memories (user_id, importance desc, created_at desc) where deleted_at is null;
create index memory_relations_user_source_idx on public.memory_relations (user_id, source_memory_id) where deleted_at is null;
create index focus_sessions_user_started_idx on public.focus_sessions (user_id, started_at desc) where deleted_at is null;
create index focus_sessions_user_task_idx on public.focus_sessions (user_id, task_id) where deleted_at is null;
create index focus_distractions_user_session_idx on public.focus_distractions (user_id, focus_session_id) where deleted_at is null;
create index habits_user_idx on public.habits (user_id) where deleted_at is null;
create index habit_checkins_user_date_idx on public.habit_checkins (user_id, checkin_date desc) where deleted_at is null;
create index health_metrics_user_type_recorded_idx on public.health_metrics (user_id, metric_type, recorded_at desc) where deleted_at is null;
create index health_checkins_user_date_idx on public.health_checkins (user_id, checkin_date desc) where deleted_at is null;
create index finance_accounts_user_idx on public.finance_accounts (user_id) where deleted_at is null;
create index finance_categories_user_idx on public.finance_categories (user_id) where deleted_at is null;
create index finance_transactions_user_occurred_idx on public.finance_transactions (user_id, occurred_at desc) where deleted_at is null;
create index finance_transactions_user_account_idx on public.finance_transactions (user_id, account_id, occurred_at desc) where deleted_at is null;
create index finance_budgets_user_period_idx on public.finance_budgets (user_id, period_start, period_end) where deleted_at is null;
create index daily_metrics_user_date_idx on public.daily_metrics (user_id, metric_date desc) where deleted_at is null;
create index activity_events_user_occurred_idx on public.activity_events (user_id, occurred_at desc) where deleted_at is null;
create index activity_events_user_type_idx on public.activity_events (user_id, event_type, occurred_at desc) where deleted_at is null;
create index notifications_user_inbox_idx on public.notifications (user_id, status, created_at desc) where deleted_at is null;
create index notifications_user_scheduled_idx on public.notifications (user_id, scheduled_for) where deleted_at is null and status = 'pending';
create index notification_preferences_user_idx on public.notification_preferences (user_id) where deleted_at is null;

create function public.set_domain_record_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare
  table_name text;
  domain_tables text[] := array[
    'projects', 'tasks', 'task_dependencies', 'task_labels', 'task_label_assignments',
    'calendar_connections', 'calendar_events', 'calendar_event_task_links',
    'knowledge_items', 'knowledge_links', 'knowledge_tags', 'knowledge_item_tags',
    'memories', 'memory_relations', 'focus_sessions', 'focus_distractions',
    'habits', 'habit_checkins', 'health_metrics', 'health_checkins',
    'finance_accounts', 'finance_categories', 'finance_transactions', 'finance_budgets',
    'daily_metrics', 'activity_events', 'notifications', 'notification_preferences'
  ];
begin
  foreach table_name in array domain_tables loop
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

-- There are intentionally no DELETE grants or DELETE policies. Product code
-- performs a soft delete via UPDATE ... SET deleted_at = now() and filters
-- deleted_at is null in normal reads. The service role remains server-only.
