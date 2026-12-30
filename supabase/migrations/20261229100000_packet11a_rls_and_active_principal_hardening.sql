-- Packet 11A: Active Principal, Question Bank,
-- Storage/Parent Scopes, Mastery Evidence Guard, and Config-Gated Admin Step-Up.
--
-- Addresses: C-06 (SQL helpers), H-05, H-06, M-03, M-04, L-06.
-- Preserves: DATA-01 unreleased-mark redaction and AUTH-02 Community lockdown.

begin;

-- ===========================================================================
-- C-06: Enforce profile_identities.account_status = 'active' in remaining
--    operational/onboarding/organisation helper functions
-- ===========================================================================
create or replace function public.current_tutor_onboarding_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select t.id
  from public.tutors t
  join public.profile_identities pi on pi.profile_id = t.profile_id
  where pi.auth_user_id = auth.uid()
    and pi.account_status = 'active'
    and t.status in ('pending'::public.record_status, 'active'::public.record_status)
  limit 1
$$;

create or replace function public.current_student_org_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select s.organization_id
  from public.students s
  join public.profile_identities pi on pi.profile_id = s.profile_id
  where pi.auth_user_id = auth.uid()
    and pi.account_status = 'active'
    and s.status = 'active'::public.record_status
  limit 1
$$;

create or replace function public.current_org_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select om.organization_id
  from public.organization_members om
  join public.profile_identities pi on pi.profile_id = om.profile_id
  where pi.auth_user_id = auth.uid()
    and pi.account_status = 'active'
    and om.status = 'active'::public.record_status
    and (
      pi.role not in (
        'student'::public.user_role,
        'tutor'::public.user_role
      )
      or (
        pi.role = 'student'::public.user_role
        and exists (
          select 1
          from public.students s
          where s.profile_id = pi.profile_id
            and s.status = 'active'::public.record_status
        )
      )
      or (
        pi.role = 'tutor'::public.user_role
        and exists (
          select 1
          from public.tutors t
          where t.profile_id = pi.profile_id
            and t.status = 'active'::public.record_status
            and t.approval_status = 'approved'
        )
      )
    )
$$;

create or replace function public.current_org_role(org uuid)
returns public.org_member_role
language sql
stable
security definer
set search_path = ''
as $$
  select om.org_role
  from public.organization_members om
  join public.profile_identities pi on pi.profile_id = om.profile_id
  where pi.auth_user_id = auth.uid()
    and pi.account_status = 'active'
    and om.organization_id = org
    and om.status = 'active'::public.record_status
    and (
      pi.role not in (
        'student'::public.user_role,
        'tutor'::public.user_role
      )
      or (
        pi.role = 'student'::public.user_role
        and exists (
          select 1
          from public.students s
          where s.profile_id = pi.profile_id
            and s.status = 'active'::public.record_status
        )
      )
      or (
        pi.role = 'tutor'::public.user_role
        and exists (
          select 1
          from public.tutors t
          where t.profile_id = pi.profile_id
            and t.status = 'active'::public.record_status
            and t.approval_status = 'approved'
        )
      )
    )
  order by case om.org_role
    when 'coordinator' then 0
    else 1
  end
  limit 1
$$;

revoke all on function public.current_tutor_onboarding_id() from public, anon;
revoke all on function public.current_student_org_id() from public, anon;
revoke all on function public.current_org_ids() from public, anon;
revoke all on function public.current_org_role(uuid) from public, anon;
grant execute on function public.current_tutor_onboarding_id() to authenticated, service_role;
grant execute on function public.current_student_org_id() to authenticated, service_role;
grant execute on function public.current_org_ids() to authenticated, service_role;
grant execute on function public.current_org_role(uuid) to authenticated, service_role;

-- ===========================================================================
-- H-05: Close permissive direct-write bypass on public.assignments
-- ===========================================================================
drop policy if exists "assignments_coordinator_manage" on public.assignments;

drop policy if exists "assignments_coordinator_read" on public.assignments;
create policy "assignments_coordinator_read"
on public.assignments
for select
to authenticated
using (public.current_org_role(organization_id) = 'coordinator');

