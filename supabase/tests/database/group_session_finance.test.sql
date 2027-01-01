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

-- 90 approved minutes. The late learner attended 43 minutes. Both learners
-- are charged their own configured hourly rate for the 90 approved minutes.
insert into public.sessions (id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time,
  duration_minutes, actual_duration_minutes, mode, status, attendance_status, session_type, scheduling_status)
select pg_temp.fixture_id(n), pg_temp.fixture_id(22), pg_temp.fixture_id(23), pg_temp.fixture_id(33),
       date, '13:00', '14:00', 90, 90, 'online', 'approved', 'present', 'group', 'completed'
from (values (41, date '2004-03-08'), (42, date '2004-03-09')) f(n, date);

insert into public.session_participants (session_id, student_id, allocation_id, attendance_status, attended_minutes)
select pg_temp.fixture_id(s), pg_temp.fixture_id(n + 20), pg_temp.fixture_id(n + 30), attendance, minutes
from (values (3, 'present', 90), (4, 'late', 43), (5, 'absent', 0), (6, 'excused', 0), (7, 'present', 90))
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
  where id = pg_temp.fixture_id(41) and student_id = pg_temp.fixture_id(24)), 90,
  'late participant is billed the approved duration');
select is((select billing_status from public.invoice_billable_sessions
  where id = pg_temp.fixture_id(41) and student_id = pg_temp.fixture_id(27)), 'missing_rate',
  'missing learner rate is visible without a fallback');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(60), 'save', pg_temp.group_invoice(27, 41, 350))$$,
  '22023', 'invoice_group_rate_required', 'caller-supplied rate cannot substitute for missing configuration');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(61), 'save', pg_temp.group_invoice(25, 41, 200))$$,
  '22023', 'invoice_session_unavailable', 'absent participant cannot be billed');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(62), 'save', pg_temp.group_invoice(26, 41, 200))$$,
  '22023', 'invoice_session_unavailable', 'excused participant cannot be billed');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(63), 'save', pg_temp.group_invoice(24, 42, 240))$$,
  '22023', 'invoice_legacy_group_claim', 'earlier session-wide claim prevents automatic participant billing');

select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(64), 'save', pg_temp.group_invoice(23, 41, 1))$$,
  'first learner can claim their charge');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(65), 'save', pg_temp.group_invoice(24, 41, null))$$,
  'second learner can claim the same occurrence independently');
select is((select total from public.student_invoices where id = pg_temp.fixture_id(64)), 300::numeric,
  'invoice uses first learner configured rate and ignores the offered rate');
select is((select total from public.student_invoices where id = pg_temp.fixture_id(65)), 360::numeric,
  'invoice uses second learner configured rate and the full approved session');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(66), 'save', pg_temp.group_invoice(24, 41, 240))$$,
  '23505', null, 'a second invoice cannot reserve the same learner and occurrence');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(68), 'settings',
  '{"company_name":"Group finance fixture","address":"Test street","email":"group-finance@example.test","bank":"Test Bank",
    "account_holder":"Group finance fixture","account_number":"12345678","branch_code":"010203"}'::jsonb)$$,
  'save the invoice issuer fixture');
update public.students set default_hourly_rate = 260 where id = pg_temp.fixture_id(24);
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(69), 'issue',
  jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 2))$$,
  '22023', 'invoice_group_rate_changed', 'issue refuses a draft saved against stale learner pricing');
update public.students set default_hourly_rate = 240 where id = pg_temp.fixture_id(24);
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(69), 'issue',
  jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 2))$$,
  'a non-primary learner can issue a real invoice');
select is((select amount from public.payments where id = pg_temp.fixture_id(65)), 360::numeric,
  'issued invoice posts the configured charge to the learner ledger');
select lives_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(70), 'void',
  jsonb_build_object('id', pg_temp.fixture_id(65), 'revision', 3))$$,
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

reset role;
select set_config('request.jwt.claim.sub', pg_temp.fixture_id(2)::text, true);
set local role authenticated;
update public.tutors set group_session_rate = 999 where id = pg_temp.fixture_id(22);
select is((select group_session_rate from public.tutors where id = pg_temp.fixture_id(22)), 300::numeric,
  'tutor cannot set their own compensation rate');
select is((select count(*) from public.invoice_billable_sessions), 0::bigint, 'tutor cannot read learner billing records');
select throws_ok($$select public.apply_student_invoice_action(pg_temp.fixture_id(67), 'save', pg_temp.group_invoice(23, 41, 1))$$,
  '42501', 'invoice_admin_required', 'invoice mutation requires an administrator');

select * from finish();
rollback;
