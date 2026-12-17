begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- Isolated fixtures for Packet 07 (UUID namespace f7070000-...)
insert into auth.users (id, aud, role, email) values
  ('f7070000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'acad-admin@example.test'),
  ('f7070000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'acad-student@example.test'),
  ('f7070000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'acad-tutor@example.test'),
  ('f7070000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'acad-parent-ok@example.test'),
  ('f7070000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'acad-parent-no@example.test'),
  ('f7070000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'acad-other-student@example.test');

insert into public.profiles (id, auth_user_id, role, email, full_name, phone) values
  ('f7070000-0000-4000-8000-000000000011', 'f7070000-0000-4000-8000-000000000001', 'admin', 'acad-admin@example.test', 'Academic Admin', '0827000001'),
  ('f7070000-0000-4000-8000-000000000012', 'f7070000-0000-4000-8000-000000000002', 'student', 'acad-student@example.test', 'Amahle Khumalo', '0827000002'),
  ('f7070000-0000-4000-8000-000000000013', 'f7070000-0000-4000-8000-000000000003', 'tutor', 'acad-tutor@example.test', 'Dr. Sipho Ndlovu', '0827000003'),
  ('f7070000-0000-4000-8000-000000000014', 'f7070000-0000-4000-8000-000000000004', 'parent', 'acad-parent-ok@example.test', 'Zanele Khumalo', '0827000004'),
  ('f7070000-0000-4000-8000-000000000015', 'f7070000-0000-4000-8000-000000000005', 'parent', 'acad-parent-no@example.test', 'Blocked Guardian', '0827000005'),
  ('f7070000-0000-4000-8000-000000000016', 'f7070000-0000-4000-8000-000000000006', 'student', 'acad-other-student@example.test', 'Unrelated Student', '0827000006');

insert into public.students (id, profile_id, grade, school, subjects, status) values
  ('f7070000-0000-4000-8000-000000000022', 'f7070000-0000-4000-8000-000000000012', 'Grade 11', 'St Johns Prep', array['Mathematics', 'Physical Sciences'], 'active'),
  ('f7070000-0000-4000-8000-000000000026', 'f7070000-0000-4000-8000-000000000016', 'Grade 11', 'Other School', array['Mathematics'], 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate, subjects, grades) values
  ('f7070000-0000-4000-8000-000000000023', 'f7070000-0000-4000-8000-000000000013', 'active', 'approved', 350.00, array['Mathematics', 'Physical Sciences'], array['Grade 11']);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference) values
  ('f7070000-0000-4000-8000-000000000023', 'approved', now() - interval '1 day', now() + interval '1 year', 'acad-vet');

insert into public.subjects (id, name, grade, curriculum) values
  ('f7070000-0000-4000-8000-000000000025', 'Acad Maths', 'Grade 11', 'CAPS'),
  ('f7070000-0000-4000-8000-000000000027', 'Acad Physics', 'Grade 11', 'CAPS');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, status) values
  ('f7070000-0000-4000-8000-000000000031', 'f7070000-0000-4000-8000-000000000023', 'f7070000-0000-4000-8000-000000000022', 'f7070000-0000-4000-8000-000000000025', 'active');

-- Authorised guardian (can_receive_reports = true) and unauthorised guardian (can_receive_reports = false)
insert into public.guardians (id, profile_id, full_name, email, phone, communication_preference, status) values
  ('f7070000-0000-4000-8000-000000000032', 'f7070000-0000-4000-8000-000000000014', 'Zanele Khumalo', 'zanele.khumalo@example.test', '+27827000004', 'both', 'active'),
  ('f7070000-0000-4000-8000-000000000033', 'f7070000-0000-4000-8000-000000000015', 'Blocked Guardian', 'blocked.guardian@example.test', '+27827000005', 'email', 'active');

insert into public.student_guardians (student_id, guardian_id, relationship_type, is_primary, can_receive_reports, status) values
  ('f7070000-0000-4000-8000-000000000022', 'f7070000-0000-4000-8000-000000000032', 'mother', true, true, 'active'),
  ('f7070000-0000-4000-8000-000000000022', 'f7070000-0000-4000-8000-000000000033', 'relative', false, false, 'active');

-- Assignments: homework + assessment + unreleased draft mark
insert into public.assignments (id, title, subject_id, grade, work_type, created_by, status, due_date) values
  ('f7070000-0000-4000-8000-000000000041', 'Quadratics Homework 1', 'f7070000-0000-4000-8000-000000000025', 'Grade 11', 'homework', 'f7070000-0000-4000-8000-000000000013', 'published', current_date - 20),
  ('f7070000-0000-4000-8000-000000000042', 'Quadratics Term Test', 'f7070000-0000-4000-8000-000000000025', 'Grade 11', 'assessment', 'f7070000-0000-4000-8000-000000000013', 'published', current_date - 5),
  ('f7070000-0000-4000-8000-000000000043', 'Kinematics Unreleased Draft', 'f7070000-0000-4000-8000-000000000027', 'Grade 11', 'assignment', 'f7070000-0000-4000-8000-000000000013', 'published', current_date - 2);

-- Maths improves from 54% -> 82% (+28% improving); Physics has unreleased 40%
insert into public.assignment_submissions (id, assignment_id, student_id, status, marks_awarded, feedback, marks_released, feedback_released, submitted_at, released_at, is_latest) values
  ('f7070000-0000-4000-8000-000000000051', 'f7070000-0000-4000-8000-000000000041', 'f7070000-0000-4000-8000-000000000022', 'marked', 54, 'Review factoring signs.', true, true, now() - interval '19 days', now() - interval '18 days', true),
  ('f7070000-0000-4000-8000-000000000052', 'f7070000-0000-4000-8000-000000000042', 'f7070000-0000-4000-8000-000000000022', 'marked', 82, 'Strong improvement on completing the square.', true, true, now() - interval '4 days', now() - interval '3 days', true),
  ('f7070000-0000-4000-8000-000000000053', 'f7070000-0000-4000-8000-000000000043', 'f7070000-0000-4000-8000-000000000022', 'marked', 40, 'Draft internal note.', false, false, now() - interval '2 days', null, true);

-- Topic progress with a high-priority gap (< 50%) in Trigonometry
insert into public.student_progress (id, student_id, subject_id, topic, score, recorded_at) values
  ('f7070000-0000-4000-8000-000000000055', 'f7070000-0000-4000-8000-000000000022', 'f7070000-0000-4000-8000-000000000025', 'Trigonometry identities', 44, now() - interval '6 days');

-- Approved lesson with tutor feedback, homework, learner struggles, AND private notes (which must never leak)
insert into public.sessions (
  id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time, duration_minutes,
  mode, status, attendance_status, topics_covered, learner_struggles, homework_assigned, tutor_private_notes, student_summary
) values (
  'f7070000-0000-4000-8000-000000000061', 'f7070000-0000-4000-8000-000000000023', 'f7070000-0000-4000-8000-000000000022', 'f7070000-0000-4000-8000-000000000031',
  current_date - 3, '15:00', '16:30', 90,
  'online', 'approved', 'present',
  'Quadratic inequalities & trig ratios',
  'Needs more practice on sign tables',
  'Complete worksheet Q1-Q8 before Friday',
  'STRICTLY PRIVATE TUTOR NOTE DO NOT LEAK',
  'Great progress on quadratics; keep practising sign tables.'
);

-- Anon privilege checks
select ok(not has_function_privilege('anon', 'public.get_student_academic_analytics(uuid,date,date,boolean)', 'execute'), 'anon cannot read academic analytics');
select ok(not has_function_privilege('anon', 'public.generate_student_progress_report(uuid,text,date,date,text,text,boolean)', 'execute'), 'anon cannot generate progress reports');
select ok(not has_function_privilege('anon', 'public.deliver_student_progress_report(uuid,uuid,text[],timestamptz)', 'execute'), 'anon cannot deliver progress reports');

-- Act as admin
select set_config('request.jwt.claim.sub', 'f7070000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- 1) Individual learning objectives & baseline assessments via existing RPCs
select lives_ok(
  $$select public.create_learning_goal('f7070000-0000-4000-8000-000000000022', 'Master Trigonometry Identities', 'Reach 75% on trig check', 'academic', 'Acad Maths', 75, 44, current_date + 30, 'active', true, true)$$,
  'admin creates active learning objective'
);
select lives_ok(
  $$select public.create_learning_goal('f7070000-0000-4000-8000-000000000022', 'Complete Quadratics Unit', 'Finish unit', 'academic', 'Acad Maths', 80, 82, current_date - 1, 'completed', true, true)$$,
  'admin creates completed learning objective'
);
select lives_ok(
  $$select public.record_baseline_assessment('f7070000-0000-4000-8000-000000000022', 'Acad Physics', 31, 50, 'Grade 11', 'Term 1 Baseline')$$,
  'admin records baseline assessment (62%)'
);

-- 2) Academic analytics calculations (subject rollup, trends, gaps, lesson history, objectives)
select is(
  (public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, true) -> 'summary' ->> 'attendance_rate')::numeric,
  100.0::numeric,
  'academic analytics computes 100% attendance rate for approved present lesson'
);
select is(
  (public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, true) -> 'summary' ->> 'active_goals')::integer,
  1,
  'academic analytics counts active objectives'
);
select is(
  (public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, true) -> 'summary' ->> 'achieved_goals')::integer,
  1,
  'academic analytics counts completed objectives'
);
select is(
  (
    select elem ->> 'trend_direction'
    from jsonb_array_elements(public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, true) -> 'subjects') elem
    where elem ->> 'subject_name' = 'Acad Maths'
  ),
  'improving',
  'Acad Maths subject trend is improving (54% -> 82%)'
);
select ok(
  exists (
    select 1
    from jsonb_array_elements(public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, true) -> 'gaps') g
    where g ->> 'area' = 'Trigonometry identities' and g ->> 'severity' = 'high'
  ),
  'high-priority learning gap flagged for Trigonometry identities (44%)'
);
select ok(
  position('STRICTLY PRIVATE TUTOR NOTE' in public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, false)::text) = 0,
  'tutor_private_notes never appear in academic analytics'
);

