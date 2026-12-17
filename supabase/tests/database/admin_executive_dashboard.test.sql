begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- Isolated fixtures for Packet 08 (UUID namespace f8080000-...)
insert into auth.users (id, aud, role, email) values
  ('f8080000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'exec-admin@example.test'),
  ('f8080000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'exec-student@example.test'),
  ('f8080000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'exec-tutor@example.test');

insert into public.profiles (id, auth_user_id, role, email, full_name, phone) values
  ('f8080000-0000-4000-8000-000000000011', 'f8080000-0000-4000-8000-000000000001', 'admin', 'exec-admin@example.test', 'Exec Admin', '0828000001'),
  ('f8080000-0000-4000-8000-000000000012', 'f8080000-0000-4000-8000-000000000002', 'student', 'exec-student@example.test', 'Zinhle ExecLearner', '0828000002'),
  ('f8080000-0000-4000-8000-000000000013', 'f8080000-0000-4000-8000-000000000003', 'tutor', 'exec-tutor@example.test', 'Mandla ExecTutor', '0828000003');

insert into public.students (id, profile_id, grade, school, subjects, status) values
  ('f8080000-0000-4000-8000-000000000022', 'f8080000-0000-4000-8000-000000000012', 'Grade 12', 'Exec High', array['Mathematics'], 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate, subjects, grades) values
  ('f8080000-0000-4000-8000-000000000023', 'f8080000-0000-4000-8000-000000000013', 'active', 'approved', 350.00, array['Mathematics'], array['Grade 12']);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference) values
  ('f8080000-0000-4000-8000-000000000023', 'approved', now() - interval '1 day', now() + interval '1 year', 'exec-vet');

insert into public.guardians (id, full_name, household_name, email, phone, status) values
  ('f8080000-0000-4000-8000-000000000024', 'Lindiwe ExecGuardian', 'ExecHousehold', 'lindiwe.exec@example.test', '+27828000004', 'active');

insert into public.student_guardians (student_id, guardian_id, relationship_type, is_primary, is_billing_recipient, can_receive_reports, status) values
  ('f8080000-0000-4000-8000-000000000022', 'f8080000-0000-4000-8000-000000000024', 'mother', true, true, true, 'active');

insert into public.subjects (id, name, grade, curriculum) values
  ('f8080000-0000-4000-8000-000000000025', 'Exec Maths', 'Grade 12', 'CAPS');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, status) values
  ('f8080000-0000-4000-8000-000000000031', 'f8080000-0000-4000-8000-000000000023', 'f8080000-0000-4000-8000-000000000022', 'f8080000-0000-4000-8000-000000000025', 'active');

-- Finance: charge R1200 overdue + R400 receipt, plus R250 operating expense
insert into public.payments (id, student_id, amount, payment_type, status, billed_on, due_date) values
  ('f8080000-0000-4000-8000-000000000041', 'f8080000-0000-4000-8000-000000000022', 1200.00, 'Exec Tuition', 'pending', current_date - 10, current_date - 2);

insert into public.payment_receipts (id, payment_id, amount, received_on) values
  ('f8080000-0000-4000-8000-000000000042', 'f8080000-0000-4000-8000-000000000041', 400.00, current_date);

insert into public.finance_expenses (id, category, amount, spent_on, notes) values
  ('f8080000-0000-4000-8000-000000000043', 'Software', 250.00, current_date, 'Exec test expense');

-- Linked issued overdue invoice
insert into public.student_invoices (id, student_id, payment_id, invoice_number, state, issued_on, due_on, issuer, subtotal, discount) values
  ('f8080000-0000-4000-8000-000000000044', 'f8080000-0000-4000-8000-000000000022', 'f8080000-0000-4000-8000-000000000041', 'INV-EXEC-9001', 'issued', current_date - 10, current_date - 2, '{"company_name":"Project Odysseus"}'::jsonb, 1200.00, 0.00);

-- Today session & upcoming session
insert into public.sessions (id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time, duration_minutes, mode, status, scheduling_status, topics_covered) values
  ('f8080000-0000-4000-8000-000000000051', 'f8080000-0000-4000-8000-000000000023', 'f8080000-0000-4000-8000-000000000022', 'f8080000-0000-4000-8000-000000000031', (now() at time zone 'Africa/Johannesburg')::date, '15:00', '16:00', 60, 'online', 'submitted', 'scheduled', 'Calculus review'),
  ('f8080000-0000-4000-8000-000000000052', 'f8080000-0000-4000-8000-000000000023', 'f8080000-0000-4000-8000-000000000022', 'f8080000-0000-4000-8000-000000000031', ((now() at time zone 'Africa/Johannesburg')::date + 2), '16:00', '17:00', 60, 'online', 'draft', 'scheduled', 'Probability');

-- Assignment & released mark
insert into public.assignments (id, title, subject_id, grade, created_by, status) values
  ('f8080000-0000-4000-8000-000000000061', 'Exec Calculus Paper', 'f8080000-0000-4000-8000-000000000025', 'Grade 12', 'f8080000-0000-4000-8000-000000000013', 'published');

insert into public.assignment_submissions (id, assignment_id, student_id, status, marks_awarded, marks_released, submitted_at, released_at, is_latest) values
  ('f8080000-0000-4000-8000-000000000062', 'f8080000-0000-4000-8000-000000000061', 'f8080000-0000-4000-8000-000000000022', 'marked', 86, true, now(), now(), true);

-- Privilege boundaries for anon
select ok(not has_function_privilege('anon', 'public.get_admin_executive_dashboard(date,date)', 'execute'), 'anon cannot call get_admin_executive_dashboard');
select ok(not has_function_privilege('anon', 'public.admin_global_search(text,integer)', 'execute'), 'anon cannot call admin_global_search');

-- Act as admin
select set_config('request.jwt.claim.sub', 'f8080000-0000-4000-8000-000000000001', true);
set local role authenticated;

-- Generate one progress report so reports search & count work too
select lives_ok(
  $$select public.generate_student_progress_report('f8080000-0000-4000-8000-000000000022', 'Exec Term Review', current_date - 30, current_date)$$,
  'admin generates progress report for executive dashboard'
);

-- 1) Executive dashboard returns all integrated sections accurately
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'finance' ->> 'revenue')::numeric >= 400.00,
  'executive dashboard aggregates period revenue (>= 400)'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'finance' ->> 'expenses')::numeric >= 250.00,
  'executive dashboard aggregates period expenses (>= 250)'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'finance' ->> 'outstanding_balance')::numeric >= 800.00,
  'executive dashboard calculates outstanding receivables (>= 800)'
);
select ok(
  jsonb_array_length(public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'finance' -> 'monthly_series') >= 6,
  'executive dashboard returns at least 6 months of financial chart series'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'enrolment' ->> 'active_students')::integer >= 1,
  'executive dashboard counts active students'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'enrolment' ->> 'active_tutors')::integer >= 1,
  'executive dashboard counts active tutors'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'schedule' ->> 'today_count')::integer >= 1,
  'executive dashboard counts today sessions'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'schedule' ->> 'upcoming_count')::integer >= 1,
  'executive dashboard counts upcoming 7-day appointments'
);
select ok(
  exists (
    select 1
    from jsonb_array_elements(public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'attention' -> 'overdue_invoices') i
    where i ->> 'invoice_number' = 'INV-EXEC-9001'
  ),
  'executive dashboard surfaces overdue invoices in watchlist'
);
select ok(
  exists (
    select 1
    from jsonb_array_elements(public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'attention' -> 'notifications') n
    where n ->> 'id' = 'overdue-invoices'
  ),
  'executive dashboard emits actionable notification for overdue invoices'
);
select ok(
  (public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'academics' ->> 'published_reports_count')::integer >= 1,
  'executive dashboard counts published PDF progress reports'
);
select ok(
  jsonb_array_length(public.get_admin_executive_dashboard(current_date - 30, current_date) -> 'activity') >= 1,
  'executive dashboard returns recent audit activity items'
);

