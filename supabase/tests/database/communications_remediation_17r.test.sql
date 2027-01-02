begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

create function pg_temp.fid(n integer) returns uuid
language sql immutable as $$
  select ('c1720000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;

create function pg_temp.as_user(n integer) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', pg_temp.fid(n)::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.fid(n), 'role', 'authenticated')::text, true);
end;
$$;

create function pg_temp.as_service() returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
end;
$$;

-- Seed isolated synthetic fixtures for Findings 17R.1, 17R.2, 17R.3, and bounce recovery
insert into auth.users (id, aud, role, email) values
  (pg_temp.fid(1), 'authenticated', 'authenticated', 'rem_admin@example.test'),
  (pg_temp.fid(2), 'authenticated', 'authenticated', 'rem_student_a@example.test'),
  (pg_temp.fid(3), 'authenticated', 'authenticated', 'rem_student_b@example.test'),
  (pg_temp.fid(4), 'authenticated', 'authenticated', 'rem_student_c@example.test'),
  (pg_temp.fid(5), 'authenticated', 'authenticated', 'rem_tutor@example.test');

insert into public.organizations (id, name, type)
values (pg_temp.fid(90), 'Packet 17R Remediation Synthetic Org', 'direct');

insert into public.profiles (id, auth_user_id, role, email, full_name, phone, account_status) values
  (pg_temp.fid(11), pg_temp.fid(1), 'admin', 'rem_admin@example.test', 'P17R Rem Admin', '+27820001001', 'active'),
  (pg_temp.fid(12), pg_temp.fid(2), 'student', 'rem_student_a@example.test', 'Learner Matrix A', '0820001002', 'active'),
  (pg_temp.fid(13), pg_temp.fid(3), 'student', 'rem_student_b@example.test', 'Learner Academic Only B', '0820001003', 'active'),
  (pg_temp.fid(14), pg_temp.fid(4), 'student', 'rem_student_c@example.test', 'Learner Independent C', '0820001004', 'active'),
  (pg_temp.fid(15), pg_temp.fid(5), 'tutor', 'rem_tutor@example.test', 'Synthetic Tutor Rem', '+27820001005', 'active');

insert into public.organization_members (organization_id, profile_id, org_role) values
  (pg_temp.fid(90), pg_temp.fid(12), 'student'),
  (pg_temp.fid(90), pg_temp.fid(13), 'student'),
  (pg_temp.fid(90), pg_temp.fid(14), 'student'),
  (pg_temp.fid(90), pg_temp.fid(15), 'tutor')
on conflict do nothing;

insert into public.students (id, profile_id, organization_id, grade, status) values
  (pg_temp.fid(22), pg_temp.fid(12), pg_temp.fid(90), 'Grade 9', 'active'),
  (pg_temp.fid(23), pg_temp.fid(13), pg_temp.fid(90), 'Grade 9', 'active'),
  (pg_temp.fid(24), pg_temp.fid(14), pg_temp.fid(90), 'Grade 9', 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate) values
  (pg_temp.fid(25), pg_temp.fid(15), 'active', 'approved', 300);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference) values
  (pg_temp.fid(25), 'approved', now() - interval '1 day', now() + interval '1 year', 'p17r-rem-vet');

insert into public.subjects (id, name, grade, curriculum)
values (pg_temp.fid(26), 'P17R Rem Mathematics', 'Grade 9', 'CAPS');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, status)
values (pg_temp.fid(40), pg_temp.fid(25), pg_temp.fid(22), pg_temp.fid(26), 'active');

-- 4 strictly separated guardians for Learner A + 1 academic-only guardian for Learner B
insert into public.guardians (id, profile_id, full_name, email, phone, communication_preference, status) values
  (pg_temp.fid(31), null, 'Academic Only Guardian', 'p17r-academic@example.test', '0821110001', 'email', 'active'),
  (pg_temp.fid(32), null, 'Billing Only Guardian', 'p17r-billing-old@example.test', '0821110002', 'email', 'active'),
  (pg_temp.fid(33), null, 'Operational Only Guardian', 'p17r-ops@example.test', '0821110003', 'email', 'active'),
  (pg_temp.fid(34), null, 'Sensitive Escalation Guardian', 'p17r-sensitive@example.test', '0821110004', 'email', 'active'),
  (pg_temp.fid(35), null, 'Learner B Academic Guardian', 'p17r-b-academic@example.test', '0821110005', 'email', 'active');

