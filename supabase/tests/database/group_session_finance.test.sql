begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.fixture_id(n integer) returns uuid
language sql immutable as $$
  select ('14f10000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.fixture_id(n), 'authenticated', 'authenticated', 'group-finance-' || n || '@example.test'
from generate_series(1, 7) n;

insert into public.profiles (id, auth_user_id, role, email, full_name)
select pg_temp.fixture_id(n + 10), pg_temp.fixture_id(n), r::public.user_role,
       'group-finance-' || n || '@example.test', full_name
from (values (1, 'admin', 'Group finance admin'), (2, 'tutor', 'Group finance tutor'),
  (3, 'student', 'Present learner'), (4, 'student', 'Late learner'),
  (5, 'student', 'Absent learner'), (6, 'student', 'Excused learner'),
  (7, 'student', 'Learner without a rate')) f(n, r, full_name);

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate)
values (pg_temp.fixture_id(22), pg_temp.fixture_id(12), 'active', 'approved', 600);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference)
values (pg_temp.fixture_id(22), 'approved', now(), now() + interval '1 year', 'group-finance-fixture');

insert into public.students (id, profile_id, status, grade, default_hourly_rate)
select pg_temp.fixture_id(n + 20), pg_temp.fixture_id(n + 10), 'active', 'Grade 9', rate
from (values (3, 200), (4, 240), (5, 200), (6, 200), (7, null)) f(n, rate);

insert into public.tutor_student_allocations (id, student_id, tutor_id, status, rate_override)
select pg_temp.fixture_id(n + 30), pg_temp.fixture_id(n + 20), pg_temp.fixture_id(22), 'active', 500
from generate_series(3, 7) n;

insert into public.classes (id, name, tutor_id, grade, status)
values (pg_temp.fixture_id(50), 'Group finance programme', pg_temp.fixture_id(22), 'Grade 9', 'active');

insert into public.class_enrollments (class_id, student_id, status)
select pg_temp.fixture_id(50), pg_temp.fixture_id(n + 20), 'active'
from generate_series(3, 7) n;

-- Two three-hour occurrences. The present learner also has an individual
-- rate of R200 per hour and the late learner attended only 43 minutes.
insert into public.sessions (id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time,
  duration_minutes, actual_duration_minutes, mode, status, attendance_status, session_type, scheduling_status, class_id)
select pg_temp.fixture_id(n), pg_temp.fixture_id(22), pg_temp.fixture_id(23), pg_temp.fixture_id(33),
       date, '13:00', '16:00', 180, 180, 'online', 'approved', 'present', 'group', 'completed',
       pg_temp.fixture_id(50)
from (values (41, date '2004-03-08'), (42, date '2004-03-09')) f(n, date);

insert into public.session_participants (session_id, student_id, allocation_id, attendance_status, attended_minutes)
select pg_temp.fixture_id(s), pg_temp.fixture_id(n + 20), pg_temp.fixture_id(n + 30), attendance, minutes
from (values (3, 'present', 180), (4, 'late', 43), (5, 'absent', 0), (6, 'excused', 0), (7, 'present', 180))
  f(n, attendance, minutes)
cross join (values (41), (42)) series(s);

-- Represent a retained claim from the session-only model, even after invoice retention.
insert into public.student_invoice_session_claims (session_id, student_id, invoice_id, legacy_group_claim)
values (pg_temp.fixture_id(42), pg_temp.fixture_id(23), pg_temp.fixture_id(102), true);

create function pg_temp.group_invoice(student_no integer, session_no integer, offered_rate numeric) returns jsonb
language sql stable as $$
  select jsonb_build_object('student_id', pg_temp.fixture_id(student_no),
    'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
    'lines', jsonb_build_array(jsonb_build_object('session_id', pg_temp.fixture_id(session_no), 'unit_price', offered_rate)))
$$;

select set_config('request.jwt.claim.sub', pg_temp.fixture_id(1)::text, true);
set local role authenticated;

select is((select count(*) from public.invoice_billable_sessions where id = pg_temp.fixture_id(41)), 3::bigint,
  'only the present and late participants have entries');
select is((select duration_minutes from public.invoice_billable_sessions
  where id = pg_temp.fixture_id(41) and student_id = pg_temp.fixture_id(24)), 180,
  'the approved duration is retained as evidence for late attendance');
