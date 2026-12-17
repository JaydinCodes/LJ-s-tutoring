-- Packet 07: Academic Management & Student Progress Tracking
-- Reuses assignments, assignment_submissions, baseline_assessments, learning_goals,
-- student_exam_events, student_progress, competency_evidence, sessions, guardians,
-- student_guardians, and Packet 03 client communications.

begin;

-- 1) Optional work_type classification on assignments (assignment | homework | assessment)
alter table public.assignments
  add column if not exists work_type text not null default 'assignment';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'assignments_work_type_check'
      and conrelid = 'public.assignments'::regclass
  ) then
    alter table public.assignments
      add constraint assignments_work_type_check
      check (work_type in ('assignment', 'homework', 'assessment'));
  end if;
end $$;

-- 2) Private storage bucket for generated branded progress report PDFs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-progress-reports',
  'student-progress-reports',
  false,
  10485760,
  array['application/pdf']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 10485760,
      allowed_mime_types = array['application/pdf'];

-- 3) Report numbering sequence & published progress report snapshots
create sequence if not exists private.student_progress_report_seq;

create table if not exists public.student_progress_reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  student_id uuid not null references public.students(id) on delete cascade,
  report_number text not null unique,
  period_label text not null check (char_length(btrim(period_label)) between 2 and 120),
  period_start date not null,
  period_end date not null check (period_end >= period_start),
  status text not null default 'published' check (status in ('draft', 'published', 'archived')),
  guardian_visible boolean not null default true,
  summary_comment text check (char_length(coalesce(summary_comment, '')) <= 2000),
  recommended_actions text check (char_length(coalesce(recommended_actions, '')) <= 2000),
  metrics_json jsonb not null default '{}'::jsonb check (jsonb_typeof(metrics_json) = 'object'),
  subjects_json jsonb not null default '[]'::jsonb check (jsonb_typeof(subjects_json) = 'array'),
  gaps_json jsonb not null default '[]'::jsonb check (jsonb_typeof(gaps_json) = 'array'),
  objectives_json jsonb not null default '[]'::jsonb check (jsonb_typeof(objectives_json) = 'array'),
  lessons_json jsonb not null default '[]'::jsonb check (jsonb_typeof(lessons_json) = 'array'),
  results_json jsonb not null default '[]'::jsonb check (jsonb_typeof(results_json) = 'array'),
  pdf_storage_path text,
  created_by uuid references public.profiles(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_progress_reports_student_created
  on public.student_progress_reports (student_id, created_at desc);

create index if not exists idx_student_progress_reports_org_status
  on public.student_progress_reports (organization_id, status, created_at desc);

alter table public.student_progress_reports enable row level security;

drop policy if exists "student_progress_reports_select_scoped" on public.student_progress_reports;
create policy "student_progress_reports_select_scoped"
on public.student_progress_reports for select to authenticated
using (
  public.is_platform_admin()
  or (
    status = 'published'
    and student_id = public.current_student_id()
  )
  or (
    status = 'published'
    and guardian_visible = true
    and public.current_profile_role() = 'parent'::public.user_role
    and exists (
      select 1
      from public.student_guardians sg
      join public.guardians g on g.id = sg.guardian_id
      where sg.student_id = public.student_progress_reports.student_id
        and sg.status = 'active'::public.record_status
        and sg.can_receive_reports = true
        and g.profile_id = public.current_profile_id()
        and g.status = 'active'::public.record_status
        and g.archived_at is null
    )
  )
  or exists (
    select 1
    from public.tutor_student_allocations a
    where a.student_id = public.student_progress_reports.student_id
      and a.tutor_id = public.current_tutor_id()
      and a.status = 'active'::public.record_status
  )
);

drop policy if exists "student_progress_reports_no_direct_insert" on public.student_progress_reports;
create policy "student_progress_reports_no_direct_insert"
on public.student_progress_reports for insert to authenticated
with check (false);

drop policy if exists "student_progress_reports_no_direct_update" on public.student_progress_reports;
create policy "student_progress_reports_no_direct_update"
on public.student_progress_reports for update to authenticated
using (false)
with check (false);

drop policy if exists "student_progress_reports_no_direct_delete" on public.student_progress_reports;
create policy "student_progress_reports_no_direct_delete"
on public.student_progress_reports for delete to authenticated
using (false);

revoke all on public.student_progress_reports from public, anon, authenticated;
grant select on public.student_progress_reports to authenticated;
grant select, insert, update, delete on public.student_progress_reports to service_role;

-- 4) Packet 03 integration: allow progress_report document attachment kind & seed default templates
alter table public.communication_messages
  drop constraint if exists communication_messages_document_kind_check;