-- Learner A: strict 4-way permission separation
insert into public.student_guardians (
  student_id, guardian_id, relationship_type, is_primary,
  can_receive_reports, is_billing_recipient, can_receive_operational_notices, can_receive_sensitive_notices, status
) values
  (pg_temp.fid(22), pg_temp.fid(31), 'mother', true,  true,  false, false, false, 'active'),
  (pg_temp.fid(22), pg_temp.fid(32), 'father', false, false, true,  false, false, 'active'),
  (pg_temp.fid(22), pg_temp.fid(33), 'aunt',   false, false, false, true,  false, 'active'),
  (pg_temp.fid(22), pg_temp.fid(34), 'uncle',  false, false, false, false, true,  'active');

-- Learner B: academic-only guardian (can_receive_operational_notices NULL -> inherits reports; NO billing recipient!)
insert into public.student_guardians (
  student_id, guardian_id, relationship_type, is_primary,
  can_receive_reports, is_billing_recipient, can_receive_operational_notices, can_receive_sensitive_notices, status
) values
  (pg_temp.fid(23), pg_temp.fid(35), 'mother', true, true, false, null, false, 'active');

-- Learner C: zero guardians (independent adult learner)

insert into public.invoice_issuer_settings (id, details)
values (true, jsonb_build_object(
  'company_name', 'Project Odysseus Test',
  'address', '1 Main Rd',
  'email', 'billing@example.test',
  'bank', 'FNB',
  'account_holder', 'Project Odysseus',
  'account_number', '6200123456',
  'branch_code', '250655'
))
on conflict (id) do update set details = excluded.details;

-- ============================================================================
-- 1. Finding 17R.1 — SAST-safe daytime reminder scheduling for late-night deadlines
-- ============================================================================
select is(
  private.compute_sast_reminder_send_at(
    timestamp '2027-01-15 23:59:00' at time zone 'Africa/Johannesburg', 24, 7, 20
  ),
  timestamp '2027-01-14 18:00:00' at time zone 'Africa/Johannesburg',
  '17R.1: 23:59 SAST deadline shifts reminder to 18:00 SAST the previous evening'
);

select is(
  private.compute_sast_reminder_send_at(
    timestamp '2027-01-15 22:00:00' at time zone 'Africa/Johannesburg', 24, 7, 20
  ),
  timestamp '2027-01-14 18:00:00' at time zone 'Africa/Johannesburg',
  '17R.1: 22:00 SAST deadline shifts reminder to 18:00 SAST the previous evening'
);

select is(
  private.compute_sast_reminder_send_at(
    timestamp '2027-01-15 20:00:00' at time zone 'Africa/Johannesburg', 24, 7, 20
  ),
  timestamp '2027-01-14 18:00:00' at time zone 'Africa/Johannesburg',
  '17R.1: 20:00 SAST deadline shifts reminder to 18:00 SAST the previous evening'
);

select is(
  private.compute_sast_reminder_send_at(
    timestamp '2027-01-15 18:00:00' at time zone 'Africa/Johannesburg', 24, 7, 20
  ),
  timestamp '2027-01-14 18:00:00' at time zone 'Africa/Johannesburg',
  '17R.1: 18:00 SAST deadline stays at 18:00 SAST (24h prior)'
);

select is(
  private.compute_sast_reminder_send_at(
    timestamp '2027-01-15 12:00:00' at time zone 'Africa/Johannesburg', 24, 7, 20
  ),
  timestamp '2027-01-14 12:00:00' at time zone 'Africa/Johannesburg',
  '17R.1: midday 12:00 SAST deadline keeps exact 24h lead time'
);

