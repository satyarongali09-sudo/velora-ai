-- Durable, user-owned lifecycle records for explicitly approved AI actions.
-- This table stores proposals only. It does not grant an AI provider, browser,
-- or anonymous caller access to any business-table mutation.
create table public.action_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  action_type text not null check (
    action_type in (
      'create_task',
      'create_calendar_event',
      'create_note',
      'create_memory'
    )
  ),
  payload jsonb not null default '{}'::jsonb check (
    jsonb_typeof(payload) = 'object'
    and not (payload ? 'user_id')
    and not (payload ? 'userId')
  ),
  summary text not null check (char_length(trim(summary)) between 1 and 1000),
  status text not null default 'pending' check (
    status in ('pending', 'approved', 'executed', 'cancelled', 'failed')
  ),
  expires_at timestamptz not null default (now() + interval '15 minutes'),
  approved_at timestamptz,
  executed_at timestamptz,
  result_entity_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (expires_at > created_at),
  check (
    (status = 'pending' and approved_at is null and executed_at is null and result_entity_id is null)
    or (status = 'approved' and approved_at is not null and executed_at is null and result_entity_id is null)
    or (status = 'executed' and approved_at is not null and executed_at is not null and result_entity_id is not null)
    or (status = 'cancelled' and approved_at is null and executed_at is null and result_entity_id is null)
    or (status = 'failed' and approved_at is not null and executed_at is null and result_entity_id is null)
  )
);

create index action_proposals_user_status_created_idx
  on public.action_proposals (user_id, status, created_at desc);
create index action_proposals_pending_expiry_idx
  on public.action_proposals (expires_at)
  where status = 'pending';

alter table public.action_proposals enable row level security;

revoke all on table public.action_proposals from public, anon, authenticated;
grant select on table public.action_proposals to authenticated;

create policy action_proposals_select_own
on public.action_proposals
for select
to authenticated
using ((select auth.uid()) = user_id);

create function public.validate_action_proposal_transition()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.user_id <> old.user_id
    or new.action_type <> old.action_type
    or new.payload <> old.payload
    or new.summary <> old.summary
    or new.expires_at <> old.expires_at then
    raise exception 'Action proposal fields are immutable once issued.';
  end if;

  if old.status = 'pending' and new.status = 'approved' then
    if old.expires_at <= now() then
      raise exception 'Action proposal has expired.';
    end if;
    return new;
  end if;

  if old.status = 'pending' and new.status = 'cancelled' then
    return new;
  end if;

  if old.status = 'approved' and new.status in ('executed', 'failed') then
    return new;
  end if;

  raise exception 'Invalid action proposal state transition.';
end;
$$;

create trigger action_proposals_validate_transition
before update on public.action_proposals
for each row
execute function public.validate_action_proposal_transition();

create trigger action_proposals_set_updated_at
before update on public.action_proposals
for each row
execute function public.set_domain_record_updated_at();

-- All lifecycle transitions are conditional updates inside the database. Each
-- function derives ownership from auth.uid() and exposes no caller-supplied
-- user identifier. Direct table writes are intentionally unavailable.
create function public.issue_action_proposal(
  p_action_type text,
  p_payload jsonb,
  p_summary text,
  p_expires_at timestamptz default (now() + interval '15 minutes')
)
returns public.action_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.action_proposals;
begin
  if (select auth.uid()) is null then
    raise exception 'Authentication is required.' using errcode = '42501';
  end if;

  insert into public.action_proposals (
    user_id,
    action_type,
    payload,
    summary,
    expires_at
  )
  values (
    (select auth.uid()),
    p_action_type,
    p_payload,
    p_summary,
    p_expires_at
  )
  returning * into proposal;

  return proposal;
end;
$$;

create function public.claim_action_proposal(p_proposal_id uuid)
returns public.action_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.action_proposals;
begin
  update public.action_proposals
  set
    status = 'approved',
    approved_at = now()
  where id = p_proposal_id
    and user_id = (select auth.uid())
    and status = 'pending'
    and expires_at > now()
  returning * into proposal;

  if not found then
    raise exception 'Action proposal is no longer available.' using errcode = 'P0001';
  end if;

  return proposal;
end;
$$;

create function public.cancel_action_proposal(p_proposal_id uuid)
returns public.action_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.action_proposals;
begin
  update public.action_proposals
  set status = 'cancelled'
  where id = p_proposal_id
    and user_id = (select auth.uid())
    and status = 'pending'
  returning * into proposal;

  if not found then
    raise exception 'Action proposal cannot be cancelled.' using errcode = 'P0001';
  end if;

  return proposal;
end;
$$;

create function public.complete_action_proposal(
  p_proposal_id uuid,
  p_result_entity_id uuid
)
returns public.action_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.action_proposals;
begin
  update public.action_proposals
  set
    status = 'executed',
    executed_at = now(),
    result_entity_id = p_result_entity_id
  where id = p_proposal_id
    and user_id = (select auth.uid())
    and status = 'approved'
  returning * into proposal;

  if not found then
    raise exception 'Action proposal cannot be completed.' using errcode = 'P0001';
  end if;

  return proposal;
end;
$$;

create function public.fail_action_proposal(p_proposal_id uuid)
returns public.action_proposals
language plpgsql
security definer
set search_path = ''
as $$
declare
  proposal public.action_proposals;
begin
  update public.action_proposals
  set status = 'failed'
  where id = p_proposal_id
    and user_id = (select auth.uid())
    and status = 'approved'
  returning * into proposal;

  if not found then
    raise exception 'Action proposal cannot be marked as failed.' using errcode = 'P0001';
  end if;

  return proposal;
end;
$$;

revoke all on function public.issue_action_proposal(text, jsonb, text, timestamptz) from public;
revoke all on function public.claim_action_proposal(uuid) from public;
revoke all on function public.cancel_action_proposal(uuid) from public;
revoke all on function public.complete_action_proposal(uuid, uuid) from public;
revoke all on function public.fail_action_proposal(uuid) from public;

grant execute on function public.issue_action_proposal(text, jsonb, text, timestamptz) to authenticated;
grant execute on function public.claim_action_proposal(uuid) to authenticated;
grant execute on function public.cancel_action_proposal(uuid) to authenticated;
grant execute on function public.complete_action_proposal(uuid, uuid) to authenticated;
grant execute on function public.fail_action_proposal(uuid) to authenticated;