alter table public.communication_messages
  add constraint communication_messages_document_kind_check
  check (document_kind is null or document_kind in ('invoice', 'receipt', 'progress_report'));

insert into public.communication_templates (
  key, name, channel, category, subject, body, provider_template_name, provider_language, variable_names, active
) values
(
  'progress-report.email',
  'Student Progress Report (Email)',
  'email',
  'general',
  'Progress Report {{report_number}} for {{student_name}} ({{period_label}})',
  E'Dear {{recipient_name}},\n\nPlease find attached the latest progress report ({{report_number}}) for {{student_name}} covering {{period_label}}.\n\nHighlights:\n- Overall average: {{average_mark}}\n- Attendance rate: {{attendance_rate}}\n\nSummary:\n{{summary_comment}}\n\nYou can also view this report and track ongoing progress anytime in your parent portal: {{portal_url}}\n\nWarm regards,\n{{issuer_name}}',
  null,
  'en_ZA',
  '["student_name", "report_number", "period_label", "average_mark", "attendance_rate", "summary_comment", "issuer_name", "portal_url"]'::jsonb,
  true
),
(
  'progress-report.whatsapp',
  'Student Progress Report (WhatsApp)',
  'whatsapp',
  'general',
  null,
  'Hi {{recipient_name}}, {{student_name}}''s progress report ({{report_number}}, {{period_label}}) is now ready. Average: {{average_mark}} | Attendance: {{attendance_rate}}. View it in the parent portal: {{portal_url}}',
  'odysseus_progress_report_ready',
  'en_ZA',
  '["recipient_name", "student_name", "report_number", "period_label", "average_mark", "attendance_rate", "portal_url"]'::jsonb,
  true
)
on conflict (key) do nothing;