select is(
  private.compute_sast_reminder_send_at(
    timestamp '2027-01-15 00:00:00' at time zone 'Africa/Johannesburg', 24, 7, 20
  ),
  timestamp '2027-01-14 07:00:00' at time zone 'Africa/Johannesburg',
  '17R.1: midnight 00:00 SAST deadline moves to 07:00 SAST morning window start'
);

-- End-to-end hourly :15 cron simulation for a 23:59 SAST homework deadline
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select public.create_assignment_draft(
    pg_temp.fid(90), 'End-of-day Worksheet', 'Complete questions 1-10 before midnight.',
    pg_temp.fid(26), 'Grade 9',
    (((now() at time zone 'Africa/Johannesburg')::date + 12) + time '23:59') at time zone 'Africa/Johannesburg',
    '[]'::jsonb,
    p_client_request_id => pg_temp.fid(601)
  )$$,
  '17R.1: create draft assignment due at 23:59 SAST'
);

select lives_ok(
  $$select public.finalize_assignment_publication(
    (select id from public.assignments where client_request_id = pg_temp.fid(601)),
    'End-of-day Worksheet', 'Complete questions 1-10 before midnight.',
    pg_temp.fid(26), 'Grade 9',
    (((now() at time zone 'Africa/Johannesburg')::date + 12) + time '23:59') at time zone 'Africa/Johannesburg',
    'published'::public.assignment_status, null, null, '[]'::jsonb,
    p_expected_revision => 1,
    p_student_ids => array[pg_temp.fid(22)],
    p_total_marks => 20
  )$$,
  '17R.1: publish 23:59 SAST assignment to Learner A'
);

-- Ensure the publication happened well before the reminder day
reset role;
update public.communication_messages
set created_at = now() - interval '3 days'
where related_type = 'assignment'
  and related_id = (select id from public.assignments where client_request_id = pg_temp.fid(601));

select pg_temp.as_service();
set local role service_role;

-- 17:15 SAST the evening before -> NOT due yet (send_at is 18:00 SAST)
select is(
  public.enqueue_upcoming_assignment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 11) + time '17:15') at time zone 'Africa/Johannesburg'
  ),
  0,
  '17R.1: 23:59 SAST assignment does not fire prematurely at 17:15 SAST'
);

-- 18:15 SAST the evening before -> FIRES ONCE!
select is(
  public.enqueue_upcoming_assignment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 11) + time '18:15') at time zone 'Africa/Johannesburg'
  ),
  1,
  '17R.1: 23:59 SAST assignment enqueues exactly 1 daytime reminder at 18:15 SAST'
);

-- 19:15 SAST same evening -> deduplicated (0)
select is(
  public.enqueue_upcoming_assignment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 11) + time '19:15') at time zone 'Africa/Johannesburg'
  ),
  0,
  '17R.1: hourly 19:15 SAST run produces 0 duplicate reminders'
);

-- 20:15 SAST -> quiet hours (0)
select is(
  public.enqueue_upcoming_assignment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 11) + time '20:15') at time zone 'Africa/Johannesburg'
  ),
  0,
  '17R.1: 20:15 SAST respects quiet hours'
);

-- 07:15 SAST on the due date -> still deduplicated (0)
select is(
  public.enqueue_upcoming_assignment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 12) + time '07:15') at time zone 'Africa/Johannesburg'
  ),
  0,
  '17R.1: next morning 07:15 SAST run produces 0 duplicate reminders'
);

select is(
  (select count(*) from public.communication_messages
   where related_type = 'assignment'
     and related_id = (select id from public.assignments where client_request_id = pg_temp.fid(601))
     and trigger_event = 'assignment.deadline_reminder'),
  1::bigint,
  '17R.1: exactly 1 deadline reminder row exists for the 23:59 SAST assignment'
);

-- Also verify late-evening session (21:00 SAST) gets a daytime reminder at 18:00 SAST
reset role;
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select * from public.schedule_tutoring_sessions(
    pg_temp.fid(501),
    pg_temp.fid(25),
    jsonb_build_array(pg_temp.fid(40)),
    ((now() at time zone 'Africa/Johannesburg')::date + 14),
    time '21:00', time '22:00', 'online', 'https://meet.example.test/late',
    'Late evening session', '{"frequency":"weekly","interval":1,"count":1}'::jsonb
  )$$,
  '17R.1: schedule late-evening 21:00 SAST session'
);