select is((select billing_status from public.invoice_billable_sessions
  where id = pg_temp.fixture_id(41) and student_id = pg_temp.fixture_id(23)), 'missing_rate',
  'a programme with no fee does not fall back to the learner hourly rate');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(60), 'save', pg_temp.group_invoice(23, 41, 350))$$,
  '22023', 'invoice_group_rate_required', 'caller-supplied rate cannot substitute for missing configuration');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(61), 'save', pg_temp.group_invoice(25, 41, 200))$$,
  '22023', 'invoice_session_unavailable', 'absent participant cannot be billed');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(62), 'save', pg_temp.group_invoice(26, 41, 200))$$,
  '22023', 'invoice_session_unavailable', 'excused participant cannot be billed');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(63), 'save', pg_temp.group_invoice(24, 42, 240))$$,
  '22023', 'invoice_legacy_group_claim', 'earlier session-wide claim prevents automatic participant billing');

select lives_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-01', 75)$$,
  'administrator configures a flat programme fee');
select lives_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-01', 60, pg_temp.fixture_id(24))$$,
  'learner-specific fee takes precedence for a late learner');
select lives_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-09', 85)$$,
  'a later price is only applicable from its effective date');
select lives_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-09', null, pg_temp.fixture_id(24))$$,
  'an effective-dated override can return the learner to the programme fee');
select is((select configured_rate from public.invoice_billable_sessions
  where id = pg_temp.fixture_id(42) and student_id = pg_temp.fixture_id(24)), 85::numeric,
  'the later occurrence uses the reinstated programme fee');
select throws_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-10', 'NaN')$$,
  '22023', 'group_price_invalid', 'invalid money cannot become an authorised fee');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(64), 'save', pg_temp.group_invoice(23, 41, 1))$$,
  'first learner can claim their charge');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(65), 'save', pg_temp.group_invoice(24, 41, null))$$,
  'second learner can claim the same occurrence independently');
select is((select total from public.student_invoices where id = pg_temp.fixture_id(64)), 75::numeric,
  'the three-hour session costs R75 even with an R200 individual rate');
select is((select total from public.student_invoices where id = pg_temp.fixture_id(65)), 60::numeric,
  'the late learner pays one full discounted session fee');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(66), 'save', pg_temp.group_invoice(24, 41, 240))$$,
  '23505', null, 'a second invoice cannot reserve the same learner and occurrence');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(68), 'settings',
  '{"company_name":"Group finance fixture","address":"Test street","email":"group-finance@example.test","bank":"Test Bank",
    "account_holder":"Group finance fixture","account_number":"12345678","branch_code":"010203"}'::jsonb)$$,
  'save the invoice issuer fixture');
select lives_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-08', 55, pg_temp.fixture_id(24))$$,
  'a newly recorded price takes effect by session date');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(69), 'issue',
  jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 2))$$,
  '22023', 'invoice_group_rate_changed', 'issue refuses a stale price snapshot');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(71), 'save',
  pg_temp.group_invoice(24, 41, 240) || jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 2))$$,
  'resaving the draft snapshots the effective fee');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(69), 'issue',
  jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 3))$$,
  'a non-primary learner can issue a real invoice');
select is((select amount from public.payments where id = pg_temp.fixture_id(65)), 55::numeric,
  'issued invoice posts the configured charge to the learner ledger');
select lives_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-08', 500)$$,
  'new programme pricing can coexist with the issued invoice');
select is((select total from public.student_invoices where id = pg_temp.fixture_id(65)), 55::numeric,
  'the issued invoice keeps the authorised price snapshot');
select is((select quantity from public.student_invoice_lines where invoice_id = pg_temp.fixture_id(65)), 1::numeric,
  'the invoice line bills one occurrence');
select is((select group_approved_minutes from public.student_invoice_lines where invoice_id = pg_temp.fixture_id(65)), 180,
  'the flat group line records its approved minutes independently of the billing quantity');
select is((public.get_student_invoice_document('invoice', pg_temp.fixture_id(65))->'lines'->0->>'flat_group_fee')::boolean, true,
  'new invoice documents identify a flat group fee');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(70), 'void',
  jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 4))$$,
  'existing void workflow releases the intended learner claim');