-- 5) Helper: check whether caller can view academic progress for a student
create or replace function private.can_access_student_academics(p_student_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if public.is_platform_admin() then
    return 'admin';
  end if;
  if p_student_id = public.current_student_id() then
    return 'student';
  end if;
  if exists (
    select 1
    from public.tutor_student_allocations a
    where a.student_id = p_student_id
      and a.tutor_id = public.current_tutor_id()
      and a.status = 'active'::public.record_status
  ) then
    return 'tutor';
  end if;
  if public.current_profile_role() = 'parent'::public.user_role
     and exists (
       select 1
       from public.student_guardians sg
       join public.guardians g on g.id = sg.guardian_id
       where sg.student_id = p_student_id
         and sg.status = 'active'::public.record_status
         and sg.can_receive_reports = true
         and g.profile_id = public.current_profile_id()
         and g.status = 'active'::public.record_status
         and g.archived_at is null
     ) then
    return 'parent';
  end if;
  return null;
end;
$$;

revoke all on function private.can_access_student_academics(uuid) from public, anon, authenticated;

-- 6) Core academic analytics, subject breakdown, learning gaps, trends, objectives, and lesson history RPC
create or replace function public.get_student_academic_analytics(
  p_student_id uuid,
  p_period_start date default null,
  p_period_end date default null,
  p_released_only boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_role text;
  v_released_only boolean;
  v_student record;
  v_start date := coalesce(p_period_start, (current_date - interval '90 days')::date);
  v_end date := coalesce(p_period_end, current_date);
  v_subjects jsonb;
  v_gaps jsonb;
  v_trend jsonb;
  v_lessons jsonb;
  v_objectives jsonb;
  v_exams jsonb;
  v_results jsonb;
  v_assignments jsonb;
  v_summary jsonb;
begin
  if p_student_id is null then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  if v_end < v_start then
    raise exception 'invalid_period' using errcode = '22023';
  end if;

  v_role := private.can_access_student_academics(p_student_id);
  if v_role is null then
    raise exception 'academic_forbidden' using errcode = '42501';
  end if;

  -- Guardians and students only ever see released marks/feedback; admins/tutors may request released-only for report snapshots.
  v_released_only := p_released_only or v_role in ('parent', 'student');

  select
    s.id,
    s.profile_id,
    s.organization_id,
    p.full_name,
    p.email,
    s.grade,
    s.school,
    s.subjects,
    s.status
  into v_student
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.id = p_student_id;

  if not found then
    raise exception 'student_not_found' using errcode = 'P0002';
  end if;

  -- A) Marked / released assignment & assessment results in window
  with scoped_results as (
    select
      sub.id as submission_id,
      a.id as assignment_id,
      a.title as assignment_title,
      coalesce(a.work_type, 'assignment') as work_type,
      coalesce(subj.name, 'General') as subject_name,
      sub.marks_awarded::numeric(5,1) as marks_awarded,
      case
        when not v_released_only or coalesce(sub.feedback_released, false) then sub.feedback
        else null
      end as feedback,
      sub.status::text as status,
      coalesce(sub.marks_released, false) as marks_released,
      coalesce(sub.feedback_released, false) as feedback_released,
      sub.submitted_at,
      sub.released_at,
      coalesce(sub.released_at, sub.submitted_at)::date as effective_date
    from public.assignment_submissions sub
    join public.assignments a on a.id = sub.assignment_id
    left join public.subjects subj on subj.id = a.subject_id
    where sub.student_id = p_student_id
      and coalesce(sub.is_latest, true) = true
      and sub.marks_awarded is not null
      and (not v_released_only or coalesce(sub.marks_released, false) = true)
      and coalesce(sub.released_at, sub.submitted_at)::date between v_start and v_end
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'submission_id', r.submission_id,
        'assignment_id', r.assignment_id,
        'assignment_title', r.assignment_title,
        'work_type', r.work_type,
        'subject_name', r.subject_name,
        'marks_awarded', r.marks_awarded,
        'feedback', r.feedback,
        'status', r.status,
        'marks_released', r.marks_released,
        'feedback_released', r.feedback_released,
        'submitted_at', r.submitted_at,
        'released_at', r.released_at
      ) order by coalesce(r.released_at, r.submitted_at) desc, r.submission_id
    ),
    '[]'::jsonb
  )
  into v_results
  from scoped_results r;

  -- B) Unified chronological evidence points across assignments, baseline assessments, and student_progress
  with evidence_points as (
    select
      coalesce(subj.name, 'General') as subject_name,
      a.title as label,
      sub.marks_awarded::numeric(6,2) as score,
      coalesce(sub.released_at, sub.submitted_at) as recorded_at,
      coalesce(a.work_type, 'assignment') as source
    from public.assignment_submissions sub
    join public.assignments a on a.id = sub.assignment_id
    left join public.subjects subj on subj.id = a.subject_id
    where sub.student_id = p_student_id
      and coalesce(sub.is_latest, true) = true
      and sub.marks_awarded is not null
      and (not v_released_only or coalesce(sub.marks_released, false) = true)
      and coalesce(sub.released_at, sub.submitted_at)::date between v_start and v_end

    union all

    select
      coalesce(nullif(btrim(b.subject), ''), 'General') as subject_name,
      coalesce(b.level_band, 'Baseline assessment') as label,
      b.percentage::numeric(6,2) as score,
      b.completed_at as recorded_at,
      'baseline' as source
    from public.baseline_assessments b
    where b.student_id = p_student_id
      and b.completed_at::date between v_start and v_end

    union all

    select
      coalesce(subj.name, 'General') as subject_name,
      sp.topic as label,
      sp.score::numeric(6,2) as score,
      sp.recorded_at as recorded_at,
      'topic_progress' as source
    from public.student_progress sp
    left join public.subjects subj on subj.id = sp.subject_id
    where sp.student_id = p_student_id
      and sp.recorded_at::date between v_start and v_end
  ),
  ordered_points as (
    select
      ep.*,
      row_number() over (partition by ep.subject_name order by ep.recorded_at asc, ep.label asc) as rn_asc,
      row_number() over (partition by ep.subject_name order by ep.recorded_at desc, ep.label desc) as rn_desc
    from evidence_points ep
  ),
  subject_rollup as (
    select
      op.subject_name,
      round(avg(op.score), 1) as average_mark,
      round(min(op.score), 1) as min_mark,
      round(max(op.score), 1) as max_mark,
      count(*)::integer as evidence_count,
      max(op.score) filter (where op.rn_asc = 1) as earliest_mark,
      max(op.score) filter (where op.rn_desc = 1) as latest_mark
    from ordered_points op
    group by op.subject_name
  )
  select
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'subject_name', sr.subject_name,
            'average_mark', sr.average_mark,
            'min_mark', sr.min_mark,
            'max_mark', sr.max_mark,
            'earliest_mark', round(sr.earliest_mark, 1),
            'latest_mark', round(sr.latest_mark, 1),
            'trend_delta', case when sr.evidence_count >= 2 then round(sr.latest_mark - sr.earliest_mark, 1) else 0 end,
            'trend_direction', case
              when sr.evidence_count < 2 then 'baseline'
              when (sr.latest_mark - sr.earliest_mark) >= 5 then 'improving'
              when (sr.latest_mark - sr.earliest_mark) <= -5 then 'declining'
              else 'stable'
            end,
            'evidence_count', sr.evidence_count
          ) order by sr.subject_name asc
        )
        from subject_rollup sr
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'date', op.recorded_at::date,
            'recorded_at', op.recorded_at,
            'subject_name', op.subject_name,
            'label', op.label,
            'score', round(op.score, 1),
            'source', op.source
          ) order by op.recorded_at asc, op.label asc
        )
        from (select * from ordered_points order by recorded_at desc limit 24) op
      ),
      '[]'::jsonb
    )
  into v_subjects, v_trend;

  -- C) Learning gap identification (topics / assessments / subjects below 65%)
  with raw_gaps as (
    -- Latest topic score per (subject, topic) below 65%
    select
      distinct on (coalesce(subj.name, 'General'), lower(sp.topic))
      coalesce(subj.name, 'General') as subject_name,
      sp.topic as area,
      round(sp.score::numeric, 1) as current_score,
      case when sp.score < 50 then 'high' else 'moderate' end as severity,
      'topic_progress' as source,
      'Topic mastery below target threshold (65%).' as detail,
      sp.recorded_at
    from public.student_progress sp
    left join public.subjects subj on subj.id = sp.subject_id
    where sp.student_id = p_student_id
      and sp.recorded_at::date between v_start and v_end
    order by coalesce(subj.name, 'General'), lower(sp.topic), sp.recorded_at desc
  ),
  filtered_topic_gaps as (
    select subject_name, area, current_score, severity, source, detail, recorded_at
    from raw_gaps
    where current_score < 65
  ),
  assessment_gaps as (
    select
      coalesce(subj.name, 'General') as subject_name,
      a.title as area,
      round(sub.marks_awarded::numeric, 1) as current_score,
      case when sub.marks_awarded < 50 then 'high' else 'moderate' end as severity,
      coalesce(a.work_type, 'assignment') as source,
      coalesce(
        case when not v_released_only or coalesce(sub.feedback_released, false) then nullif(btrim(sub.feedback), '') else null end,
        'Score below 65% target; targeted review recommended.'
      ) as detail,
      coalesce(sub.released_at, sub.submitted_at) as recorded_at
    from public.assignment_submissions sub
    join public.assignments a on a.id = sub.assignment_id
    left join public.subjects subj on subj.id = a.subject_id
    where sub.student_id = p_student_id
      and coalesce(sub.is_latest, true) = true
      and sub.marks_awarded is not null
      and sub.marks_awarded < 65
      and (not v_released_only or coalesce(sub.marks_released, false) = true)
      and coalesce(sub.released_at, sub.submitted_at)::date between v_start and v_end
  ),
  baseline_gaps as (
    select
      coalesce(nullif(btrim(b.subject), ''), 'General') as subject_name,
      coalesce(b.level_band, 'Baseline assessment') as area,
      round(b.percentage::numeric, 1) as current_score,
      case when b.percentage < 50 then 'high' else 'moderate' end as severity,
      'baseline' as source,
      'Baseline diagnostic below 65% target.' as detail,
      b.completed_at as recorded_at
    from public.baseline_assessments b
    where b.student_id = p_student_id
      and b.percentage < 65
      and b.completed_at::date between v_start and v_end
  ),
  all_gaps as (
    select * from filtered_topic_gaps
    union all
    select * from assessment_gaps
    union all
    select * from baseline_gaps
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'subject_name', g.subject_name,
        'area', g.area,
        'current_score', g.current_score,
        'severity', g.severity,
        'source', g.source,
        'detail', g.detail,
        'recorded_at', g.recorded_at
      ) order by (case when g.severity = 'high' then 0 else 1 end), g.current_score asc, g.recorded_at desc
    ),
    '[]'::jsonb
  )
  into v_gaps
  from (select * from all_gaps order by (case when severity = 'high' then 0 else 1 end), current_score asc limit 12) g;

  -- D) Tutor feedback & lesson history (approved sessions; never expose tutor_private_notes to student/parent)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'session_id', sess.id,
        'date', sess.date,
        'start_time', sess.start_time,
        'end_time', sess.end_time,
        'duration_minutes', sess.duration_minutes,
        'attendance_status', coalesce(sess.attendance_status, 'present'),
        'tutor_name', coalesce(tp.full_name, 'Assigned tutor'),
        'subject_name', coalesce(subj.name, 'Tutoring'),
        'topics_covered', sess.topics_covered,
        'homework_assigned', sess.homework_assigned,
        'student_summary', sess.student_summary,
        'learner_struggles', case when v_role in ('admin', 'tutor') and not p_released_only then sess.learner_struggles else null end
      ) order by sess.date desc, sess.start_time desc
    ),
    '[]'::jsonb
  )
  into v_lessons
  from (
    select s.*
    from public.sessions s
    where s.student_id = p_student_id
      and s.status = 'approved'
      and s.date between v_start and v_end
    order by s.date desc, s.start_time desc
    limit 20
  ) sess
  left join public.tutors t on t.id = sess.tutor_id
  left join public.profiles tp on tp.id = t.profile_id
  left join public.tutor_student_allocations a on a.id = sess.tutor_student_allocation_id
  left join public.subjects subj on subj.id = a.subject_id;

  -- E) Individual learning objectives (learning_goals)
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', lg.id,
        'title', lg.title,
        'description', lg.description,
        'category', lg.category::text,
        'subject', lg.subject,
        'target_value', lg.target_value,
        'current_value', lg.current_value,
        'progress_pct', case
          when lg.target_value is not null and lg.target_value > 0 and lg.current_value is not null
            then least(100, greatest(0, round((lg.current_value / lg.target_value) * 100, 1)))
          when lg.status = 'completed'::public.learning_goal_status then 100
          else null
        end,
        'due_date', lg.due_date,
        'status', lg.status::text,
        'visible_to_student', lg.visible_to_student,
        'visible_to_tutor', lg.visible_to_tutor,
        'updated_at', lg.updated_at
      ) order by (case when lg.status = 'active'::public.learning_goal_status then 0 else 1 end), lg.due_date asc nulls last, lg.created_at desc
    ),
    '[]'::jsonb
  )
  into v_objectives
  from public.learning_goals lg
  where lg.student_id = p_student_id
    and (
      v_role = 'admin'
      or (v_role = 'tutor' and lg.visible_to_tutor = true)
      or (v_role in ('student', 'parent') and lg.visible_to_student = true)
    );

  -- F) Upcoming exams
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', e.id,
        'subject', e.subject,
        'title', e.title,
        'exam_date', e.exam_date
      ) order by e.exam_date asc
    ),
    '[]'::jsonb
  )
  into v_exams
  from public.student_exam_events e
  where e.student_id = p_student_id
    and e.exam_date >= current_date - interval '14 days';

  -- G) Assignment, homework & assessment submission tracking for this student
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'assignment_id', a.id,
        'title', a.title,
        'work_type', coalesce(a.work_type, 'assignment'),
        'subject_name', coalesce(subj.name, 'General'),
        'due_date', a.due_date,
        'assignment_status', a.status::text,
        'submission_id', sub.id,
        'submission_status', coalesce(sub.status::text, 'not_submitted'),
        'marks_awarded', case when not v_released_only or coalesce(sub.marks_released, false) then sub.marks_awarded else null end,
        'marks_released', coalesce(sub.marks_released, false),
        'submitted_at', sub.submitted_at
      ) order by a.due_date desc nulls last, a.created_at desc
    ),
    '[]'::jsonb
  )
  into v_assignments
  from (
    select a.*
    from public.assignments a
    where a.status in ('published'::public.assignment_status, 'closed'::public.assignment_status)
      and (a.grade is null or v_student.grade is null or a.grade = v_student.grade)
    order by a.due_date desc nulls last, a.created_at desc
    limit 25
  ) a
  left join public.subjects subj on subj.id = a.subject_id
  left join lateral (
    select s.*
    from public.assignment_submissions s
    where s.assignment_id = a.id
      and s.student_id = p_student_id
      and coalesce(s.is_latest, true) = true
    order by s.submitted_at desc nulls last, s.id desc
    limit 1
  ) sub on true;

  -- H) Overall KPI summary
  with period_sessions as (
    select
      count(*)::integer as total_approved,
      count(*) filter (where coalesce(attendance_status, 'present') in ('present', 'late'))::integer as attended,
      round(
        coalesce(sum(duration_minutes) filter (where coalesce(attendance_status, 'present') in ('present', 'late')), 0) / 60.0,
        2
      ) as approved_hours
    from public.sessions
    where student_id = p_student_id
      and status = 'approved'
      and date between v_start and v_end
  ),
  trend_bounds as (
    select
      round(avg((elem ->> 'score')::numeric), 1) as overall_average,
      count(*)::integer as evidence_total,
      (select (x ->> 'score')::numeric from jsonb_array_elements(v_trend) x limit 1) as first_score,
      (select (x ->> 'score')::numeric from jsonb_array_elements(v_trend) with ordinality t(x, ord) order by ord desc limit 1) as last_score
    from jsonb_array_elements(v_trend) elem
  ),
  goal_counts as (
    select
      count(*) filter (where (g ->> 'status') = 'active')::integer as active_goals,
      count(*) filter (where (g ->> 'status') = 'completed')::integer as achieved_goals
    from jsonb_array_elements(v_objectives) g
  ),
  work_counts as (
    select
      count(*)::integer as total_assigned,
      count(*) filter (where (w ->> 'submission_status') <> 'not_submitted')::integer as submitted_count,
      count(*) filter (where (w ->> 'marks_awarded') is not null)::integer as graded_count,
      count(*) filter (where (w ->> 'submission_status') = 'submitted')::integer as pending_grading
    from jsonb_array_elements(v_assignments) w
  )
  select jsonb_build_object(
    'overall_average', tb.overall_average,
    'trend_delta', case when tb.evidence_total >= 2 then round(tb.last_score - tb.first_score, 1) else 0 end,
    'trend_direction', case
      when tb.evidence_total < 2 then 'baseline'
      when (tb.last_score - tb.first_score) >= 5 then 'improving'
      when (tb.last_score - tb.first_score) <= -5 then 'declining'
      else 'stable'
    end,
    'evidence_count', tb.evidence_total,
    'approved_sessions', ps.total_approved,
    'attended_sessions', ps.attended,
    'attendance_rate', case when ps.total_approved > 0 then round((ps.attended::numeric / ps.total_approved::numeric) * 100, 1) else null end,
    'approved_hours', ps.approved_hours,
    'active_goals', gc.active_goals,
    'achieved_goals', gc.achieved_goals,
    'gaps_count', jsonb_array_length(v_gaps),
    'total_assigned', wc.total_assigned,
    'submitted_count', wc.submitted_count,
    'graded_count', wc.graded_count,
    'pending_grading', wc.pending_grading,
    'submission_rate', case when wc.total_assigned > 0 then round((wc.submitted_count::numeric / wc.total_assigned::numeric) * 100, 1) else null end
  )
  into v_summary
  from period_sessions ps, trend_bounds tb, goal_counts gc, work_counts wc;

  return jsonb_build_object(
    'student', jsonb_build_object(
      'student_id', v_student.id,
      'full_name', v_student.full_name,
      'email', v_student.email,
      'grade', v_student.grade,
      'school', v_student.school,
      'subjects', coalesce(v_student.subjects, '{}'::text[]),
      'status', v_student.status::text
    ),
    'period', jsonb_build_object(
      'start', v_start,
      'end', v_end
    ),
    'summary', v_summary,
    'subjects', v_subjects,
    'gaps', v_gaps,
    'trend', v_trend,
    'lessons', v_lessons,
    'objectives', v_objectives,
    'exams', v_exams,
    'results', v_results,
    'assignments', v_assignments
  );
