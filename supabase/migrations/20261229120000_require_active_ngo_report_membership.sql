-- Preserve the existing organisation aggregate and its suppression threshold.
begin;

create or replace function public.get_org_cohort_report(p_org_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_min_cohort_size constant int := 5;
  v_learner_count int;
  v_active_learner_count int;
  v_avg_progress_score numeric;
  v_submission_count int;
  v_marked_submission_count int;
  v_progress_distribution jsonb;
  v_session_count int;
  v_attended_session_count int;
  v_competency_evidence_count int;
  v_average_competency_score numeric;
  v_intervention_count int;
begin
  if not exists (
    select 1 from public.organization_members membership
    join public.profiles profile on profile.id = membership.profile_id
    where profile.auth_user_id = auth.uid()
      and profile.account_status = 'active'
      and membership.organization_id = p_org_id
      and membership.org_role = 'partner_viewer'
      and membership.status = 'active'
  ) then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  select count(*), count(*) filter (where student.status = 'active')
    into v_learner_count, v_active_learner_count
  from public.students student where student.organization_id = p_org_id;

  if v_learner_count < v_min_cohort_size then
    return jsonb_build_object('organization_id', p_org_id, 'learner_count', v_learner_count, 'suppressed', true, 'suppression_reason', format('cohort below minimum reporting size (fewer than %s learners)', v_min_cohort_size));
  end if;

  select avg(progress.score), count(*) into v_avg_progress_score, v_competency_evidence_count
  from public.competency_evidence progress
  join public.students student on student.id = progress.student_id
  where student.organization_id = p_org_id;

  select count(*), count(*) filter (where submission.status = 'marked')
    into v_submission_count, v_marked_submission_count
  from public.assignment_submissions submission
  join public.students student on student.id = submission.student_id
  where student.organization_id = p_org_id;

  select count(*), count(*) filter (where session.attendance_status in ('present', 'late'))
    into v_session_count, v_attended_session_count
  from public.sessions session
  join public.students student on student.id = session.student_id
  where student.organization_id = p_org_id;

  select avg(evidence.score) into v_average_competency_score
  from public.competency_evidence evidence
  join public.students student on student.id = evidence.student_id
  where student.organization_id = p_org_id;

  select count(*) into v_intervention_count
  from public.assignment_submissions submission
  join public.students student on student.id = submission.student_id
  where student.organization_id = p_org_id
    and submission.feedback_released is true
    and submission.rubric_scores_json ? '__learning_action';

  select coalesce(jsonb_agg(jsonb_build_object('cognitive_level', bucket.cognitive_level, 'count', bucket.learner_count)), '[]'::jsonb)
    into v_progress_distribution
  from (select evidence.cognitive_level, count(*) as learner_count from public.competency_evidence evidence join public.students student on student.id = evidence.student_id where student.organization_id = p_org_id group by evidence.cognitive_level) bucket;

  return jsonb_build_object(
    'organization_id', p_org_id, 'learner_count', v_learner_count, 'active_learner_count', v_active_learner_count,
    'suppressed', false, 'average_progress_score', round(coalesce(v_avg_progress_score, 0), 2),
    'submission_count', v_submission_count, 'marked_submission_count', v_marked_submission_count,
    'session_count', v_session_count, 'attended_session_count', v_attended_session_count,
    'attendance_rate', case when v_session_count > 0 then round(v_attended_session_count::numeric / v_session_count * 100, 2) else null end,
    'competency_evidence_count', v_competency_evidence_count, 'average_competency_score', round(v_average_competency_score, 2),
    'intervention_count', v_intervention_count, 'progress_distribution_by_cognitive_level', v_progress_distribution
  );
end;
$$;

revoke execute on function public.get_org_cohort_report(uuid) from public;
grant execute on function public.get_org_cohort_report(uuid) to authenticated;

commit;