reset role;
select pg_temp.as_service();
set local role service_role;

select is(
  public.enqueue_upcoming_session_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 13) + time '17:45') at time zone 'Africa/Johannesburg'
  ),
  0,
  '17R.1: 21:00 SAST session does not remind before 18:00 SAST'
);

select is(
  public.enqueue_upcoming_session_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 13) + time '18:00') at time zone 'Africa/Johannesburg'
  ),
  1,
  '17R.1: 21:00 SAST session reminds cleanly at 18:00 SAST instead of being clipped by quiet hours'
);

-- ============================================================================
-- 2. Finding 17R.2 — Strict separation of guardian communication permissions
-- ============================================================================
reset role;

-- Learner A: each category resolves strictly to its authorised guardian
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'progress_report')),
  pg_temp.fid(31),
  '17R.2: progress_report routes strictly to authorised academic guardian'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'invoice')),
  pg_temp.fid(32),
  '17R.2: invoice routes strictly to designated billing recipient'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'receipt')),
  pg_temp.fid(32),
  '17R.2: payment receipt routes strictly to designated billing recipient'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'payment_reminder')),
  pg_temp.fid(32),
  '17R.2: overdue payment reminder routes strictly to designated billing recipient'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'session')),
  pg_temp.fid(33),
  '17R.2: session notice routes strictly to approved operational contact'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'assignment')),
  pg_temp.fid(33),
  '17R.2: assignment notice routes strictly to approved operational contact'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'escalation')),
  pg_temp.fid(34),
  '17R.2: sensitive intervention routes strictly to explicitly authorised sensitive-notice guardian'
);

-- Cross-category denial in communication_allowed
select is(
  private.communication_allowed(pg_temp.fid(22), pg_temp.fid(31), 'email', 'invoice', 'transactional', 'invoice.issued'),
  false,
  '17R.2: academic-only guardian is denied invoice notices'
);
select is(
  private.communication_allowed(pg_temp.fid(22), pg_temp.fid(32), 'email', 'progress_report', 'transactional', 'progress_report.released'),
  false,
  '17R.2: billing-only guardian is denied academic progress reports'
);
select is(
  private.communication_allowed(pg_temp.fid(22), pg_temp.fid(32), 'email', 'session', 'transactional', 'session.reminder'),
  false,
  '17R.2: billing-only guardian is denied session operational notices'
);
select is(
  private.communication_allowed(pg_temp.fid(22), pg_temp.fid(33), 'email', 'invoice', 'transactional', 'invoice.issued'),
  false,
  '17R.2: operational-only guardian is denied invoice notices'
);
select is(
  private.communication_allowed(pg_temp.fid(22), pg_temp.fid(31), 'email', 'escalation', 'transactional', 'learner_risk.escalation'),
  false,
  '17R.2: academic-only guardian is denied sensitive intervention notices'
);

-- Learner B: has academic-only guardian and NO designated billing recipient
select is(
  (select count(*) from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'invoice')),
  0::bigint,
  '17R.2: invoice NEVER falls back to academic-only guardian or minor learner when no billing recipient exists'
);
select is(
  (select count(*) from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'receipt')),
  0::bigint,
  '17R.2: receipt NEVER falls back to academic-only guardian or minor learner when no billing recipient exists'
);
select is(
  (select count(*) from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'payment_reminder')),
  0::bigint,
  '17R.2: overdue reminder NEVER falls back to academic-only guardian when no billing recipient exists'
);
select is(
  (select count(*) from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'escalation')),
  0::bigint,
  '17R.2: sensitive intervention NEVER falls back when no explicitly authorised guardian exists'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'progress_report')),
  pg_temp.fid(35),
  '17R.2: Learner B academic guardian still receives academic progress reports'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'session')),
  pg_temp.fid(35),
  '17R.2: NULL can_receive_operational_notices cleanly inherits can_receive_reports for backward compatibility'
);

