begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('f4040000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'pay-admin@example.test'),
  ('f4040000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'pay-student@example.test'),
  ('f4040000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'pay-tutor-a@example.test'),
  ('f4040000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'pay-tutor-b@example.test');

insert into public.profiles (id, auth_user_id, role, email, full_name) values
  ('f4040000-0000-4000-8000-000000000011', 'f4040000-0000-4000-8000-000000000001', 'admin', 'pay-admin@example.test', 'Payroll Admin'),
  ('f4040000-0000-4000-8000-000000000012', 'f4040000-0000-4000-8000-000000000002', 'student', 'pay-student@example.test', 'Payroll Student'),
  ('f4040000-0000-4000-8000-000000000013', 'f4040000-0000-4000-8000-000000000003', 'tutor', 'pay-tutor-a@example.test', 'Payroll Tutor A'),
  ('f4040000-0000-4000-8000-000000000014', 'f4040000-0000-4000-8000-000000000004', 'tutor', 'pay-tutor-b@example.test', 'Payroll Tutor B');

insert into public.students (id, profile_id, grade, status)
values ('f4040000-0000-4000-8000-000000000022', 'f4040000-0000-4000-8000-000000000012', 'Grade 10', 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate, qualification_band, subjects, grades) values
  ('f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000013', 'active', 'approved', 300.00, 'QUALIFIED_TEACHER', array['Mathematics'], array['Grade 10']),
  ('f4040000-0000-4000-8000-000000000024', 'f4040000-0000-4000-8000-000000000014', 'active', 'approved', 250.00, 'BOTH', array['Physical Sciences'], array['Grade 10']);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference) values
  ('f4040000-0000-4000-8000-000000000023', 'approved', now() - interval '1 day', now() + interval '1 year', 'pay-vet-a'),
  ('f4040000-0000-4000-8000-000000000024', 'approved', now() - interval '1 day', now() + interval '1 year', 'pay-vet-b');

insert into public.subjects (id, name, grade, curriculum)
values ('f4040000-0000-4000-8000-000000000025', 'Payroll Test Maths', 'Grade 10', 'CAPS');

-- Allocation 1: default tutor rate (null override -> R300/h)
-- Allocation 2 (second student): custom hourly rate override (R360/h)
insert into auth.users (id, aud, role, email)
values ('f4040000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'pay-student-2@example.test');
insert into public.profiles (id, auth_user_id, role, email, full_name)
values ('f4040000-0000-4000-8000-000000000015', 'f4040000-0000-4000-8000-000000000005', 'student', 'pay-student-2@example.test', 'Payroll Student 2');
insert into public.students (id, profile_id, grade, status)
values ('f4040000-0000-4000-8000-000000000026', 'f4040000-0000-4000-8000-000000000015', 'Grade 11', 'active');
insert into auth.users (id, aud, role, email)
values ('f4040000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'pay-student-3@example.test');
insert into public.profiles (id, auth_user_id, role, email, full_name)
values ('f4040000-0000-4000-8000-000000000016', 'f4040000-0000-4000-8000-000000000006', 'student', 'pay-student-3@example.test', 'Payroll Student 3');
insert into public.students (id, profile_id, grade, status)
values ('f4040000-0000-4000-8000-000000000027', 'f4040000-0000-4000-8000-000000000016', 'Grade 12', 'active');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, rate_override, status) values
  ('f4040000-0000-4000-8000-000000000031', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000022', 'f4040000-0000-4000-8000-000000000025', null, 'active'),
  ('f4040000-0000-4000-8000-000000000032', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000026', 'f4040000-0000-4000-8000-000000000025', 360.00, 'active'),
  ('f4040000-0000-4000-8000-000000000033', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000027', 'f4040000-0000-4000-8000-000000000025', 275.50, 'active');

-- Use historical Monday 2002-05-06 (2002-05-06 .. 2002-05-12) so Packet 01 monthly report checks are completely isolated.
-- Session 1: 90m @ R300.00 = R450.00
-- Session 2: 40m @ R360.00 = R240.00 (exact fractional hour)
-- Session 3: 45m @ R275.50 = R206.63 (rounded to nearest cent)
-- Session 4: submitted (blocks lock until approved/rejected)
insert into public.sessions (id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time, duration_minutes, mode, status, attendance_status) values
  ('f4040000-0000-4000-8000-000000000041', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000022', 'f4040000-0000-4000-8000-000000000031', '2002-05-06', '14:00', '15:30', 90, 'online', 'approved', 'present'),
  ('f4040000-0000-4000-8000-000000000042', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000026', 'f4040000-0000-4000-8000-000000000032', '2002-05-07', '14:00', '14:40', 40, 'online', 'approved', 'present'),
  ('f4040000-0000-4000-8000-000000000043', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000027', 'f4040000-0000-4000-8000-000000000033', '2002-05-08', '14:00', '14:45', 45, 'online', 'approved', 'late'),
  ('f4040000-0000-4000-8000-000000000044', 'f4040000-0000-4000-8000-000000000023', 'f4040000-0000-4000-8000-000000000022', 'f4040000-0000-4000-8000-000000000031', '2002-05-09', '14:00', '15:00', 60, 'online', 'submitted', 'present');

-- Privilege boundaries for anon
select ok(not has_function_privilege('anon', 'public.admin_replace_tutor_availability(uuid,jsonb)', 'execute'), 'anon cannot modify tutor availability');
select ok(not has_function_privilege('anon', 'public.get_tutor_payslip_document(uuid)', 'execute'), 'anon cannot fetch payslip documents');

-- Act as admin
select set_config('request.jwt.claim.sub', 'f4040000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- Admin availability management
select throws_ok(
  $$select * from public.admin_replace_tutor_availability('f4040000-0000-4000-8000-000000000023', '[{"dayOfWeek":1,"startTime":"17:00","endTime":"15:00","mode":"online"}]'::jsonb)$$,
  '23514', 'invalid_request', 'availability rejects end time <= start time'
);
select is(
  (select count(*) from public.admin_replace_tutor_availability('f4040000-0000-4000-8000-000000000023',
    '[{"dayOfWeek":1,"startTime":"15:00","endTime":"17:00","mode":"online","notes":"After school"},{"dayOfWeek":3,"startTime":"14:00","endTime":"16:00","mode":"in_person"}]'::jsonb)),
  2::bigint,
  'admin replaces tutor availability slots'
);
select is(
  (select count(*) from public.audit_log where action = 'tutor.availability.updated' and entity_id = 'f4040000-0000-4000-8000-000000000023'),
  1::bigint,
  'availability update is recorded in audit log'
);

-- Work summary calculates approved sessions, minutes, allocations, availability and exact earnings (450 + 240 + 206.63 = 896.63)
select is((select active_allocations_count from public.tutor_work_summary where tutor_id = 'f4040000-0000-4000-8000-000000000023'), 3, 'work summary counts active allocations');
select is((select availability_slots_count from public.tutor_work_summary where tutor_id = 'f4040000-0000-4000-8000-000000000023'), 2, 'work summary counts availability slots');
select is((select completed_sessions_count from public.tutor_work_summary where tutor_id = 'f4040000-0000-4000-8000-000000000023'), 3, 'work summary counts approved sessions only');
select is((select approved_minutes from public.tutor_work_summary where tutor_id = 'f4040000-0000-4000-8000-000000000023'), 175, 'work summary sums approved minutes');
select is((select approved_earnings from public.tutor_work_summary where tutor_id = 'f4040000-0000-4000-8000-000000000023'), 896.63::numeric, 'work summary computes cent-exact earnings with custom overrides');

-- Create bonus (+150), deduction (-75.50), correction (+25), and a bonus (+999) to void
select lives_ok($$select public.create_adjustment('f4040000-0000-4000-8000-000000000023', 'bonus', 150.00, 'Exam prep bonus', 'f4040000-0000-4000-8000-000000000041', '2002-05-06')$$, 'create bonus adjustment');
select lives_ok($$select public.create_adjustment('f4040000-0000-4000-8000-000000000023', 'penalty', 75.50, 'Late cancellation deduction', null, '2002-05-08')$$, 'create deduction adjustment on mid-week date (normalized to Monday)');
select lives_ok($$select public.create_adjustment('f4040000-0000-4000-8000-000000000023', 'correction', 25.00, 'Prior week rounding fix', null, '2002-05-06')$$, 'create correction adjustment');

-- Create and immediately void an adjustment
select lives_ok(
  $$select public.void_adjustment((select id from public.create_adjustment('f4040000-0000-4000-8000-000000000023', 'bonus', 999.00, 'Accidental entry', null, '2002-05-06')), 'Entered in error')$$,
  'void an accidental adjustment before period lock'
);
select is(
  (select count(*) from public.audit_log where action = 'finance.payroll.adjustment_created'
    and actor_user_id = 'f4040000-0000-4000-8000-000000000001'),
  4::bigint,
  'all adjustment creations logged to financial audit log'
);
select is(
  (select count(*) from public.audit_log where action = 'finance.payroll.adjustment_voided'
    and actor_user_id = 'f4040000-0000-4000-8000-000000000001'),
  1::bigint,
  'adjustment void logged to financial audit log'
);

-- Cannot lock pay period while a submitted session is pending
select throws_ok($$select public.lock_pay_period('2002-05-06')$$, '42501', 'pending_sessions', 'period cannot lock with unapproved submitted sessions');

-- Reject the submitted session so only the 3 approved sessions remain
select lives_ok($$select public.reject_session('f4040000-0000-4000-8000-000000000044', 'Duplicate draft')$$, 'reject pending submitted session');

-- Generate payroll and lock pay period
select lives_ok($$select public.lock_pay_period('2002-05-06')$$, 'approve and lock weekly pay period');

select is((select session_count from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 3, 'statement has 3 approved sessions');
select is((select total_minutes from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 175, 'statement sums 175 approved minutes');
select is((select session_earnings from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 896.63::numeric, 'statement session earnings = 450 + 240 + 206.63 = 896.63');
select is((select bonus_total from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 150.00::numeric, 'voided bonus excluded from bonus_total');
select is((select deduction_total from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), -75.50::numeric, 'deduction_total is negative');
select is((select adjustment_total from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 99.50::numeric, 'adjustment_total = 150 - 75.50 + 25 = 99.50');
select is((select total_amount from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 996.13::numeric, 'net payout = 896.63 + 99.50 = 996.13');
select is((select payable from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), true, 'locked statement is payable');

-- Locked period blocks new adjustments
select throws_ok(
  $$select public.create_adjustment('f4040000-0000-4000-8000-000000000023', 'bonus', 10.00, 'Too late', null, '2002-05-06')$$,
  '42501', 'pay_period_locked', 'cannot add adjustments after pay period is locked'
);

-- Payslip document before settlement shows approved state
select is(
  (select public.get_tutor_payslip_document((select id from public.invoices where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'))->>'state'),
  'approved',
  'locked payslip state is approved before settlement'
);

-- Queue payout via Packet 01 & verify duplicate payout prevention
select lives_ok(
  $$select public.apply_finance_action('f4040000-0000-4000-8000-000000000101', 'create_payout',
    jsonb_build_object('id', (select id from public.invoices where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06')))$$,
  'queue payout from locked payroll statement'
);
select is((select payable from public.tutor_payroll_statements where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), false, 'queued statement is no longer payable');
select throws_ok(
  $$select public.apply_finance_action('f4040000-0000-4000-8000-000000000102', 'create_payout',
    jsonb_build_object('id', (select id from public.invoices where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06')))$$,
  '23505', null, 'duplicate payout for same statement is rejected'
);

-- Before settlement, Packet 01 monthly report shows 0 payroll expense
select is((select payroll from public.finance_monthly_report('2002-05-01', '2002-05-31')), 0::numeric, 'queued payout is not a cash expense until settled');

-- Settle payout via Packet 01 -> syncs invoice status to paid AND syncs Packet 01 payroll expense
select lives_ok(
  $$select public.apply_finance_action('f4040000-0000-4000-8000-000000000103', 'settle_payout',
    '{"id":"f4040000-0000-4000-8000-000000000101","date":"2002-05-15"}')$$,
  'settle tutor payout via Packet 01'
);
select is((select status::text from public.invoices where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'), 'paid', 'settling Packet 01 payout syncs payroll invoice status to paid');
select is((select payroll from public.finance_monthly_report('2002-05-01', '2002-05-31')), 996.13::numeric, 'Packet 01 payroll expense matches exact calculated net payout');
select is((select expenses from public.finance_monthly_report('2002-05-01', '2002-05-31')), 996.13::numeric, 'Packet 01 total expenses synchronized with settled payroll');
select is((select settled_payouts from public.tutor_work_summary where tutor_id = 'f4040000-0000-4000-8000-000000000023'), 996.13::numeric, 'work summary reflects settled payout');
select is(
  (select public.get_tutor_payslip_document((select id from public.invoices where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'))->>'state'),
  'paid',
  'settled payslip document switches to paid state'
);

-- Financial audit events recorded for generation and lock
select ok((select count(*) >= 1 from public.audit_log where action = 'finance.payroll.generated'), 'payroll generation logged in financial audit history');
select ok((select count(*) >= 1 from public.audit_log where action = 'finance.payroll.locked'), 'payroll lock logged in financial audit history');

-- RBAC: owning tutor can read own statement, own payout, and own payslip
reset role;
select set_config('request.jwt.claim.sub', 'f4040000-0000-4000-8000-000000000003', true);
set local role authenticated;
select is((select count(*) from public.tutor_payroll_statements), 1::bigint, 'owning tutor can read own payroll statement');
select is((select count(*) from public.tutor_payments), 1::bigint, 'owning tutor can read own payout record');
select is((select count(*) from public.tutor_work_summary), 0::bigint, 'tutor cannot read admin work summary view');
select is(
  (select public.get_tutor_payslip_document((select id from public.invoices where tutor_id = 'f4040000-0000-4000-8000-000000000023' and period_start = '2002-05-06'))->>'total_amount'),
  '996.13',
  'owning tutor can fetch own payslip document'
);
select throws_ok(
  $$select * from public.admin_replace_tutor_availability('f4040000-0000-4000-8000-000000000023', '[]'::jsonb)$$,
  '42501', 'forbidden', 'tutor cannot call admin availability RPC'
);

-- RBAC: other tutor cannot see Tutor A's statements, payouts, or payslip
reset role;
select set_config('request.jwt.claim.sub', 'f4040000-0000-4000-8000-000000000004', true);
set local role authenticated;
select is((select count(*) from public.tutor_payroll_statements), 0::bigint, 'other tutor cannot see another tutor statements');
select is((select count(*) from public.tutor_payments), 0::bigint, 'other tutor cannot see another tutor payouts');
select throws_ok(
  $$select public.get_tutor_payslip_document((select id from public.invoices where period_start = '2002-05-06' limit 1))$$,
  'P0002', 'payslip_unavailable', 'other tutor cannot access another tutor payslip'
);

-- RBAC: student has zero access
reset role;
select set_config('request.jwt.claim.sub', 'f4040000-0000-4000-8000-000000000002', true);
set local role authenticated;
select is((select count(*) from public.tutor_payroll_statements), 0::bigint, 'student cannot read tutor payroll statements');
select is((select count(*) from public.tutor_payments), 0::bigint, 'student cannot read tutor payouts');
select is((select count(*) from public.tutor_work_summary), 0::bigint, 'student cannot read tutor work summary');

select * from finish();
rollback;