drop policy if exists "assignments_no_direct_insert" on public.assignments;
create policy "assignments_no_direct_insert"
on public.assignments
as restrictive
for insert
to authenticated
with check (false);

drop policy if exists "assignments_no_direct_update" on public.assignments;
create policy "assignments_no_direct_update"
on public.assignments
as restrictive
for update
to authenticated
using (false)
with check (false);

drop policy if exists "assignments_no_direct_delete" on public.assignments;
create policy "assignments_no_direct_delete"
on public.assignments
as restrictive
for delete
to authenticated
using (false);

revoke insert, update, delete on table public.assignments from public, anon, authenticated;
grant select on table public.assignments to authenticated;

-- ===========================================================================
-- H-06: Harden question bank, hints, links, misconceptions, skill content,
--    tutor decisions, and protect non-draft question versions from mutation
-- ===========================================================================
drop policy if exists "misconceptions_tutor_admin_read" on public.misconceptions;
create policy "misconceptions_tutor_admin_read"
on public.misconceptions
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "question_items_tutor_admin_read" on public.question_items;
create policy "question_items_tutor_admin_read"
on public.question_items
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "question_items_tutor_draft" on public.question_items;
create policy "question_items_tutor_draft"
on public.question_items
for insert
to authenticated
with check (
  public.current_approved_active_tutor_id() is not null
  and created_by = public.current_profile_id()
);

drop policy if exists "question_versions_tutor_admin_read" on public.question_versions;
create policy "question_versions_tutor_admin_read"
on public.question_versions
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "question_versions_tutor_draft" on public.question_versions;
create policy "question_versions_tutor_draft"
on public.question_versions
for insert
to authenticated
with check (
  public.current_approved_active_tutor_id() is not null
  and created_by = public.current_profile_id()
  and review_status = 'draft'
);

drop policy if exists "question_links_tutor_admin_read" on public.question_version_skill_links;
create policy "question_links_tutor_admin_read"
on public.question_version_skill_links
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "question_links_tutor_draft" on public.question_version_skill_links;
create policy "question_links_tutor_draft"
on public.question_version_skill_links
for insert
to authenticated
with check (
  public.current_approved_active_tutor_id() is not null
  and exists (
    select 1
    from public.question_versions qv
    where qv.id = question_version_skill_links.question_version_id
      and qv.created_by = public.current_profile_id()
      and qv.review_status = 'draft'
  )
);

drop policy if exists "question_misconceptions_tutor_admin_read" on public.question_version_misconceptions;
create policy "question_misconceptions_tutor_admin_read"
on public.question_version_misconceptions
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "question_misconceptions_tutor_draft" on public.question_version_misconceptions;
create policy "question_misconceptions_tutor_draft"
on public.question_version_misconceptions
for insert
to authenticated
with check (
  public.current_approved_active_tutor_id() is not null
  and exists (
    select 1
    from public.question_versions qv
    where qv.id = question_version_misconceptions.question_version_id
      and qv.created_by = public.current_profile_id()
      and qv.review_status = 'draft'
  )
);

drop policy if exists "question_hints_tutor_admin_read" on public.question_hints;
create policy "question_hints_tutor_admin_read"
on public.question_hints
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "question_hints_tutor_draft" on public.question_hints;
create policy "question_hints_tutor_draft"
on public.question_hints
for insert
to authenticated
with check (
  public.current_approved_active_tutor_id() is not null
  and exists (
    select 1
    from public.question_versions qv
    where qv.id = question_hints.question_version_id
      and qv.created_by = public.current_profile_id()
      and qv.review_status = 'draft'
  )
);

drop policy if exists "learning_skill_content_tutor_admin_read" on public.learning_skill_content;
create policy "learning_skill_content_tutor_admin_read"
on public.learning_skill_content
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_approved_active_tutor_id() is not null
);

drop policy if exists "tutor_decisions_tutor_admin_read" on public.tutor_recommendation_decisions;
create policy "tutor_decisions_tutor_admin_read"
on public.tutor_recommendation_decisions
for select
to authenticated
using (
  public.is_platform_admin()
  or (
    public.current_approved_active_tutor_id() is not null
    and tutor_id = public.current_approved_active_tutor_id()
  )
);