end;
$$;

revoke all on function public.get_student_academic_analytics(uuid, date, date, boolean) from public, anon;
grant execute on function public.get_student_academic_analytics(uuid, date, date, boolean) to authenticated;

-- 7) Generate & publish an immutable progress report snapshot (admin-only)
create or replace function public.generate_student_progress_report(
  p_student_id uuid,
  p_period_label text,
  p_period_start date,
  p_period_end date,
  p_summary_comment text default null,
  p_recommended_actions text default null,
  p_guardian_visible boolean default true
)
returns public.student_progress_reports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student public.students%rowtype;
  v_analytics jsonb;
  v_number text;
  v_path text;
  v_report public.student_progress_reports%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_student_id is null or nullif(btrim(coalesce(p_period_label, '')), '') is null
     or p_period_start is null or p_period_end is null or p_period_end < p_period_start then
    raise exception 'progress_report_invalid_request' using errcode = '22023';
  end if;

  select * into v_student from public.students where id = p_student_id;
  if not found then
    raise exception 'student_not_found' using errcode = 'P0002';
  end if;

  -- Build guardian-safe released snapshot (never includes unreleased marks or tutor_private_notes)
  v_analytics := public.get_student_academic_analytics(p_student_id, p_period_start, p_period_end, true);
  v_number := 'RPT-' || to_char(now() at time zone 'Africa/Johannesburg', 'YYYY')
    || '-' || lpad(nextval('private.student_progress_report_seq')::text, 4, '0');
  v_path := p_student_id::text || '/' || v_number || '.pdf';

  insert into public.student_progress_reports (
    organization_id,
    student_id,
    report_number,
    period_label,
    period_start,
    period_end,
    status,
    guardian_visible,
    summary_comment,
    recommended_actions,
    metrics_json,
    subjects_json,
    gaps_json,
    objectives_json,
    lessons_json,
    results_json,
    pdf_storage_path,
    created_by,
    published_at
  ) values (
    v_student.organization_id,
    p_student_id,
    v_number,
    btrim(p_period_label),
    p_period_start,
    p_period_end,
    'published',
    coalesce(p_guardian_visible, true),
    nullif(btrim(coalesce(p_summary_comment, '')), ''),
    nullif(btrim(coalesce(p_recommended_actions, '')), ''),
    coalesce(v_analytics -> 'summary', '{}'::jsonb),
    coalesce(v_analytics -> 'subjects', '[]'::jsonb),
    coalesce(v_analytics -> 'gaps', '[]'::jsonb),
    coalesce(v_analytics -> 'objectives', '[]'::jsonb),
    coalesce(v_analytics -> 'lessons', '[]'::jsonb),
    coalesce(v_analytics -> 'results', '[]'::jsonb),
    v_path,
    public.current_profile_id(),
    now()
  )
  returning * into v_report;

  perform public.log_audit_event(
    'progress_report.generated',
    'student_progress_report',
    v_report.id::text,
    jsonb_build_object(
      'student_id', p_student_id,
      'report_number', v_number,
      'period_label', v_report.period_label,
      'guardian_visible', v_report.guardian_visible
    )
  );

  return v_report;
