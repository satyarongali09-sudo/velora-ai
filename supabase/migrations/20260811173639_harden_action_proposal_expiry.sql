-- Proposal lifetime is a server-controlled trust boundary. The original
-- function accepted an optional expiry value, which allowed authenticated
-- callers to keep a proposal pending longer than the intended 15 minutes.
drop function if exists public.issue_action_proposal(text, jsonb, text, timestamptz);

create function public.issue_action_proposal(
  p_action_type text,
  p_payload jsonb,
  p_summary text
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
    now() + interval '15 minutes'
  )
  returning * into proposal;

  return proposal;
end;
$$;

revoke all on function public.issue_action_proposal(text, jsonb, text) from public;
grant execute on function public.issue_action_proposal(text, jsonb, text) to authenticated;