-- Freeze content submitted for review, approved, or retired. Rejected versions
-- are editable in the existing authoring workflow before they are resubmitted.
create or replace function private.prevent_non_draft_question_version_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.role(), '') <> 'authenticated' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if old.review_status <> 'draft' then
    if tg_op = 'DELETE' then
      raise exception 'non_draft_question_version_is_immutable' using errcode = '42501';
    end if;

    if old.review_status <> 'rejected' and (
      (to_jsonb(new) - array['review_status', 'reviewed_by', 'reviewed_at', 'review_notes'])
      is distinct from
      (to_jsonb(old) - array['review_status', 'reviewed_by', 'reviewed_at', 'review_notes'])
    ) then
      raise exception 'non_draft_question_version_is_immutable' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.prevent_non_draft_question_version_mutation()
from public, anon, authenticated, service_role;

drop trigger if exists trg_prevent_non_draft_question_version_mutation on public.question_versions;
create trigger trg_prevent_non_draft_question_version_mutation
before update or delete on public.question_versions
for each row execute function private.prevent_non_draft_question_version_mutation();

create or replace function private.prevent_non_draft_question_child_mutation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version_id uuid;
  v_status public.question_review_status;
begin
  if coalesce(auth.role(), '') <> 'authenticated' then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  if tg_op = 'UPDATE' and new.question_version_id is distinct from old.question_version_id then
    raise exception 'question_child_version_is_immutable' using errcode = '42501';
  end if;

  v_version_id := case when tg_op = 'DELETE' then old.question_version_id else new.question_version_id end;
  select qv.review_status into v_status
  from public.question_versions qv
  where qv.id = v_version_id
  for update;

  if v_status is null or v_status not in ('draft', 'rejected') then
    raise exception 'non_draft_question_version_is_immutable' using errcode = '42501';
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function private.prevent_non_draft_question_child_mutation()
from public, anon, authenticated, service_role;

drop trigger if exists trg_prevent_non_draft_question_hints_mutation on public.question_hints;
create trigger trg_prevent_non_draft_question_hints_mutation
before insert or update or delete on public.question_hints
for each row execute function private.prevent_non_draft_question_child_mutation();

drop trigger if exists trg_prevent_non_draft_question_links_mutation on public.question_version_skill_links;
create trigger trg_prevent_non_draft_question_links_mutation
before insert or update or delete on public.question_version_skill_links
for each row execute function private.prevent_non_draft_question_child_mutation();

drop trigger if exists trg_prevent_non_draft_question_misconceptions_mutation on public.question_version_misconceptions;
create trigger trg_prevent_non_draft_question_misconceptions_mutation
before insert or update or delete on public.question_version_misconceptions
for each row execute function private.prevent_non_draft_question_child_mutation();

-- ===========================================================================
-- M-04: Storage bucket caps/policies, classes_org_scoped_read, and
--    get_parent_learning_progress_summary active-record checks
-- ===========================================================================
update storage.buckets
set public = false,
    file_size_limit = 10 * 1024 * 1024,
    allowed_mime_types = array['application/pdf', 'image/png', 'image/jpeg', 'image/webp']
where id = 'tutor-documents';

drop policy if exists "tutors_upload_own_tutor_documents" on storage.objects;
create policy "tutors_upload_own_tutor_documents"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'tutor-documents'
  and public.current_profile_role() = 'tutor'
  and array_length(storage.foldername(name), 1) = 1
  and (storage.foldername(name))[1] = public.current_tutor_onboarding_id()::text
);

drop policy if exists "tutors_read_own_tutor_documents_or_admin" on storage.objects;
create policy "tutors_read_own_tutor_documents_or_admin"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'tutor-documents'
  and (
    public.is_platform_admin()
    or (
      array_length(storage.foldername(name), 1) = 1
      and (storage.foldername(name))[1] = public.current_tutor_onboarding_id()::text
    )
  )
);