end;
$$;

revoke all on function public.generate_student_progress_report(uuid, text, date, date, text, text, boolean) from public, anon;
grant execute on function public.generate_student_progress_report(uuid, text, date, date, text, text, boolean) to authenticated;

-- 8) Toggle guardian visibility on an existing progress report (admin-only)
create or replace function public.set_progress_report_visibility(
  p_report_id uuid,
  p_guardian_visible boolean
)
returns public.student_progress_reports
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.student_progress_reports%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  update public.student_progress_reports
  set guardian_visible = coalesce(p_guardian_visible, false),
      updated_at = now()
  where id = p_report_id
  returning * into v_report;

  if not found then
    raise exception 'progress_report_not_found' using errcode = 'P0002';
  end if;

  perform public.log_audit_event(
    'progress_report.visibility_updated',
    'student_progress_report',
    v_report.id::text,
    jsonb_build_object('student_id', v_report.student_id, 'guardian_visible', v_report.guardian_visible)
  );

  return v_report;
end;
$$;

revoke all on function public.set_progress_report_visibility(uuid, boolean) from public, anon;
grant execute on function public.set_progress_report_visibility(uuid, boolean) to authenticated;

-- 9) Branded PDF document envelope RPC (admin, student, authorised guardian, allocated tutor)
create or replace function public.get_student_progress_report_document(p_report_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_report public.student_progress_reports%rowtype;
  v_role text;
  v_student record;
  v_issuer jsonb;
  v_guardians jsonb;
begin
  if p_report_id is null then
    raise exception 'invalid_request' using errcode = '22023';
  end if;

  select * into v_report from public.student_progress_reports where id = p_report_id;
  if not found then
    raise exception 'progress_report_not_found' using errcode = 'P0002';
  end if;

  v_role := private.can_access_student_academics(v_report.student_id);
  if v_role is null then
    raise exception 'progress_report_forbidden' using errcode = '42501';
  end if;
  if v_role = 'parent' and (v_report.status <> 'published' or not v_report.guardian_visible) then
    raise exception 'progress_report_forbidden' using errcode = '42501';
  end if;
  if v_role = 'student' and v_report.status <> 'published' then
    raise exception 'progress_report_forbidden' using errcode = '42501';
  end if;

  select s.id, p.full_name, p.email, s.grade, s.school, s.subjects
  into v_student
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.id = v_report.student_id;

  select coalesce(
    (select details from public.invoice_issuer_settings where id = true),
    jsonb_build_object('company_name', 'Project Odysseus', 'email', 'admin@projectodysseus.co.za')
  ) into v_issuer;

  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'full_name', g.full_name,
        'relationship_type', sg.relationship_type
      ) order by sg.is_primary desc, g.full_name asc
    ),
    '[]'::jsonb
  )
  into v_guardians
  from public.student_guardians sg
  join public.guardians g on g.id = sg.guardian_id
  where sg.student_id = v_report.student_id
    and sg.status = 'active'::public.record_status
    and sg.can_receive_reports = true
    and g.status = 'active'::public.record_status
    and g.archived_at is null;

  return jsonb_build_object(
    'report_id', v_report.id,
    'report_number', v_report.report_number,
    'period_label', v_report.period_label,
    'period_start', v_report.period_start,
    'period_end', v_report.period_end,
    'published_at', coalesce(v_report.published_at, v_report.created_at),
    'path', coalesce(v_report.pdf_storage_path, v_report.student_id::text || '/' || v_report.report_number || '.pdf'),
    'filename', v_report.report_number || '-Progress-Report.pdf',
    'issuer', v_issuer,
    'student', jsonb_build_object(
      'full_name', v_student.full_name,
      'grade', v_student.grade,
      'school', v_student.school,
      'subjects', coalesce(v_student.subjects, '{}'::text[])
    ),
    'guardians', v_guardians,
    'summary_comment', v_report.summary_comment,
    'recommended_actions', v_report.recommended_actions,
    'metrics', v_report.metrics_json,
    'subjects', v_report.subjects_json,
    'gaps', v_report.gaps_json,
    'objectives', v_report.objectives_json,
    'lessons', v_report.lessons_json,
    'results', v_report.results_json
  );