-- 3) Generate immutable guardian-safe progress report snapshot
select ok(
  (public.generate_student_progress_report(
    'f7070000-0000-4000-8000-000000000022',
    'Term 2 Progress Report',
    current_date - 30,
    current_date,
    'Amahle made strong progress in quadratic equations this month.',
    'Focus 20 minutes daily on trigonometry identities.',
    true
  )).report_number ~ '^RPT-\d{4}-\d{4}$',
  'generate_student_progress_report assigns unique RPT-YYYY-NNNN number'
);

-- Verify unreleased Physics 40% draft mark is excluded from published report results_json
select ok(
  not exists (
    select 1
    from public.student_progress_reports r,
         jsonb_array_elements(r.results_json) res
    where r.student_id = 'f7070000-0000-4000-8000-000000000022'
      and res ->> 'assignment_title' = 'Kinematics Unreleased Draft'
  ),
  'unreleased draft marks are never leaked into published progress reports'
);
select ok(
  position('Needs more practice on sign tables' in (
    select lessons_json::text from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022' limit 1
  )) = 0,
  'internal learner_struggles are excluded from guardian-facing report snapshots'
);
select is(
  (select count(*) from public.audit_log where action = 'progress_report.generated' and entity_type = 'student_progress_report'),
  1::bigint,
  'progress report generation is audited'
);