drop policy if exists "admin_tutor_upload_assignment_files" on storage.objects;
create policy "admin_tutor_upload_assignment_files"
on storage.objects
for insert
to authenticated
with check (
  bucket_id = 'assignment-files'
  and name ~ '^[0-9a-fA-F-]{36}/staging/[0-9a-fA-F-]{36}/[^/]+$'
  and (
    public.is_platform_admin()
    or (
      public.current_approved_active_tutor_id() is not null
      and exists (
        select 1
        from public.assignments a
        where a.id::text = (storage.foldername(name))[1]
          and a.created_by = public.current_profile_id()
      )
    )
  )
);

-- Keep enrolled students & assigned tutors scoped via classes_select_scoped,
-- while limiting org-wide class reads to coordinators, partner viewers, and admins.
drop policy if exists "classes_select_scoped" on public.classes;
create policy "classes_select_scoped"
on public.classes
for select
to authenticated
using (
  public.is_platform_admin()
  or tutor_id = public.current_tutor_id()
  or id in (select public.current_student_class_ids())
);

drop policy if exists "classes_org_scoped_read" on public.classes;
create policy "classes_org_scoped_read"
on public.classes
for select
to authenticated
using (
  public.is_platform_admin()
  or public.current_org_role(organization_id) in ('coordinator', 'partner_viewer')
);

create or replace function public.get_parent_learning_progress_summary()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with linked as (
    select
      student.id,
      coalesce(profile.full_name, 'Learner') as student_name
    from public.guardians guardian
    join public.student_guardians link
      on link.guardian_id = guardian.id
     and link.status = 'active'
     and link.can_receive_reports
    join public.students student
      on student.id = link.student_id
     and student.status = 'active'
     and student.archived_at is null
    join public.profiles profile
      on profile.id = student.profile_id
     and profile.account_status = 'active'
    where guardian.profile_id = public.current_profile_id()
      and guardian.status = 'active'
      and guardian.archived_at is null
      and public.current_profile_role() = 'parent'
  ),
  latest as (
    select distinct on (evaluation.student_id, evaluation.skill_id)
      evaluation.student_id,
      evaluation.skill_id,
      evaluation.state,
      evaluation.determined_at
    from public.skill_mastery_evaluations evaluation
    join linked on linked.id = evaluation.student_id
    order by evaluation.student_id, evaluation.skill_id, evaluation.determined_at desc, evaluation.id desc
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'studentId', linked.id,
        'studentName', linked.student_name,
        'skills', coalesce((
          select jsonb_agg(
            jsonb_build_object(
              'skillName', skill.title,
              'state', latest.state,
              'determinedAt', latest.determined_at
            )
            order by skill.title
          )
          from latest
          join public.curriculum_skills skill on skill.id = latest.skill_id
          where latest.student_id = linked.id
        ), '[]'::jsonb),
        'completedActivities', (
          select count(*)
          from public.learner_activity_progress progress
          where progress.student_id = linked.id
            and progress.status = 'completed'
        )
      )
      order by linked.student_name
    ),
    '[]'::jsonb
  )
  from linked;
$$;

revoke all on function public.get_parent_learning_progress_summary() from public, anon;
grant execute on function public.get_parent_learning_progress_summary() to authenticated;