select is((select count(*) from public.student_invoice_session_claims where session_id = pg_temp.fixture_id(41)), 1::bigint,
  'void preserves the other learner’s claim');

select is(jsonb_array_length(public.get_pay_period_integrity('2004-03-08')->'missingRates'), 2,
  'integrity identifies both group occurrences without a flat tutor rate');
select throws_ok($$select * from public.generate_payroll_week('2004-03-08')$$,
  '23514', 'missing_tutor_rate', 'payroll will not substitute the hourly or allocation rate');

select throws_ok($$update public.tutors set group_session_rate = 'NaN' where id = pg_temp.fixture_id(22)$$,
  '23514', null, 'the configured group rate must be a finite monetary amount');
update public.tutors set group_session_rate = 225 where id = pg_temp.fixture_id(22);
select lives_ok($$select * from public.generate_payroll_week('2004-03-08')$$, 'generate with configured flat rate');
select lives_ok($$select * from public.generate_payroll_week('2004-03-08')$$, 'regenerate the open week');
select is((select count(*) from public.invoice_lines where session_id in (pg_temp.fixture_id(41), pg_temp.fixture_id(42))),
  2::bigint, 'each occurrence generates exactly one payroll line across reruns');
select is((select sum(amount) from public.invoice_lines where session_id in (pg_temp.fixture_id(41), pg_temp.fixture_id(42))
  and group_session_flat_rate), 450::numeric, 'each occurrence gets the same flat rate independently of learners and minutes');
select lives_ok($$select public.lock_pay_period('2004-03-08')$$, 'locked payroll snapshots the authorised rate');
update public.tutors set group_session_rate = 300 where id = pg_temp.fixture_id(22);
select throws_ok($$select * from public.generate_payroll_week('2004-03-08')$$,
  '42501', 'pay_period_locked', 'locked payroll cannot be regenerated after rate changes');
select is((select sum(amount) from public.invoice_lines where session_id in (pg_temp.fixture_id(41), pg_temp.fixture_id(42))),
  450::numeric, 'rate edit preserves locked finance history');
select is((select approved_earnings from public.tutor_work_summary where tutor_id = pg_temp.fixture_id(22)),
  450::numeric, 'tutor summary uses the historical group statement amounts');

-- The same learner and tutor may hold parallel named allocations. The
-- recurring wizard validates every enrolled learner and every occurrence.
insert into public.subjects (id, name, grade)
values (pg_temp.fixture_id(51), 'Test Maths 14R', 'Grade 9'),
       (pg_temp.fixture_id(52), 'Test Physics 14R', 'Grade 9');

update public.classes set subject_id = pg_temp.fixture_id(52) where id = pg_temp.fixture_id(50);

select lives_ok($$select public.admin_save_tutor_allocation(pg_temp.fixture_id(22), pg_temp.fixture_id(23),
  pg_temp.fixture_id(51))$$, 'the existing general allocation permits a separate Maths allocation');
select lives_ok($$select public.admin_save_tutor_allocation(pg_temp.fixture_id(22), pg_temp.fixture_id(23),
  pg_temp.fixture_id(52))$$, 'the same tutor and learner can also have a separate Physics allocation');
select throws_ok($$select public.admin_save_tutor_allocation(pg_temp.fixture_id(22), pg_temp.fixture_id(23),
  pg_temp.fixture_id(52))$$, '23505', null, 'the same subject allocation cannot be duplicated');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, status, end_date)
values (pg_temp.fixture_id(53), pg_temp.fixture_id(22), pg_temp.fixture_id(24),
  pg_temp.fixture_id(52), 'active', current_date + 35);

create function pg_temp.book_class(first_subject integer, book_date date, occurrences integer)
returns setof public.sessions
language sql as $$
  select * from public.schedule_class_tutoring_sessions(pg_temp.fixture_id(50), pg_temp.fixture_id(54),
    pg_temp.fixture_id(22), jsonb_build_array(
      (select id from public.tutor_student_allocations where student_id = pg_temp.fixture_id(23)
        and tutor_id = pg_temp.fixture_id(22) and subject_id = pg_temp.fixture_id(first_subject) and status = 'active'),
      pg_temp.fixture_id(53)
    ), book_date, '11:00', '14:00', 'online', null, null,
    jsonb_build_object('frequency', 'weekly', 'interval', 1, 'count', occurrences));
