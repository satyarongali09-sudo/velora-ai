-- Gmail credentials remain an opaque encrypted value in connections.credential_reference.
-- This table stores only the minimal, normalized email context Velora may use later.

create table public.email_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  connection_id uuid not null,
  provider text not null default 'gmail' check (provider = 'gmail'),
  provider_message_id text not null check (char_length(trim(provider_message_id)) between 1 and 255),
  provider_thread_id text check (provider_thread_id is null or char_length(trim(provider_thread_id)) between 1 and 255),
  sender text not null default '' check (char_length(sender) <= 998),
  recipients jsonb not null default '[]'::jsonb check (jsonb_typeof(recipients) = 'array'),
  subject text not null default '' check (char_length(subject) <= 998),
  received_at timestamptz,
  snippet text check (snippet is null or char_length(snippet) <= 1000),
  body_text text check (body_text is null or char_length(body_text) <= 4000),
  labels jsonb not null default '[]'::jsonb check (jsonb_typeof(labels) = 'array'),
  categories jsonb not null default '[]'::jsonb check (jsonb_typeof(categories) = 'array'),
  attachments jsonb not null default '[]'::jsonb check (jsonb_typeof(attachments) = 'array'),
  importance text not null default 'normal' check (importance in ('low', 'normal', 'high')),
  status text not null default 'read' check (status in ('read', 'unread')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  unique (connection_id, provider_message_id),
  foreign key (connection_id, user_id)
    references public.connections (id, user_id) on delete cascade
);

create index email_messages_user_received_idx
  on public.email_messages (user_id, received_at desc nulls last)
  where deleted_at is null;

create index email_messages_connection_thread_idx
  on public.email_messages (connection_id, provider_thread_id, received_at desc nulls last)
  where deleted_at is null;

create trigger email_messages_set_updated_at
before update on public.email_messages
for each row execute function public.set_domain_record_updated_at();

alter table public.email_messages enable row level security;

revoke all on table public.email_messages from anon, authenticated;
grant select, insert, update on table public.email_messages to authenticated;

create policy email_messages_select_own
on public.email_messages
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy email_messages_insert_own
on public.email_messages
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy email_messages_update_own
on public.email_messages
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
