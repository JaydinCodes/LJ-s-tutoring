create table public.assignment_marking_reviews (
  submission_id uuid not null references public.assignment_submissions(id) on delete cascade,
  submission_revision integer not null,
  action text not null check (action in ('save', 'approve', 'reject', 'reopen', 'publish')),
  actor_profile_id uuid not null,
  created_at timestamptz not null default now(),
  original_ai jsonb,
  scores jsonb,
  raw_total numeric,
  max_total numeric,
  percentage numeric,
  feedback text,
  reason text,
  primary key (submission_id, submission_revision)
);

alter table public.assignment_marking_reviews enable row level security;
revoke all on public.assignment_marking_reviews from public, anon, authenticated;
grant select on public.assignment_marking_reviews to authenticated;
create policy assignment_marking_reviews_staff_read on public.assignment_marking_reviews
  for select to authenticated using (public.can_mark_submission(submission_id));

create function private.assignment_review_questions(p_submission public.assignment_submissions)
returns jsonb language sql stable set search_path = ''
as $$
  select case when jsonb_array_length(coalesce(p_submission.ai_math_result_json->'questions', '[]')) > 0
    then p_submission.ai_math_result_json->'questions'
    else jsonb_build_array(jsonb_build_object('id', 'overall', 'maxMarks', maximum,
      'marksAwarded', round(p_submission.ai_marks_awarded * maximum / 100, 2))) end
  from (select case
    when jsonb_typeof(p_submission.ai_assignment_snapshot_json->'total_marks') = 'number'
      and (p_submission.ai_assignment_snapshot_json->>'total_marks')::numeric between 1 and 1000
    then (p_submission.ai_assignment_snapshot_json->>'total_marks')::numeric else 100 end as maximum) totals;
$$;
revoke all on function private.assignment_review_questions(public.assignment_submissions) from public, anon, authenticated;

create or replace function private.guard_assignment_review_release()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.ai_math_result_json is not null and new.ai_math_result_json is distinct from old.ai_math_result_json then
    raise exception 'original_ai_draft_is_immutable' using errcode = '23514';
  end if;

  if old.ai_math_result_json is not null or old.ai_marks_awarded is not null
    or old.ai_assignment_snapshot_json->>'is_mathematics' = 'true'
    or exists (select 1 from public.assignment_marking_reviews r where r.submission_id = old.id) then
    if new.revision < old.revision then
      raise exception 'submission_revision_conflict' using errcode = '40001';
    end if;
    if (coalesce(new.marks_released, false) or coalesce(new.feedback_released, false)
      or coalesce(old.marks_released, false) or coalesce(old.feedback_released, false)) and
      (new.marks_awarded, new.feedback, new.rubric_scores_json, new.marks_released, new.feedback_released, new.status, new.released_at)
        is distinct from
      (old.marks_awarded, old.feedback, old.rubric_scores_json, old.marks_released, old.feedback_released, old.status, old.released_at)
      and not (new.revision = old.revision + 1 and exists (
        select 1 from public.assignment_marking_reviews r
        where r.submission_id = old.id and r.submission_revision = new.revision and r.action = 'publish'
          and r.percentage = new.marks_awarded and r.feedback is not distinct from new.feedback
          and r.scores = new.rubric_scores_json and new.status = 'marked'
          and new.marks_released and new.feedback_released
      )) then
      raise exception 'tutor_approval_required' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

create trigger guard_assignment_review_release before update of revision, marks_awarded, feedback, rubric_scores_json,
  marks_released, feedback_released, released_at, status, ai_math_result_json on public.assignment_submissions
  for each row execute function private.guard_assignment_review_release();

create or replace function public.save_assignment_marking_review(
  p_submission_id uuid, p_expected_revision integer, p_action text,
  p_scores jsonb default null, p_feedback text default null, p_reason text default null
)
returns public.assignment_marking_reviews language plpgsql security definer set search_path = ''
as $$
declare
  v_submission public.assignment_submissions;
  v_previous public.assignment_marking_reviews;
  v_review public.assignment_marking_reviews;
  v_actor uuid := public.current_profile_id();
  v_question jsonb;
  v_questions jsonb;
  v_key text;
  v_score numeric;
  v_max numeric;
  v_raw numeric := 0;
  v_total numeric := 0;
  v_count integer;
  v_percentage numeric;
  v_scores jsonb;
  v_feedback text;
  v_reason text := nullif(btrim(p_reason), '');