-- Learner C: independent learner with 0 guardian links still receives own billing notices
select results_eq(
  $$select recipient_role, recipient_email from private.resolve_communication_recipient(pg_temp.fid(24), 'email', 'invoice')$$,
  $$values ('student'::text, 'rem_student_c@example.test'::text)$$,
  '17R.2: independent learner with zero guardians still receives billing notices'
);
select is(
  (select count(*) from private.resolve_communication_recipient(pg_temp.fid(24), 'email', 'escalation')),
  0::bigint,
  '17R.2: independent learner does not auto-receive sensitive escalation without explicit guardian authorisation'
);

-- Admin view exposes has_billing_recipient accurately AND issuing an invoice for Learner B does NOT leak to academic guardian
set local role authenticated;
select pg_temp.as_user(1);

select results_eq(
  $$select has_authorized_guardian, has_billing_recipient from public.communication_clients where student_id = pg_temp.fid(23)$$,
  $$values (true, false)$$,
  '17R.2: communication_clients flags Learner B as having an authorised guardian but no billing recipient'
);

select lives_ok(
  $$select public.apply_student_invoice_action(
    pg_temp.fid(701),
    'save',
    jsonb_build_object(
      'student_id', pg_temp.fid(23),
      'due_on', (((now() at time zone 'Africa/Johannesburg')::date + 5))::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('description', 'Math lessons', 'quantity', 1, 'unit_price', 450.00))
    )
  )$$,
  '17R.2: create draft invoice for Learner B (no billing recipient)'
);
select lives_ok(
  $$select public.apply_student_invoice_action(
    pg_temp.fid(702),
    'issue',
    jsonb_build_object('id', pg_temp.fid(701), 'revision', 2)
  )$$,
  '17R.2: issue invoice for Learner B'
);
select is(
  (select count(*) from public.communication_messages
   where related_type = 'student_invoice' and related_id = pg_temp.fid(701)),
  0::bigint,
  '17R.2: issuing an invoice for Learner B sends 0 emails to academic-only guardian or learner'
);

-- Revoking is_billing_recipient immediately cancels pending financial notices
select lives_ok(
  $$select public.apply_student_invoice_action(
    pg_temp.fid(703),
    'save',
    jsonb_build_object(
      'student_id', pg_temp.fid(22),
      'due_on', (((now() at time zone 'Africa/Johannesburg')::date + 5))::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('description', 'Term pack', 'quantity', 1, 'unit_price', 600.00))
    )
  )$$,
  '17R.2: create draft invoice for Learner A'
);
select lives_ok(
  $$select public.apply_student_invoice_action(
    pg_temp.fid(704),
    'issue',
    jsonb_build_object('id', pg_temp.fid(703), 'revision', 2)
  )$$,
  '17R.2: issue invoice for Learner A -> queued to Billing Only Guardian'
);
select results_eq(
  $$select guardian_id, recipient_email, status from public.communication_messages
    where related_type = 'student_invoice' and related_id = pg_temp.fid(703) limit 1$$,
  $$values (pg_temp.fid(32), 'p17r-billing-old@example.test'::text, 'queued'::text)$$,
  '17R.2: Learner A invoice queues strictly to designated Billing Only Guardian'
);

reset role;
update public.student_guardians
set is_billing_recipient = false
where student_id = pg_temp.fid(22) and guardian_id = pg_temp.fid(32);

select results_eq(
  $$select status, cancellation_reason from public.communication_messages
    where related_type = 'student_invoice' and related_id = pg_temp.fid(703) limit 1$$,
  $$values ('cancelled'::text, 'guardian_permission_revoked'::text)$$,
  '17R.2: revoking is_billing_recipient immediately cancels pending queued invoice messages'
);

-- Restore billing recipient on Guardian 32 for bounce recovery test below
update public.student_guardians
set is_billing_recipient = true
where student_id = pg_temp.fid(22) and guardian_id = pg_temp.fid(32);