-- ===========================================================================
-- L-06: In-body service_role guard on get_skill_mastery_evidence_input
-- ===========================================================================
create or replace function public.get_skill_mastery_evidence_input(
  p_student_id uuid,
  p_skill_id uuid,
  p_misconception_lookback_days integer
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'not_authorized' using errcode = '42501';
  end if;

  with attempts as (
    select evidence.id, evidence.is_target_skill, evidence.cognitive_level, evidence.correct,
      (evidence.independence = 'independent' and not exists (
        select 1 from public.learning_attempt_hint_events hint where hint.learning_attempt_id = attempt.id
      )) as independent,
      attempt.id as attempt_id, attempt.occurred_at, evidence.recorded_at, version.question_item_id,
      lower(btrim(regexp_replace(version.prompt, '[[:space:]]+', ' ', 'g'))) as prompt_key,
      coalesce(nullif(version.answer_config->>'type', ''),
        case when version.answer_config ? 'correct_option' then 'multiple_choice' else 'response' end)
        || ':' || version.representation::text as format,
      case
        when version.activity_type = 'diagnostic' or exists (
          select 1 from public.diagnostic_blueprint_questions d where d.question_version_id = version.id
        ) then 'diagnostic'
        when attempt.evidence_context = 'formal_caps_assessment' or version.activity_type = 'caps_assessment'
          then 'topic'
        when exists (select 1 from public.independent_practice_questions q where q.attempt_id = attempt.id)
          then case when evidence.cognitive_level = 'problem_solving' then 'transfer' else 'independent' end
        when (version.activity_type in ('independent_practice','interleaved_review','investigation')
          or exists (
            select 1 from public.learning_activity_stage_questions q
            join public.learning_activity_stages stage on stage.id = q.learning_activity_stage_id
            where q.question_version_id = version.id
              and stage.stage_type in ('independent_practice','interleaved_review','exit_check')
          )) and not exists (
            select 1 from public.learning_activity_stage_questions q
            join public.learning_activity_stages stage on stage.id = q.learning_activity_stage_id
            where q.question_version_id = version.id
              and stage.stage_type not in ('independent_practice','interleaved_review','exit_check')
          ) then case when evidence.cognitive_level = 'problem_solving' then 'transfer' else 'independent' end
        else 'formative'
      end as purpose
    from public.learning_attempt_skill_evidence evidence
    join public.learning_attempts attempt on attempt.id = evidence.learning_attempt_id
    join public.question_versions version on version.id = attempt.question_version_id
    where evidence.skill_id = p_skill_id and attempt.student_id = p_student_id
      and attempt.status = 'evaluated' and attempt.source_submission_id is null
  ), completed_retrieval as (
    select a.id as evidence_id, check_row.id, check_row.outcome, check_row.completed_at,
      case when rule.version >= 2 then private.grade9_revision_signal(check_row) end as signal
    from public.learning_retention_checks check_row
    join public.learning_retention_rule_sets rule on rule.id = check_row.rule_set_id
    join attempts a on a.attempt_id = check_row.learning_attempt_id and a.is_target_skill
      and a.occurred_at >= greatest(check_row.due_at, check_row.created_at)
    where check_row.student_id = p_student_id and check_row.skill_id = p_skill_id
      and check_row.status = 'completed'
  ), retention as (
    select * from completed_retrieval order by completed_at desc, id desc limit 1
  ), active_signals as (
    select observed.id, observed.state, observed.determined_at, tag.code, observed.misconception_id
    from public.misconceptions tag
    join lateral (
      select history.id, history.state, history.determined_at, history.misconception_id
      from public.learner_misconceptions history
      where history.student_id = p_student_id and history.misconception_id = tag.id
      order by history.determined_at desc, history.id desc limit 1
    ) observed on true
    where tag.skill_id = p_skill_id and tag.is_active
  ), current_signals as (
    select observed.*, count(distinct a.question_item_id)::integer as evidence_count
    from active_signals latest
    join public.learner_misconceptions observed on observed.id = latest.id
    left join public.learner_misconceptions previous on previous.student_id = p_student_id
      and previous.misconception_id = observed.misconception_id and previous.state <> 'resolved'
      and previous.determined_at >= now() - make_interval(days => p_misconception_lookback_days)
      and not exists (
        select 1 from public.learner_misconceptions resolution
        where resolution.student_id = p_student_id and resolution.misconception_id = observed.misconception_id
          and resolution.state = 'resolved' and resolution.determined_at >= previous.determined_at
      )
    left join public.learner_misconception_evidence match on match.learner_misconception_id = previous.id
    left join attempts a on a.attempt_id = match.learning_attempt_id and a.independent and not a.correct and a.is_target_skill
    where latest.state <> 'resolved' and latest.determined_at >= now() - make_interval(days => p_misconception_lookback_days)
    group by observed.id
  )
  select jsonb_build_object(
    'asOf', now(),
    'evidence', coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'itemId', a.question_item_id, 'promptKey', a.prompt_key, 'format', a.format,
      'occurredAt', a.occurred_at, 'isTargetSkill', a.is_target_skill, 'independent', a.independent,
      'cognitiveLevel', a.cognitive_level, 'correct', a.correct,
      'purpose', case when exists (
        select 1 from completed_retrieval review where review.evidence_id = a.id
      ) then 'retention' else a.purpose end,
      'retentionSignal', (select review.signal from completed_retrieval review
        where review.evidence_id = a.id order by review.completed_at desc, review.id desc limit 1)
    ) order by a.occurred_at, a.id) from attempts a where a.purpose <> 'topic'), '[]'::jsonb),
    'misconceptions', coalesce((select jsonb_agg(jsonb_build_object(
      'id', signal.id, 'code', tag.code, 'state', signal.state, 'evidenceCount', signal.evidence_count,
      'critical', signal.state = 'confirmed' or signal.evidence_count >= 2
    ) order by tag.code)
    from current_signals signal join public.misconceptions tag on tag.id = signal.misconception_id), '[]'::jsonb),
    'retention', (select jsonb_build_object('evidenceId', evidence_id, 'outcome', outcome, 'signal', signal, 'id', id) from retention),
    'passedRetentionEvidenceIds', coalesce((select jsonb_agg(evidence_id order by evidence_id)
      from completed_retrieval where outcome = 'passed'), '[]'::jsonb),
    'prerequisites', coalesce((select jsonb_agg(jsonb_build_object(
      'id', skill.id, 'code', skill.skill_code, 'state', coalesce(latest.state::text, 'unassessed')
    ) order by skill.skill_code)
    from public.skill_prerequisites edge
    join public.curriculum_skills skill on skill.id = edge.prerequisite_skill_id and skill.is_active
    left join lateral (
      select evaluation.state from public.skill_mastery_evaluations evaluation
      where evaluation.student_id = p_student_id and evaluation.skill_id = skill.id
      order by evaluation.determined_at desc, evaluation.id desc limit 1
    ) latest on true where edge.skill_id = p_skill_id), '[]'::jsonb)
  )
  into v_result;

  return v_result;
