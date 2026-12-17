begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- Seed isolated fixtures for Packet 05 (UUID namespace f5050000-...)
insert into auth.users (id, aud, role, email) values
  ('f5050000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'sg-admin@example.test'),
  ('f5050000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'sg-student-1@example.test'),
  ('f5050000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'sg-student-2@example.test'),
  ('f5050000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'sg-tutor@example.test'),
  ('f5050000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'sg-parent@example.test');

insert into public.profiles (id, auth_user_id, role, email, full_name, phone) values
  ('f5050000-0000-4000-8000-000000000011', 'f5050000-0000-4000-8000-000000000001', 'admin', 'sg-admin@example.test', 'SG Admin', '0820000001'),
  ('f5050000-0000-4000-8000-000000000012', 'f5050000-0000-4000-8000-000000000002', 'student', 'sg-student-1@example.test', 'Lerato Mokoena', '0820000002'),
  ('f5050000-0000-4000-8000-000000000013', 'f5050000-0000-4000-8000-000000000003', 'student', 'sg-student-2@example.test', 'Sipho Mokoena', '0820000003'),
  ('f5050000-0000-4000-8000-000000000014', 'f5050000-0000-4000-8000-000000000004', 'tutor', 'sg-tutor@example.test', 'SG Tutor', '0820000004'),
  ('f5050000-0000-4000-8000-000000000015', 'f5050000-0000-4000-8000-000000000005', 'parent', 'sg-parent@example.test', 'Nomsa Mokoena', '0820000005');

insert into public.students (id, profile_id, grade, school, subjects, default_hourly_rate, payment_arrangement, payment_arrangement_notes, enrolment_notes, status) values
  ('f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000012', 'Grade 10', 'Parktown High', array['Mathematics', 'Physical Sciences'], 425.00, 'monthly', 'EFT on 1st', 'Focus on algebra', 'active'),
  ('f5050000-0000-4000-8000-000000000023', 'f5050000-0000-4000-8000-000000000013', 'Grade 8', 'Parktown High', array['Mathematics'], 380.00, 'termly', 'Termly invoice', 'Strong geometry', 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate, subjects, grades) values
  ('f5050000-0000-4000-8000-000000000024', 'f5050000-0000-4000-8000-000000000014', 'active', 'approved', 300.00, array['Mathematics'], array['Grade 8', 'Grade 10']);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference) values
  ('f5050000-0000-4000-8000-000000000024', 'approved', now() - interval '1 day', now() + interval '1 year', 'sg-vet');

insert into public.subjects (id, name, grade, curriculum) values
  ('f5050000-0000-4000-8000-000000000025', 'SG Test Maths', 'Grade 10', 'CAPS');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, status) values
  ('f5050000-0000-4000-8000-000000000031', 'f5050000-0000-4000-8000-000000000024', 'f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000025', 'active');

-- Sessions for Lerato: 2 present (90m + 60m = 2.5h), 1 absent (60m) -> 2/3 = 66.7% attendance
insert into public.sessions (id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time, duration_minutes, mode, status, attendance_status) values
  ('f5050000-0000-4000-8000-000000000041', 'f5050000-0000-4000-8000-000000000024', 'f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000031', '2003-04-07', '14:00', '15:30', 90, 'online', 'approved', 'present'),
  ('f5050000-0000-4000-8000-000000000042', 'f5050000-0000-4000-8000-000000000024', 'f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000031', '2003-04-08', '14:00', '15:00', 60, 'online', 'approved', 'late'),
  ('f5050000-0000-4000-8000-000000000043', 'f5050000-0000-4000-8000-000000000024', 'f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000031', '2003-04-09', '14:00', '15:00', 60, 'online', 'approved', 'absent');

-- Academic submission for Lerato
insert into public.assignments (id, title, subject_id, grade, created_by, status) values
  ('f5050000-0000-4000-8000-000000000051', 'SG Algebra Check', 'f5050000-0000-4000-8000-000000000025', 'Grade 10', 'f5050000-0000-4000-8000-000000000014', 'published');

insert into public.assignment_submissions (id, assignment_id, student_id, status, marks_awarded, is_latest) values
  ('f5050000-0000-4000-8000-000000000052', 'f5050000-0000-4000-8000-000000000051', 'f5050000-0000-4000-8000-000000000022', 'marked', 84, true);

-- Financial charge + partial receipt for Lerato (R1000 billed, R400 received -> R600 outstanding)
insert into public.payments (id, student_id, amount, payment_type, status, billed_on, due_date) values
  ('f5050000-0000-4000-8000-000000000061', 'f5050000-0000-4000-8000-000000000022', 1000.00, 'Monthly tuition', 'pending', '2003-04-01', current_date + 10);

insert into public.payment_receipts (id, payment_id, amount, received_on) values
  ('f5050000-0000-4000-8000-000000000062', 'f5050000-0000-4000-8000-000000000061', 400.00, '2003-04-05');

-- Privilege boundaries for anon
select ok(not has_function_privilege('anon', 'public.archive_student_profile(uuid,boolean,text)', 'execute'), 'anon cannot archive students');
select ok(not has_function_privilege('anon', 'public.archive_guardian_record(uuid,boolean,text)', 'execute'), 'anon cannot archive guardians');
select ok(not has_table_privilege('anon', 'public.student_directory_summary', 'select'), 'anon cannot query student_directory_summary');

-- Validation constraints on students
select throws_ok(
  $$update public.students set default_hourly_rate = -10 where id = 'f5050000-0000-4000-8000-000000000022'$$,
  '23514', null, 'negative default_hourly_rate is rejected'
);
select throws_ok(
  $$update public.students set payment_arrangement = 'crypto' where id = 'f5050000-0000-4000-8000-000000000022'$$,
  '23514', null, 'invalid payment_arrangement is rejected'
);

-- Duplicate case-insensitive profile email is rejected at DB level
select throws_ok(
  $$insert into auth.users (id, aud, role, email) values ('f5050000-0000-4000-8000-000000000099', 'authenticated', 'authenticated', 'SG-STUDENT-1@example.test');
    insert into public.profiles (auth_user_id, role, email, full_name) values ('f5050000-0000-4000-8000-000000000099', 'student', 'SG-STUDENT-1@example.test', 'Dup Learner');$$,
  '23505', null, 'case-insensitive duplicate profile email is rejected'
);

-- Act as admin
select set_config('request.jwt.claim.sub', 'f5050000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- 1) Guardian creation, contact normalization, household grouping, and case-insensitive duplicate prevention
insert into public.guardians (id, profile_id, full_name, household_name, email, phone, billing_address, communication_preference, status) values
  ('f5050000-0000-4000-8000-000000000071', 'f5050000-0000-4000-8000-000000000015', '  Nomsa Mokoena  ', '  Mokoena Household ', '  NOMSA.MOKOENA@Example.Test ', ' 082 555 1234 ', ' 12 Oak Ave, Rosebank ', 'email', 'active'),
  ('f5050000-0000-4000-8000-000000000072', null, 'Thabo Mokoena', 'Mokoena Household', 'thabo.mokoena@example.test', '082 555 5678', '12 Oak Ave, Rosebank', 'whatsapp', 'active');

select is(
  (select email from public.guardians where id = 'f5050000-0000-4000-8000-000000000071'),
  'nomsa.mokoena@example.test',
  'guardian email is trimmed and lowercased on insert'
);
select is(
  (select household_name from public.guardians where id = 'f5050000-0000-4000-8000-000000000071'),
  'Mokoena Household',
  'guardian household_name is trimmed on insert'
);

-- Duplicate active guardian email rejected regardless of case/whitespace
select throws_ok(
  $$insert into public.guardians (full_name, email) values ('Duplicate Nomsa', '  nomsa.mokoena@EXAMPLE.test  ')$$,
  '23505', null, 'duplicate active guardian email is rejected case-insensitively'
);

-- 2) Multi-learner household linking & single active billing recipient trigger
insert into public.student_guardians (id, student_id, guardian_id, relationship_type, is_primary, is_billing_recipient, can_receive_reports, status) values
  ('f5050000-0000-4000-8000-000000000081', 'f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000071', 'mother', true, true, true, 'active'),
  ('f5050000-0000-4000-8000-000000000082', 'f5050000-0000-4000-8000-000000000023', 'f5050000-0000-4000-8000-000000000071', 'mother', true, true, true, 'active');

select is(
  (select count(*) from public.student_guardians where guardian_id = 'f5050000-0000-4000-8000-000000000071' and status = 'active'),
  2::bigint,
  'single guardian links to multiple learners in the household'
);

-- Adding second guardian as billing recipient for Lerato atomically clears previous billing recipient
insert into public.student_guardians (id, student_id, guardian_id, relationship_type, is_primary, is_billing_recipient, can_receive_reports, status) values
  ('f5050000-0000-4000-8000-000000000083', 'f5050000-0000-4000-8000-000000000022', 'f5050000-0000-4000-8000-000000000072', 'father', false, true, true, 'active');

select is(
  (select is_billing_recipient from public.student_guardians where id = 'f5050000-0000-4000-8000-000000000081'),
  false,
  'previous billing recipient is cleared automatically when another guardian becomes billing recipient'
);
select is(
  (select count(*) from public.student_guardians where student_id = 'f5050000-0000-4000-8000-000000000022' and status = 'active' and is_billing_recipient = true),
  1::bigint,
  'at most one active billing recipient exists per student'
);

-- 3) student_directory_summary aggregates finance, attendance, academics, guardians, and tutors accurately
select is(
  (select billing_guardian_name from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  'Thabo Mokoena',
  'student_directory_summary surfaces designated billing recipient'
);
select is(
  (select active_guardians_count from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  2,
  'student_directory_summary counts active guardians'
);
select is(
  (select active_tutors_count from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  1,
  'student_directory_summary counts active tutors'
);
select is(
  (select attendance_rate from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  66.7::numeric(5,1),
  'student_directory_summary calculates attendance rate (2/3 = 66.7%)'
);
select is(
  (select approved_hours from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  2.50::numeric(10,2),
  'student_directory_summary calculates approved attended hours (150 min = 2.50h)'
);
select is(
  (select total_billed from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  1000.00::numeric(12,2),
  'student_directory_summary aggregates total billed from finance_charges'
);
select is(
  (select outstanding_balance from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  600.00::numeric(12,2),
  'student_directory_summary aggregates outstanding balance (1000 - 400 = 600)'
);
select is(
  (select average_mark from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  84.0::numeric(5,1),
  'student_directory_summary aggregates academic average mark'
);
select is(
  (select default_hourly_rate from public.student_directory_summary where student_id = 'f5050000-0000-4000-8000-000000000022'),
  425.00::numeric(12,2),
  'student_directory_summary exposes individual student hourly rate'
);

-- 4) Archiving and restoring student profiles + audit log + allocation deactivation
select is(
  (public.archive_student_profile('f5050000-0000-4000-8000-000000000022', true, 'Graduated') ->> 'deactivated_allocations')::integer,
  1,
  'archive_student_profile deactivates active tutor allocations'
);
select is(
  (select status::text from public.students where id = 'f5050000-0000-4000-8000-000000000022'),
  'inactive',
  'archived student status becomes inactive'
);
select ok(
  (select archived_at is not null from public.students where id = 'f5050000-0000-4000-8000-000000000022'),
  'archived student gets archived_at timestamp'
);
select is(
  (select count(*) from public.audit_log where action = 'student.archived' and entity_id = 'f5050000-0000-4000-8000-000000000022'),
  1::bigint,
  'student archival is logged in audit_log'
);

select is(
  (public.archive_student_profile('f5050000-0000-4000-8000-000000000022', false, 'Re-enrolled') ->> 'status'),
  'active',
  'archive_student_profile restores student to active'
);
select ok(
  (select archived_at is null from public.students where id = 'f5050000-0000-4000-8000-000000000022'),
  'restored student clears archived_at'
);

-- 5) Archiving guardian allows email reuse, and prevents restoring if email is reclaimed
select is(
  (public.archive_guardian_record('f5050000-0000-4000-8000-000000000072', true, 'Moved') ->> 'status'),
  'inactive',
  'archive_guardian_record archives guardian'
);
select lives_ok(
  $$insert into public.guardians (id, full_name, email) values ('f5050000-0000-4000-8000-000000000073', 'New Thabo', 'thabo.mokoena@example.test')$$,
  'archived guardian email can be reused by a new active guardian'
);
select throws_ok(
  $$select public.archive_guardian_record('f5050000-0000-4000-8000-000000000072', false, 'Restore conflict')$$,
  '23505', null, 'restoring archived guardian fails cleanly if email is already active on another guardian'
);
select is(
  (select count(*) from public.audit_log where action = 'guardian.archived' and entity_id = 'f5050000-0000-4000-8000-000000000072'),
  1::bigint,
  'guardian archival is logged in audit_log'
);

-- 6) RLS & POPIA isolation checks
-- Tutor cannot read guardians or student_directory_summary or invoke archive RPCs
select set_config('request.jwt.claim.sub', 'f5050000-0000-4000-8000-000000000004', true);
select is((select count(*) from public.guardians), 0::bigint, 'POPIA: tutors cannot read guardians table');
select is((select count(*) from public.student_directory_summary), 0::bigint, 'tutors cannot read student_directory_summary');
select throws_ok(
  $$select public.archive_student_profile('f5050000-0000-4000-8000-000000000022', true)$$,
  '42501', 'admin_required', 'tutors cannot archive student profiles'
);
select throws_ok(
  $$select public.archive_guardian_record('f5050000-0000-4000-8000-000000000071', true)$$,
  '42501', 'admin_required', 'tutors cannot archive guardian records'
);

-- Student cannot read student_directory_summary or guardians
select set_config('request.jwt.claim.sub', 'f5050000-0000-4000-8000-000000000002', true);
select is((select count(*) from public.student_directory_summary), 0::bigint, 'students cannot read student_directory_summary');
select is((select count(*) from public.guardians), 0::bigint, 'students cannot read guardians table');

-- Parent sees only own guardian record and own student_guardians links, not student_directory_summary
select set_config('request.jwt.claim.sub', 'f5050000-0000-4000-8000-000000000005', true);
select is((select count(*) from public.guardians), 1::bigint, 'parent sees only their own guardian record');
select is((select count(*) from public.student_guardians), 2::bigint, 'parent sees links for both household children');
select is((select count(*) from public.student_directory_summary), 0::bigint, 'parent cannot read admin student_directory_summary');

select * from finish();
rollback;
