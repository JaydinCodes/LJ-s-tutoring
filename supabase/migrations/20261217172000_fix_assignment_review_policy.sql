-- Use the existing authorization rule without exposing it as a public RPC.
create function private.can_read_assignment_marking_review(p_submission_id uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select public.can_mark_submission(p_submission_id);
$$;

revoke all on function private.can_read_assignment_marking_review(uuid) from public, anon, authenticated;
grant execute on function private.can_read_assignment_marking_review(uuid) to authenticated;

alter policy assignment_marking_reviews_staff_read on public.assignment_marking_reviews
  using (private.can_read_assignment_marking_review(submission_id));