begin
  if v_actor is null or not public.can_mark_submission(p_submission_id)
    or (p_action = 'approve' and public.current_profile_role() is distinct from 'tutor'::public.user_role) then
    raise exception 'submission_review_not_allowed' using errcode = '42501';
  end if;
  if p_action is null or p_action not in ('save', 'approve', 'reject', 'reopen', 'publish') then
    raise exception 'invalid_review_action' using errcode = '23514';
  end if;
  if (p_action in ('reject', 'reopen') and v_reason is null) or length(v_reason) > 1000 or length(p_feedback) > 5000 then
    raise exception 'invalid_review_text' using errcode = '23514';
  end if;

  select * into v_submission from public.assignment_submissions where id = p_submission_id for update;
  if not found or v_submission.is_latest is false then
    raise exception 'submission_review_unavailable' using errcode = 'P0002';
  end if;
  if v_submission.revision is distinct from p_expected_revision then
    raise exception 'submission_revision_conflict' using errcode = '40001';
  end if;
  select * into v_previous from public.assignment_marking_reviews where submission_id = p_submission_id
    order by submission_revision desc limit 1;

  if p_action = 'publish' and (v_previous.action is distinct from 'approve' or v_previous.submission_revision <> v_submission.revision) then
    raise exception 'tutor_approval_required' using errcode = '42501';
  elsif p_action = 'reopen' and not (coalesce(v_previous.action in ('approve', 'publish', 'reject'), false)
      or (v_previous.action is null and v_submission.status in ('marked', 'returned'))) then
    raise exception 'invalid_review_transition' using errcode = '23514';
  elsif p_action in ('save', 'approve', 'reject') and (coalesce(v_previous.action in ('approve', 'publish', 'reject'), false)
      or (v_previous.action is null and v_submission.status in ('marked', 'returned'))) then
    raise exception 'reopen_review_first' using errcode = '23514';
  end if;

  if p_action in ('save', 'approve') then
    v_questions := private.assignment_review_questions(v_submission);
    if jsonb_typeof(p_scores) is distinct from 'object' then
      raise exception 'invalid_review_scores' using errcode = '23514';
    end if;
    select count(*) into v_count from jsonb_object_keys(p_scores);
    if v_count <> jsonb_array_length(v_questions) then
      raise exception 'invalid_review_scores' using errcode = '23514';
    end if;
    foreach v_question in array (select array_agg(value) from jsonb_array_elements(v_questions)) loop
      v_key := v_question->>'id';
      v_max := (v_question->>'maxMarks')::numeric;
      v_score := null;
      if jsonb_typeof(p_scores->v_key) = 'number' then
        v_score := (p_scores->>v_key)::numeric;
      elsif p_action = 'approve' or jsonb_typeof(p_scores->v_key) is distinct from 'null' then
        raise exception 'invalid_review_scores' using errcode = '23514';
      end if;
      if v_max is null or v_max <= 0 or v_score < 0 or v_score > v_max or v_score <> round(v_score, 2) then
        raise exception 'review_score_out_of_range' using errcode = '23514';
      end if;
      v_raw := v_raw + coalesce(v_score, 0);
      v_total := v_total + v_max;
    end loop;
    v_percentage := round(v_raw * 100 / v_total, 2);
    v_scores := p_scores;
    v_feedback := nullif(btrim(p_feedback), '');
  else
    v_raw := v_previous.raw_total;
    v_total := v_previous.max_total;
    v_percentage := v_previous.percentage;
    v_scores := v_previous.scores;
    v_feedback := case when v_previous.action is not null then v_previous.feedback else v_submission.feedback end;
  end if;

  insert into public.assignment_marking_reviews (submission_id, submission_revision, action, actor_profile_id,
    original_ai, scores, raw_total, max_total, percentage, feedback, reason)
  values (p_submission_id, v_submission.revision + 1, p_action, v_actor,
    coalesce(v_submission.ai_math_result_json, jsonb_build_object('percentage', v_submission.ai_marks_awarded,
      'feedback', v_submission.ai_feedback, 'rubricScores', v_submission.ai_rubric_scores_json)),
    v_scores, v_raw, v_total, v_percentage, v_feedback, v_reason)
  returning * into v_review;

  if p_action = 'publish' then
    perform public.mark_assignment_submission(p_submission_id, v_percentage, v_feedback, 'marked',
      v_scores, true, true, v_submission.revision);
  else
    update public.assignment_submissions set revision = v_review.submission_revision where id = p_submission_id;
  end if;
  return v_review;
end;
$$;

revoke all on function public.save_assignment_marking_review(uuid, integer, text, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.save_assignment_marking_review(uuid, integer, text, jsonb, text, text) to authenticated;