-- Integrations reuse the existing public.connections table. These tables only
-- model manual or provider-derived subscription facts; credentials remain in
-- the integration provider boundary and are never stored here.

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  source_connection_id uuid,
  service text not null check (char_length(trim(service)) between 1 and 160),
  plan text check (plan is null or char_length(trim(plan)) between 1 and 160),
  price numeric(14, 2) not null check (price > 0),
  currency char(3) not null default 'USD' check (currency = upper(currency)),
  billing_frequency text not null default 'monthly'
    check (billing_frequency in ('weekly', 'monthly', 'quarterly', 'yearly', 'custom')),
  next_billing_date date,
  start_date date,
  status text not null default 'active'
    check (status in ('active', 'paused', 'cancelled')),
  category text check (category is null or char_length(trim(category)) between 1 and 120),
  notes text check (notes is null or char_length(notes) <= 2000),
  source text not null default 'manual'
    check (source in ('manual', 'email', 'integration')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (source_connection_id, user_id)
    references public.connections (id, user_id) on delete set null
);

create table public.subscription_price_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  subscription_id uuid not null,
  price numeric(14, 2) not null check (price > 0),
  currency char(3) not null check (currency = upper(currency)),
  effective_on date not null default current_date,
  source text not null default 'manual'
    check (source in ('manual', 'email', 'integration')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  unique (id, user_id),
  foreign key (subscription_id, user_id)
    references public.subscriptions (id, user_id) on delete cascade
);

create index subscriptions_user_status_renewal_idx
  on public.subscriptions (user_id, status, next_billing_date)
  where deleted_at is null;

create index subscriptions_user_service_idx
  on public.subscriptions (user_id, lower(service))
  where deleted_at is null;

create index subscription_price_history_user_subscription_idx
  on public.subscription_price_history (user_id, subscription_id, effective_on desc, created_at desc)
  where deleted_at is null;

create function public.record_subscription_price_history()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.subscription_price_history (
    user_id,
    subscription_id,
    price,
    currency,
    effective_on,
    source
  ) values (
    new.user_id,
    new.id,
    new.price,
    new.currency,
    current_date,
    new.source
  );

  return new;
end;
$$;

create trigger subscriptions_record_initial_price
after insert on public.subscriptions
for each row
when (new.deleted_at is null)
execute function public.record_subscription_price_history();

create trigger subscriptions_record_changed_price
after update of price, currency on public.subscriptions
for each row
when (
  new.deleted_at is null
  and (
    new.price is distinct from old.price
    or new.currency is distinct from old.currency
  )
)
execute function public.record_subscription_price_history();

create trigger subscriptions_set_updated_at
before update on public.subscriptions
for each row execute function public.set_domain_record_updated_at();

create trigger subscription_price_history_set_updated_at
before update on public.subscription_price_history
for each row execute function public.set_domain_record_updated_at();

alter table public.subscriptions enable row level security;
alter table public.subscription_price_history enable row level security;

revoke all on table public.subscriptions from anon, authenticated;
revoke all on table public.subscription_price_history from anon, authenticated;

grant select, insert, update on table public.subscriptions to authenticated;
grant select, insert on table public.subscription_price_history to authenticated;

create policy subscriptions_select_own
on public.subscriptions
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy subscriptions_insert_own
on public.subscriptions
for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy subscriptions_update_own
on public.subscriptions
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy subscription_price_history_select_own
on public.subscription_price_history
for select
to authenticated
using ((select auth.uid()) = user_id);

create policy subscription_price_history_insert_own
on public.subscription_price_history
for insert
to authenticated
with check ((select auth.uid()) = user_id);

-- There are intentionally no DELETE grants or policies. Subscriptions are
-- archived by their owner with deleted_at, and price history is append-only.