end;
$$;

revoke all on function public.get_skill_mastery_evidence_input(uuid, uuid, integer)
from public, anon, authenticated;
grant execute on function public.get_skill_mastery_evidence_input(uuid, uuid, integer)
to service_role;

-- ===========================================================================
-- M-03: Config-gated admin step-up (AAL2) flag + truthful request_tutor_deletion
-- ===========================================================================
create schema if not exists private;

create table if not exists private.security_policy_flags (
  key text primary key,
  enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table private.security_policy_flags enable row level security;
revoke all on table private.security_policy_flags from public, anon, authenticated, service_role;

insert into private.security_policy_flags (key, enabled)
values ('enforce_admin_aal2', false)
on conflict (key) do nothing;

create or replace function private.is_admin_step_up_enforced()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select f.enabled from private.security_policy_flags f where f.key = 'enforce_admin_aal2'),
    false
  )
$$;

revoke all on function private.is_admin_step_up_enforced()
from public, anon, authenticated, service_role;

create or replace function public.require_admin_step_up()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_platform_admin() then
    return false;
  end if;

  if private.is_admin_step_up_enforced()
     and coalesce(auth.jwt() ->> 'aal', '') <> 'aal2' then
    raise exception 'admin_step_up_required' using errcode = '42501';
  end if;

  return true;
end;
$$;

revoke all on function public.require_admin_step_up() from public, anon;
grant execute on function public.require_admin_step_up() to authenticated, service_role;

create or replace function public.request_tutor_deletion(
  p_tutor_id uuid,
  p_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_request_id uuid;
begin
  if not public.require_admin_step_up() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if not exists (select 1 from public.tutors where id = p_tutor_id) then
    raise exception 'tutor_not_found' using errcode = 'P0002';
  end if;

  insert into public.tutor_deletion_requests (tutor_id, requested_by, reason)
  values (p_tutor_id, public.current_profile_id(), nullif(btrim(p_reason), ''))
  returning id into v_request_id;

  perform public.log_audit_event(
    'tutor.deletion_requested', 'tutor_deletion_request', v_request_id::text,
    jsonb_build_object('tutor_id', p_tutor_id)
  );
  return v_request_id;
exception when unique_violation then
  raise exception 'tutor_deletion_already_in_progress' using errcode = '23505';
end;
$$;

revoke all on function public.request_tutor_deletion(uuid, text) from public, anon, authenticated, service_role;
grant execute on function public.request_tutor_deletion(uuid, text) to authenticated;

commit;