-- 4) Packet 03 delivery integration (Email with PDF attachment + WhatsApp, idempotent)
select is(
  (
    public.deliver_student_progress_report(
      'f7070000-0000-4000-8000-000000000091',
      (select id from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022' limit 1),
      array['email', 'whatsapp']
    ) ->> 'queued_count'
  )::integer,
  2,
  'deliver_student_progress_report queues both email and whatsapp via Packet 03'
);
select is(
  (
    select document_kind
    from public.communication_messages
    where student_id = 'f7070000-0000-4000-8000-000000000022'
      and related_type = 'student_progress_report'
      and channel = 'email'
    limit 1
  ),
  'progress_report',
  'Packet 03 email message attaches progress_report PDF document'
);
-- Idempotent replay with same request_id creates zero duplicate communication_messages
select lives_ok(
  $$select public.deliver_student_progress_report(
    'f7070000-0000-4000-8000-000000000091',
    (select id from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022' limit 1),
    array['email', 'whatsapp']
  )$$,
  'idempotent replay of progress report delivery succeeds without duplicate messages'
);
select is(
  (select count(*) from public.communication_messages where student_id = 'f7070000-0000-4000-8000-000000000022' and related_type = 'student_progress_report'),
  2::bigint,
  'exactly 2 Packet 03 messages exist after idempotent replay'
);

-- 5) Authorised guardian access vs unauthorised guardian & unrelated student isolation
-- Authorised guardian (can_receive_reports = true)
select set_config('request.jwt.claim.sub', 'f7070000-0000-4000-8000-000000000004', true);
select is(
  (select count(*) from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022'),
  1::bigint,
  'authorised guardian can view published guardian-visible report'
);
select ok(
  (public.get_student_progress_report_document(
    (select id from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022' limit 1)
  ) ->> 'filename') like 'RPT-%-Progress-Report.pdf',
  'authorised guardian can fetch PDF report document envelope'
);
select ok(
  not exists (
    select 1
    from jsonb_array_elements(public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022', current_date - 30, current_date, false) -> 'results') r
    where r ->> 'assignment_title' = 'Kinematics Unreleased Draft'
  ),
  'authorised guardian never sees unreleased marks even when calling analytics directly'
);

-- Unauthorised guardian (can_receive_reports = false)
select set_config('request.jwt.claim.sub', 'f7070000-0000-4000-8000-000000000005', true);
select is(
  (select count(*) from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022'),
  0::bigint,
  'unauthorised guardian (can_receive_reports = false) sees 0 reports'
);
select throws_ok(
  $$select public.get_student_academic_analytics('f7070000-0000-4000-8000-000000000022')$$,
  '42501', 'academic_forbidden', 'unauthorised guardian cannot call analytics RPC'
);

-- Unrelated student cannot read report or analytics
select set_config('request.jwt.claim.sub', 'f7070000-0000-4000-8000-000000000006', true);
select is(
  (select count(*) from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022'),
  0::bigint,
  'unrelated student sees 0 reports for another learner'
);
select throws_ok(
  $$select public.generate_student_progress_report('f7070000-0000-4000-8000-000000000022', 'Hack', current_date - 7, current_date)$$,
  '42501', 'admin_required', 'students cannot generate progress reports'
);

-- Admin hides report from guardians -> authorised guardian immediately loses access and delivery is blocked
select set_config('request.jwt.claim.sub', 'f7070000-0000-4000-8000-000000000001', true);
select is(
  (public.set_progress_report_visibility(
    (select id from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022' limit 1),
    false
  )).guardian_visible,
  false,
  'admin can hide report from guardians'
);
select throws_ok(
  $$select public.deliver_student_progress_report(
    'f7070000-0000-4000-8000-000000000092',
    (select id from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022' limit 1),
    array['email']
  )$$,
  '22023', 'progress_report_not_guardian_visible', 'hidden progress report cannot be delivered to guardians'
);

select set_config('request.jwt.claim.sub', 'f7070000-0000-4000-8000-000000000004', true);
select is(
  (select count(*) from public.student_progress_reports where student_id = 'f7070000-0000-4000-8000-000000000022'),
  0::bigint,
  'authorised guardian immediately loses access when report is hidden'
);

select * from finish();
rollback;
