create function public.get_assignment_marking_queue(p_scope text, p_search text default '', p_offset integer default 0)
returns table (submission_id uuid, assignment_title text, student_label text, submitted_at timestamptz,
  review_state text, grading_status text, requires_attention boolean)
language sql stable security definer set search_path = ''
as $$
  with staff as (
    select public.is_platform_admin() as admin, public.current_approved_active_tutor_id() as tutor,
      public.current_profile_id() as profile_id
  )
  select sub.id, assignment.title, coalesce(profile.full_name, 'Learner'), sub.submitted_at,
    state.value, sub.ai_grading_status,
    coalesce(sub.ai_math_result_json->'requiresAttention' = 'true'::jsonb, false)
  from public.assignment_submissions sub
  join public.assignments assignment on assignment.id = sub.assignment_id
  join public.students student on student.id = sub.student_id
  left join public.profiles profile on profile.id = student.profile_id
  cross join staff
  left join lateral (
    select review.action from public.assignment_marking_reviews review
    where review.submission_id = sub.id order by review.submission_revision desc limit 1
  ) latest on true
  cross join lateral (select coalesce(latest.action,
    case when sub.status in ('marked', 'returned') then 'legacy' else 'pending' end) as value) state
  where (staff.admin or (staff.tutor is not null and assignment.created_by = staff.profile_id))
    and sub.is_latest is not false
    and (case p_scope
      when 'pending' then state.value in ('pending', 'save', 'reopen')
      when 'approved' then state.value = 'approve'
      when 'closed' then state.value in ('reject', 'publish', 'legacy')
      else false end)
    and (coalesce(btrim(p_search), '') = '' or position(lower(left(btrim(p_search), 120)) in
      lower(assignment.title || ' ' || coalesce(profile.full_name, ''))) > 0)
  order by sub.submitted_at asc nulls last, sub.id
  limit 31 offset greatest(coalesce(p_offset, 0), 0);
$$;

create function public.get_assignment_marking_questions(p_submission_id uuid)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select private.assignment_review_questions(sub) from public.assignment_submissions sub
  where sub.id = p_submission_id and public.can_mark_submission(sub.id);
$$;

revoke all on function public.get_assignment_marking_queue(text, text, integer) from public, anon, authenticated;
grant execute on function public.get_assignment_marking_queue(text, text, integer) to authenticated;
revoke all on function public.get_assignment_marking_questions(uuid) from public, anon, authenticated;
grant execute on function public.get_assignment_marking_questions(uuid) to authenticated;