$$;

select throws_ok($$select * from pg_temp.book_class(51, current_date + 30, 1)$$,
  '22023', 'schedule_class_allocation_mismatch', 'Maths does not authorise Physics');
select throws_ok($$select * from pg_temp.book_class(52, current_date + 30, 2)$$,
  '22023', 'schedule_outside_allocation', 'the second learner must be eligible for every recurrence');
select is((select count(*) from public.tutoring_session_series where request_id = pg_temp.fixture_id(54)), 0::bigint,
  'a later unavailable occurrence rolls back the entire series');
select lives_ok($$select * from pg_temp.book_class(52, current_date + 20, 2)$$,
  'both learners have valid Physics allocations throughout this series');

create function pg_temp.booked_id() returns uuid language sql stable as $$
  select id from public.sessions where sync_key = 'schedule:' || pg_temp.fixture_id(54)::text || ':0'
$$;
select is((select class_id from public.sessions where id = pg_temp.booked_id()), pg_temp.fixture_id(50),
  'an occurrence retains the programme that supplies its price');
select throws_ok($$select public.reschedule_tutoring_session(pg_temp.booked_id(), current_date + 36, '11:00', '14:00')$$,
  '22023', 'schedule_outside_allocation', 'rescheduling also considers all participants');

create function pg_temp.attendance_entry(n integer, status text, minutes integer) returns jsonb
language sql immutable as $$
  select jsonb_build_object('student_id', pg_temp.fixture_id(n), 'attendance_status', status, 'attended_minutes', minutes)
$$;
select throws_ok($$select public.complete_tutoring_session(pg_temp.booked_id(), 180,
  jsonb_build_array(pg_temp.attendance_entry(23, 'present', 180)), null, null, null, null, null)$$,
  '22023', 'session_attendance_incomplete', 'one missing attendance record prevents completion');
select throws_ok($$select public.complete_tutoring_session(pg_temp.booked_id(), 180,
  jsonb_build_array(pg_temp.attendance_entry(23, 'present', 180), pg_temp.attendance_entry(23, 'absent', 0)),
  null, null, null, null, null)$$,
  '22023', 'session_attendance_incomplete', 'duplicate attendance cannot replace a missing learner');
select throws_ok($$select public.complete_tutoring_session(pg_temp.booked_id(), 180,
  jsonb_build_array(pg_temp.attendance_entry(23, 'present', 180), pg_temp.attendance_entry(24, 'absent', 20)),
  null, null, null, null, null)$$,
  '22023', 'session_attendance_duration_invalid', 'an absent learner cannot have attended minutes');
select lives_ok($$select public.complete_tutoring_session(pg_temp.booked_id(), 180,
  jsonb_build_array(pg_temp.attendance_entry(23, 'present', 180), pg_temp.attendance_entry(24, 'excused', 0)),
  null, null, null, null, null)$$, 'complete and consistent group attendance is accepted');
select is((select attended_minutes from public.session_participants
  where session_id = pg_temp.booked_id() and student_id = pg_temp.fixture_id(24)), 0,
  'the excused learner is preserved with zero minutes of attendance');

reset role;
select set_config('request.jwt.claim.sub', pg_temp.fixture_id(2)::text, true);
set local role authenticated;
update public.tutors set group_session_rate = 999 where id = pg_temp.fixture_id(22);
select is((select group_session_rate from public.tutors where id = pg_temp.fixture_id(22)), 300::numeric,
  'tutor cannot set their own compensation rate');
select is((select count(*) from public.invoice_billable_sessions), 0::bigint, 'tutor cannot read learner billing records');
select is((select count(*) from public.class_group_prices), 0::bigint,
  'tutors cannot read programme fees or learner overrides');
select throws_ok($$select public.admin_add_class_group_price(pg_temp.fixture_id(50), '2004-03-11', 1)$$,
  '42501', 'admin_required', 'tutors cannot change programme prices');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(67), 'save', pg_temp.group_invoice(23, 41, 1))$$,
  '42501', 'invoice_admin_required', 'invoice mutation requires an administrator');

select * from finish();
rollback;