-- ============================================================================
-- 3. Finding 17R.3 — Multiple session reschedules (09:00 -> 11:00 -> 13:00 -> 11:00)
-- ============================================================================
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select * from public.schedule_tutoring_sessions(
    pg_temp.fid(502),
    pg_temp.fid(25),
    jsonb_build_array(pg_temp.fid(40)),
    ((now() at time zone 'Africa/Johannesburg')::date + 7),
    time '09:00', time '10:00', 'online', 'https://meet.example.test/sat',
    'Saturday lesson', '{"frequency":"weekly","interval":1,"count":1}'::jsonb
  )$$,
  '17R.3: schedule Saturday 09:00 lesson'
);

-- Move 1: 09:00 -> 11:00
select lives_ok(
  $$select public.reschedule_tutoring_session(
    (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0'),
    ((now() at time zone 'Africa/Johannesburg')::date + 7),
    time '11:00', time '12:00', 'Moved to 11:00'
  )$$,
  '17R.3: reschedule Saturday lesson 09:00 -> 11:00'
);

select results_eq(
  $$select status, variables_json ->> 'start_time' from public.communication_messages
    where related_type = 'tutoring_session'
      and related_id = (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0')
      and trigger_event = 'session.rescheduled'$$,
  $$values ('queued'::text, '11:00'::text)$$,
  '17R.3: first reschedule queues 11:00 notice'
);

-- Move 2: 11:00 -> 13:00 (must cancel pending 11:00 reschedule notice!)
select lives_ok(
  $$select public.reschedule_tutoring_session(
    (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0'),
    ((now() at time zone 'Africa/Johannesburg')::date + 7),
    time '13:00', time '14:00', 'Moved again to 13:00'
  )$$,
  '17R.3: reschedule Saturday lesson 11:00 -> 13:00'
);

select is(
  (select count(*) from public.communication_messages
   where related_type = 'tutoring_session'
     and related_id = (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0')
     and trigger_event = 'session.rescheduled'
     and variables_json ->> 'start_time' = '11:00'
     and status = 'cancelled'
     and cancellation_reason = 'session_rescheduled'),
  1::bigint,
  '17R.3: second reschedule cancels the superseded pending 11:00 reschedule notice'
);

select results_eq(
  $$select status, variables_json ->> 'start_time' from public.communication_messages
    where related_type = 'tutoring_session'
      and related_id = (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0')
      and trigger_event = 'session.rescheduled'
      and status = 'queued'$$,
  $$values ('queued'::text, '13:00'::text)$$,
  '17R.3: only the latest 13:00 reschedule notice remains queued'
);

-- Pre-dispatch slot-freshness guard: if a stale 11:00 reschedule row is still queued,
-- communication_invalidation_reason + claim_next_communication_message MUST invalidate it!
reset role;
update public.communication_messages
set status = 'cancelled', cancelled_at = now()
where status in ('scheduled', 'queued', 'processing');

insert into public.communication_messages (
  id, organization_id, student_id, guardian_id, recipient_role,
  template_key, template_version, channel, category, message_class, trigger_event,
  recipient_name, recipient_email, subject_snapshot, body_snapshot,
  variables_json, related_type, related_id, idempotency_key,
  status, scheduled_at, next_attempt_at
) values (
  pg_temp.fid(880), pg_temp.fid(90), pg_temp.fid(22), pg_temp.fid(33), 'guardian',
  'session-rescheduled.email', 1, 'email', 'session', 'transactional', 'session.rescheduled',
  'Operational Only Guardian', 'p17r-ops@example.test', 'Stale 11:00 reschedule', 'Stale body',
  jsonb_build_object(
    'session_date', to_char(((now() at time zone 'Africa/Johannesburg')::date + 7), 'DD Mon YYYY'),
    'start_time', '11:00'
  ),
  'tutoring_session',
  (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0'),
  'p17r-rem:stale-reschedule:1100',
  'queued', now() - interval '1 minute', now() - interval '1 minute'
);

select is(
  private.communication_invalidation_reason((select m from public.communication_messages m where m.id = pg_temp.fid(880))),
  'session_rescheduled_superseded',
  '17R.3: communication_invalidation_reason detects stale 11:00 slot against current 13:00 session'
);

select pg_temp.as_service();
set local role service_role;
select count(*) from public.claim_next_communication_message();

reset role;
select results_eq(
  $$select status, cancellation_reason from public.communication_messages where id = pg_temp.fid(880)$$,
  $$values ('cancelled'::text, 'session_rescheduled_superseded'::text)$$,
  '17R.3: worker claim cancels stale 11:00 reschedule message before dispatch'
);

-- Move 3: 13:00 -> 11:00 (moving back to a previously used slot must NOT collide on idempotency_key!)
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select public.reschedule_tutoring_session(
    (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0'),
    ((now() at time zone 'Africa/Johannesburg')::date + 7),
    time '11:00', time '12:00', 'Moved back to 11:00'
  )$$,
  '17R.3: reschedule Saturday lesson back 13:00 -> 11:00 without idempotency collision'
);

select is(
  (select count(*) from public.communication_messages
   where related_type = 'tutoring_session'
     and related_id = (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(502)::text || ':0')
     and trigger_event = 'session.rescheduled'
     and status = 'queued'
     and variables_json ->> 'start_time' = '11:00'),
  1::bigint,
  '17R.3: moving back to 11:00 creates a fresh queued reschedule notice'
);

-- ============================================================================
-- 4. Finding 17R.4 / 17R.2 — Bounce recovery refreshes authorised recipient email
-- ============================================================================
reset role;
update public.communication_messages
set status = 'cancelled', cancelled_at = now()
where status in ('scheduled', 'queued', 'processing');

insert into public.communication_messages (
  id, organization_id, student_id, guardian_id, recipient_role,
  template_key, template_version, channel, category, message_class, trigger_event,
  recipient_name, recipient_email, subject_snapshot, body_snapshot,
  related_type, related_id, idempotency_key,
  status, provider, provider_message_id, sent_at, failed_at, failure_category, last_error,
  scheduled_at, next_attempt_at
) values (
  pg_temp.fid(890), pg_temp.fid(90), pg_temp.fid(22), pg_temp.fid(32), 'guardian',
  'invoice.email', 1, 'email', 'invoice', 'transactional', 'invoice.issued',
  'Billing Only Guardian', 'p17r-billing-old@example.test', 'Invoice recovery test', 'Invoice body',
  'student_invoice', pg_temp.fid(703), 'p17r-rem:bounce-recovery:1',
  'failed', 'resend', 're_bounced_attempt_1', now() - interval '2 minutes', now() - interval '1 minute',
  'recipient_bounce', 'email.bounced',
  now() - interval '3 minutes', now() - interval '3 minutes'
);

-- Operator corrects the bounced billing guardian's email address
update public.guardians
set email = 'p17r-billing-fixed@example.test'
where id = pg_temp.fid(32);

set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select public.retry_communication_message(pg_temp.fid(890), false)$$,
  '17R.4: manual retry succeeds after correcting bounced billing guardian email'
);

select results_eq(
  $$select status, recipient_email, sent_at is null, provider_message_id is null, failure_category is null, manual_retry_count
    from public.communication_messages where id = pg_temp.fid(890)$$,
  $$values ('queued'::text, 'p17r-billing-fixed@example.test'::text, true, true, true, 1)$$,
  '17R.4: retry_communication_message refreshes recipient_email, clears stale sent_at/provider_message_id, and increments manual_retry_count'
);

-- If billing permission is revoked, manual retry MUST fail closed (never bypass via retry)
reset role;
update public.communication_messages
set status = 'failed', failure_category = 'recipient_bounce'
where id = pg_temp.fid(890);

update public.student_guardians
set is_billing_recipient = false
where student_id = pg_temp.fid(22) and guardian_id = pg_temp.fid(32);

set local role authenticated;
select pg_temp.as_user(1);

select throws_ok(
  $$select public.retry_communication_message(pg_temp.fid(890), false)$$,
  '22023',
  'communication_contact_unavailable',
  '17R.2: manual retry fails closed if designated billing recipient permission was revoked'
);

select * from finish();
rollback;