-- Rejects inverted date range
select throws_ok(
  $$select public.get_admin_executive_dashboard(current_date, current_date - 5)$$,
  '22023', 'invalid_date_range', 'executive dashboard rejects end date before start date'
);

-- 2) Global admin search matches across all 6 entity types
select is(jsonb_array_length(public.admin_global_search('Zinhle ExecLearner') -> 'students'), 1, 'global search finds student');
select is(jsonb_array_length(public.admin_global_search('ExecHousehold') -> 'guardians'), 1, 'global search finds guardian/household');
select is(jsonb_array_length(public.admin_global_search('Mandla ExecTutor') -> 'tutors'), 1, 'global search finds tutor');
select is(jsonb_array_length(public.admin_global_search('INV-EXEC-9001') -> 'invoices'), 1, 'global search finds invoice number');
select is(jsonb_array_length(public.admin_global_search('Exec Term Review') -> 'reports'), 1, 'global search finds progress report');
select is(jsonb_array_length(public.admin_global_search('Exec Calculus Paper') -> 'assignments'), 1, 'global search finds assignment');
select is(jsonb_array_length(public.admin_global_search('%%%') -> 'students'), 0, 'global search escapes LIKE wildcards safely');

-- 3) Non-admin roles are blocked from executive dashboard and global search
select set_config('request.jwt.claim.sub', 'f8080000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.get_admin_executive_dashboard()$$,
  '42501', 'admin_required', 'students cannot access executive dashboard RPC'
);
select throws_ok(
  $$select public.admin_global_search('Zinhle')$$,
  '42501', 'admin_required', 'students cannot access admin global search'
);

select set_config('request.jwt.claim.sub', 'f8080000-0000-4000-8000-000000000003', true);
select throws_ok(
  $$select public.get_admin_executive_dashboard()$$,
  '42501', 'admin_required', 'tutors cannot access executive dashboard RPC'
);
select throws_ok(
  $$select public.admin_global_search('Zinhle')$$,
  '42501', 'admin_required', 'tutors cannot access admin global search'
);

select * from finish();
rollback;