end;
$$;

revoke all on function public.get_student_progress_report_document(uuid) from public, anon;
grant execute on function public.get_student_progress_report_document(uuid) to authenticated;

-- 10) Packet 03 delivery RPC: queues progress report via client communications (email with PDF attachment &/or WhatsApp)
create or replace function public.deliver_student_progress_report(
  p_request_id uuid,
  p_report_id uuid,
  p_channels text[] default array['email'],
  p_scheduled_at timestamptz default now()
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_report public.student_progress_reports%rowtype;
  v_student_name text;
  v_issuer_name text;
  v_channel text;
  v_template_key text;
  v_variables jsonb;
  v_message_id uuid;
  v_message_ids uuid[] := '{}'::uuid[];
  v_avg_label text;
  v_att_label text;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_request_id is null or p_report_id is null or coalesce(array_length(p_channels, 1), 0) = 0 then
    raise exception 'progress_report_invalid_request' using errcode = '22023';
  end if;

  select * into v_report from public.student_progress_reports where id = p_report_id;
  if not found then
    raise exception 'progress_report_not_found' using errcode = 'P0002';
  end if;
  if v_report.status <> 'published' or not v_report.guardian_visible then
    raise exception 'progress_report_not_guardian_visible' using errcode = '22023';
  end if;

  select p.full_name into v_student_name
  from public.students s
  join public.profiles p on p.id = s.profile_id
  where s.id = v_report.student_id;

  select coalesce(details ->> 'company_name', 'Project Odysseus') into v_issuer_name
  from public.invoice_issuer_settings
  where id = true;
  v_issuer_name := coalesce(v_issuer_name, 'Project Odysseus');

  v_avg_label := case
    when v_report.metrics_json ->> 'overall_average' is not null
      then (v_report.metrics_json ->> 'overall_average') || '%'
    else 'Pending marks'
  end;
  v_att_label := case
    when v_report.metrics_json ->> 'attendance_rate' is not null
      then (v_report.metrics_json ->> 'attendance_rate') || '%'
    else 'No sessions recorded'
  end;

  v_variables := jsonb_build_object(
    'student_name', coalesce(v_student_name, 'Learner'),
    'report_number', v_report.report_number,
    'period_label', v_report.period_label,
    'average_mark', v_avg_label,
    'attendance_rate', v_att_label,
    'summary_comment', coalesce(v_report.summary_comment, 'Please see the attached report for full subject progress and next steps.'),
    'issuer_name', v_issuer_name
  );

  foreach v_channel in array p_channels loop
    if v_channel not in ('email', 'whatsapp') then
      raise exception 'communication_invalid_channel' using errcode = '22023';
    end if;
    v_template_key := 'progress-report.' || v_channel;
    v_message_id := private.enqueue_communication_message(
      v_report.student_id,
      v_channel,
      v_template_key,
      v_variables,
      'student_progress_report',
      v_report.id,
      'progress-report:' || v_report.id::text || ':' || v_channel || ':' || p_request_id::text,
      coalesce(p_scheduled_at, now()),
      public.current_profile_id(),
      case when v_channel = 'email' then 'progress_report' else null end,
      case when v_channel = 'email' then v_report.id else null end
    );
    if v_message_id is not null then
      v_message_ids := array_append(v_message_ids, v_message_id);
    end if;
  end loop;

  if coalesce(array_length(v_message_ids, 1), 0) = 0 then
    raise exception 'communication_contact_unavailable' using errcode = '22023';
  end if;

  perform public.log_audit_event(
    'progress_report.delivery_queued',
    'student_progress_report',
    v_report.id::text,
    jsonb_build_object(
      'student_id', v_report.student_id,
      'report_number', v_report.report_number,
      'channels', to_jsonb(p_channels),
      'message_ids', to_jsonb(v_message_ids)
    )
  );

  return jsonb_build_object(
    'report_id', v_report.id,
    'report_number', v_report.report_number,
    'queued_count', coalesce(array_length(v_message_ids, 1), 0),
    'message_ids', to_jsonb(v_message_ids)
  );
end;
$$;

revoke all on function public.deliver_student_progress_report(uuid, uuid, text[], timestamptz) from public, anon;
grant execute on function public.deliver_student_progress_report(uuid, uuid, text[], timestamptz) to authenticated;

commit;
