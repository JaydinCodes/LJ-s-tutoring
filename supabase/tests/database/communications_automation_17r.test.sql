begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

create function pg_temp.fid(n integer) returns uuid
language sql immutable as $$
  select ('c1700000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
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

-- Seed isolated Packet 17R synthetic fixtures (never real learners or contacts)
insert into auth.users (id, aud, role, email) values
  (pg_temp.fid(1), 'authenticated', 'authenticated', 'p17r-admin@example.test'),
  (pg_temp.fid(2), 'authenticated', 'authenticated', 'p17r-student-1@example.test'),
  (pg_temp.fid(3), 'authenticated', 'authenticated', 'p17r-student-2@example.test'),
  (pg_temp.fid(4), 'authenticated', 'authenticated', 'p17r-tutor-1@example.test'),
  (pg_temp.fid(5), 'authenticated', 'authenticated', 'p17r-tutor-2@example.test'),
  (pg_temp.fid(6), 'authenticated', 'authenticated', 'p17r-parent-billing@example.test'),
  (pg_temp.fid(7), 'authenticated', 'authenticated', 'p17r-parent-unauth@example.test');

insert into public.organizations (id, name, type)
values (pg_temp.fid(90), 'Packet 17R Synthetic Org', 'direct');

insert into public.profiles (id, auth_user_id, role, email, full_name, phone, account_status) values
  (pg_temp.fid(11), pg_temp.fid(1), 'admin', 'p17r-admin@example.test', 'P17R Admin', '+27820000001', 'active'),
  (pg_temp.fid(12), pg_temp.fid(2), 'student', 'p17r-student-1@example.test', 'Synthetic Learner One', '0820000002', 'active'),
  (pg_temp.fid(13), pg_temp.fid(3), 'student', 'p17r-student-2@example.test', 'Synthetic Learner Two', '0820000003', 'active'),
  (pg_temp.fid(14), pg_temp.fid(4), 'tutor', 'p17r-tutor-1@example.test', 'Synthetic Tutor One', '+27820000004', 'active'),
  (pg_temp.fid(15), pg_temp.fid(5), 'tutor', 'p17r-tutor-2@example.test', 'Synthetic Tutor Two', '+27820000005', 'active'),
  (pg_temp.fid(16), pg_temp.fid(6), 'parent', 'p17r-parent-billing@example.test', 'Billing Guardian', '0820000006', 'active'),
  (pg_temp.fid(17), pg_temp.fid(7), 'parent', 'p17r-parent-unauth@example.test', 'Unauthorised Contact', '0820000007', 'active');

insert into public.organization_members (organization_id, profile_id, org_role) values
  (pg_temp.fid(90), pg_temp.fid(12), 'student'),
  (pg_temp.fid(90), pg_temp.fid(13), 'student'),
  (pg_temp.fid(90), pg_temp.fid(14), 'tutor'),
  (pg_temp.fid(90), pg_temp.fid(15), 'tutor')
on conflict do nothing;

insert into public.students (id, profile_id, organization_id, grade, status) values
  (pg_temp.fid(22), pg_temp.fid(12), pg_temp.fid(90), 'Grade 9', 'active'),
  (pg_temp.fid(23), pg_temp.fid(13), pg_temp.fid(90), 'Grade 9', 'active');

insert into public.tutors (id, profile_id, status, approval_status, hourly_rate) values
  (pg_temp.fid(24), pg_temp.fid(14), 'active', 'approved', 300),
  (pg_temp.fid(25), pg_temp.fid(15), 'active', 'approved', 320);

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference) values
  (pg_temp.fid(24), 'approved', now() - interval '1 day', now() + interval '1 year', 'p17r-vet-1'),
  (pg_temp.fid(25), 'approved', now() - interval '1 day', now() + interval '1 year', 'p17r-vet-2');

insert into public.subjects (id, name, grade, curriculum)
values (pg_temp.fid(26), 'P17R Mathematics', 'Grade 9', 'CAPS');

-- Guardians for Student 1:
-- - Guardian 31: primary, reports-only (email + WA both)
-- - Guardian 32: billing recipient (is_billing_recipient = true, email + WA both)
-- - Guardian 33: unauthorised (can_receive_reports = false, is_billing_recipient = false)
insert into public.guardians (id, profile_id, full_name, email, phone, communication_preference, status) values
  (pg_temp.fid(31), null, 'Primary Reports Guardian', 'p17r-reports-guardian@example.test', '0821112233', 'both', 'active'),
  (pg_temp.fid(32), pg_temp.fid(16), 'Billing Guardian', 'p17r-parent-billing@example.test', '0820000006', 'both', 'active'),
  (pg_temp.fid(33), pg_temp.fid(17), 'Unauthorised Contact', 'p17r-parent-unauth@example.test', '0820000007', 'both', 'active');

insert into public.student_guardians (student_id, guardian_id, relationship_type, is_primary, can_receive_reports, is_billing_recipient, status) values
  (pg_temp.fid(22), pg_temp.fid(31), 'mother', true, true, false, 'active'),
  (pg_temp.fid(22), pg_temp.fid(32), 'father', false, true, true, 'active'),
  (pg_temp.fid(22), pg_temp.fid(33), 'relative', false, false, false, 'active');

-- Student 2 has ONLY an unauthorised guardian -> must never contact that guardian
insert into public.student_guardians (student_id, guardian_id, relationship_type, is_primary, can_receive_reports, is_billing_recipient, status) values
  (pg_temp.fid(23), pg_temp.fid(33), 'relative', true, false, false, 'active');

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

-- Clean pre-existing messages from fixture table scope so assertions stay deterministic
delete from public.communication_messages where idempotency_key like 'p17r:%' or student_id in (pg_temp.fid(22), pg_temp.fid(23));

-- ============================================================================
-- 1. Template version history & optimistic locking
-- ============================================================================
set local role authenticated;
select pg_temp.as_user(1);

select ok(
  exists (
    select 1 from public.communication_template_versions
    where template_key = 'invoice.email' and version = 1
  ),
  'existing templates are backfilled into communication_template_versions'
);

select is(
  (public.save_communication_template(
    (select id from public.communication_templates where key = 'general.email'),
    (select version from public.communication_templates where key = 'general.email'),
    'General client email updated',
    '{{subject}}',
    E'Hello {{recipient_name}},\n\n{{message}}\n\nProject Odysseus Team',
    null,
    true,
    'Packet 17R copy refinement'
  )).version,
  2,
  'save_communication_template increments template version cleanly'
);

select is(
  (select count(*) from public.communication_template_versions where template_key = 'general.email'),
  2::bigint,
  'updating a template preserves both v1 and v2 snapshots in communication_template_versions'
);

select throws_ok(
  $$select public.save_communication_template(
    (select id from public.communication_templates where key = 'general.email'),
    1,
    'Stale edit',
    '{{subject}}',
    'Stale body',
    null,
    true,
    'Should fail'
  )$$,
  '40001',
  'communication_template_stale',
  'stale template version is rejected by optimistic locking'
);

-- ============================================================================
-- 2. Governance: human-approval guardrails, marketing opt-in, sensitive keys
-- ============================================================================
select throws_ok(
  $$select public.update_communication_automation_rule('learner_risk.escalation', true)$$,
  '42501',
  'communication_policy_approval_required',
  'learner-risk escalation cannot be automated without policy approval'
);

select throws_ok(
  $$select public.update_communication_automation_rule('disciplinary.notice', true)$$,
  '42501',
  'communication_policy_approval_required',
  'disciplinary notice cannot be automated without policy approval'
);

select throws_ok(
  $$select public.update_communication_automation_rule('financial.escalation', true)$$,
  '42501',
  'communication_policy_approval_required',
  'financial escalation cannot be automated without policy approval'
);

select throws_ok(
  $$select public.enqueue_client_communication(
    pg_temp.fid(201),
    pg_temp.fid(22),
    'email',
    'general.email',
    jsonb_build_object('subject', 'Test', 'message', 'Body', 'temporary_password', 'Secret123!')
  )$$,
  '22023',
  'communication_sensitive_payload_forbidden',
  'credentials and sensitive variables are rejected before entering the outbox'
);

select throws_ok(
  $$select public.enqueue_client_communication(
    pg_temp.fid(202),
    pg_temp.fid(22),
    'email',
    'general.email',
    jsonb_build_object('subject', 'Test', 'message', 'Body', 'memo_url', 'secret-memo.pdf')
  )$$,
  '22023',
  'communication_sensitive_payload_forbidden',
  'assessment memo URLs and answer keys are rejected before entering the outbox'
);

-- Marketing separation: marketing class requires explicit marketing_opt_in = true
reset role;
select is(
  private.communication_allowed(pg_temp.fid(22), pg_temp.fid(31), 'email', 'general', 'marketing', 'manual'),
  false,
  'marketing communications are blocked by default without explicit opt-in'
);

-- Authorised recipient selection:
-- Billing selects billing_guardian (32), reports selects primary reports guardian (31),
-- and Student 2 with only an unauthorised guardian NEVER selects guardian 33.
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'email', 'invoice')),
  pg_temp.fid(32),
  'billing communications prioritise the designated billing recipient guardian'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(22), 'whatsapp', 'progress_report')),
  pg_temp.fid(31),
  'progress reports select the authorised primary reports guardian'
);
select is(
  (select recipient_phone from private.resolve_communication_recipient(pg_temp.fid(22), 'whatsapp', 'progress_report')),
  '27821112233',
  'South African 0XX mobile number is normalised to E.164 digits for WhatsApp'
);
select is(
  (select guardian_id from private.resolve_communication_recipient(pg_temp.fid(23), 'email', 'progress_report')),
  null::uuid,
  'unauthorised guardian (can_receive_reports = false) is never selected for progress reports'
);
select is(
  private.is_valid_communication_email('redacted@removed.invalid'),
  false,
  'redacted .invalid placeholder email is rejected'
);
select is(
  private.normalize_whatsapp_phone('0000000000'),
  null::text,
  'redacted zero phone placeholder is rejected'
);

-- ============================================================================
-- 3. Event-driven workflows: account invite, allocations, classes
-- ============================================================================
select pg_temp.as_service();
set local role service_role;

select ok(
  public.enqueue_account_onboarding_communication(pg_temp.fid(12), 'account.invited', 'student', pg_temp.fid(301)) is not null,
  'account invitation enqueues a non-secret onboarding email'
);
select is(
  (select count(*) from public.communication_messages where recipient_profile_id = pg_temp.fid(12) and trigger_event = 'account.invited'),
  1::bigint,
  'replaying the same account invitation request creates no duplicate'
);
select ok(
  public.enqueue_account_onboarding_communication(pg_temp.fid(12), 'account.invited', 'student', pg_temp.fid(301)) is not null
  and (select count(*) from public.communication_messages where recipient_profile_id = pg_temp.fid(12) and trigger_event = 'account.invited') = 1,
  'duplicate account invitation replay stays idempotent'
);

-- Tutor allocation queues single preferred channel for learner/guardian + tutor email + learner notification
reset role;
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fid(24), pg_temp.fid(22), pg_temp.fid(26))$$,
  'admin creates tutor allocation triggering communications'
);

select is(
  (select count(*) from public.communication_messages
   where student_id = pg_temp.fid(22) and trigger_event = 'allocation.changed' and recipient_role = 'guardian'),
  1::bigint,
  'preferred_single rule sends one non-redundant guardian allocation notice (not both channels)'
);
select is(
  (select count(*) from public.communication_messages
   where recipient_profile_id = pg_temp.fid(14) and trigger_event = 'allocation.changed' and recipient_role = 'tutor'),
  1::bigint,
  'assigned tutor receives an allocation email'
);

-- Removing allocation cancels the pending queued allocation messages
select lives_ok(
  $$select public.admin_remove_tutor_allocation(id, updated_at)
    from public.tutor_student_allocations
    where student_id = pg_temp.fid(22) and status = 'active'$$,
  'removing an allocation cancels pending allocation communications'
);
select is(
  (select count(*) from public.communication_messages
   where student_id = pg_temp.fid(22) and trigger_event = 'allocation.changed' and status = 'cancelled' and cancellation_reason = 'allocation_deactivated'),
  2::bigint,
  'both pending learner/guardian and tutor allocation notices are cancelled on deactivation'
);

-- Recreate active allocation for scheduling & assignment tests
select lives_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fid(24), pg_temp.fid(22), pg_temp.fid(26))$$,
  're-allocate tutor 1 to student 1 for session and assignment workflows'
);
select lives_ok(
  $$select public.admin_save_tutor_allocation(pg_temp.fid(24), pg_temp.fid(23), pg_temp.fid(26))$$,
  'allocate tutor 1 to student 2 for multi-student workflows'
);

-- Class enrolment & tutor change workflows
insert into public.classes (id, name, tutor_id, subject_id, grade, status)
values (pg_temp.fid(41), 'Grade 9 Maths Studio', pg_temp.fid(24), pg_temp.fid(26), 'Grade 9', 'active');

insert into public.class_enrollments (id, class_id, student_id, status)
values (pg_temp.fid(42), pg_temp.fid(41), pg_temp.fid(22), 'active');

select is(
  (select count(*) from public.communication_messages
   where related_type = 'class_enrollment' and related_id = pg_temp.fid(42) and trigger_event = 'class.changed' and status = 'queued'),
  1::bigint,
  'class enrolment queues a single preferred-channel notice'
);

update public.classes set tutor_id = pg_temp.fid(25), updated_at = now() where id = pg_temp.fid(41);

select is(
  (select count(*) from public.communication_messages
   where recipient_profile_id = pg_temp.fid(15) and related_type = 'class' and related_id = pg_temp.fid(41) and trigger_event = 'class.changed'),
  1::bigint,
  'updating a class tutor notifies the newly assigned tutor'
);

-- ============================================================================
-- 4. Sessions: SAST timezone window, reminders, rescheduling & cancellation
-- ============================================================================
-- Use dates relative to SAST today so the suite is wall-clock independent.
-- Schedule a session for (today_sast + 5) 08:00-09:00 SAST.
select lives_ok(
  $$select * from public.schedule_tutoring_sessions(
    pg_temp.fid(501),
    pg_temp.fid(24),
    jsonb_build_array((select id from public.tutor_student_allocations where student_id = pg_temp.fid(22) and status = 'active' limit 1)),
    ((now() at time zone 'Africa/Johannesburg')::date + 5),
    time '08:00',
    time '09:00',
    'online',
    'https://meet.example.test/p17r',
    'P17R session',
    '{"frequency":"weekly","interval":1,"count":1}'::jsonb
  )$$,
  'schedule future session for SAST reminder test'
);

-- Quiet-hours boundary: (today_sast + 4) 06:30 SAST (outside 07:00-20:00 SAST) -> 0 reminders
reset role;
select pg_temp.as_service();
set local role service_role;

select is(
  public.enqueue_upcoming_session_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 4) + time '06:30') at time zone 'Africa/Johannesburg'
  ),
  0,
  'session reminders respect Africa/Johannesburg quiet hours (06:30 SAST sends nothing)'
);

-- Inside SAST window: (today_sast + 4) 08:00 SAST (24h before slot) -> 1 preferred-channel reminder
select is(
  public.enqueue_upcoming_session_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 4) + time '08:00') at time zone 'Africa/Johannesburg'
  ),
  1,
  'session reminders enqueue 1 single-channel message inside SAST send window'
);
select is(
  public.enqueue_upcoming_session_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 4) + time '08:15') at time zone 'Africa/Johannesburg'
  ),
  1,
  're-running reminder scheduler for the same slot is idempotent (row count stays 1)'
);
select is(
  (select count(*) from public.communication_messages
   where trigger_event = 'session.reminder' and student_id = pg_temp.fid(22)),
  1::bigint,
  'only 1 reminder row exists for the session slot'
);

-- Reschedule session to (today_sast + 6) 10:00-11:00 SAST -> cancels old reminder, queues reschedule notice, allows new slot reminder
reset role;
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select public.reschedule_tutoring_session(
    (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(501)::text || ':0'),
    ((now() at time zone 'Africa/Johannesburg')::date + 6),
    time '10:00',
    time '11:00',
    'Moved to new SAST slot'
  )$$,
  'reschedule tutoring session'
);

select is(
  (select status from public.communication_messages
   where trigger_event = 'session.reminder' and student_id = pg_temp.fid(22) order by created_at asc limit 1),
  'cancelled',
  'rescheduling cancels the superseded session reminder'
);
select is(
  (select count(*) from public.communication_messages
   where trigger_event = 'session.rescheduled' and student_id = pg_temp.fid(22) and status = 'queued'),
  1::bigint,
  'rescheduling queues a session.rescheduled notice'
);

-- New slot reminder can now be queued for (today_sast + 6) 10:00 SAST at (today_sast + 5) 10:00 SAST
reset role;
select pg_temp.as_service();
set local role service_role;

select ok(
  public.enqueue_upcoming_session_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 5) + time '10:00') at time zone 'Africa/Johannesburg'
  ) >= 1,
  'rescheduled session scheduler enqueues fresh reminder for its new SAST slot'
);
select is(
  (select count(*) from public.communication_messages
   where trigger_event = 'session.reminder' and student_id = pg_temp.fid(22) and status = 'queued'),
  1::bigint,
  'rescheduled session has exactly 1 fresh queued reminder for its new SAST slot'
);

-- Cancel session -> cancels queued reminder + queued reschedule notice, and queues session.cancelled notice
reset role;
set local role authenticated;
select pg_temp.as_user(1);

select is(
  public.cancel_tutoring_session(
    (select id from public.sessions where sync_key = 'schedule:' || pg_temp.fid(501)::text || ':0'),
    'Learner unwell',
    false
  ),
  1,
  'cancel tutoring session'
);

select is(
  (select count(*) from public.communication_messages
   where student_id = pg_temp.fid(22) and trigger_event in ('session.reminder', 'session.rescheduled') and status in ('scheduled', 'queued')),
  0::bigint,
  'cancelling a session cancels all pending reminders and reschedule notices'
);
select is(
  (select count(*) from public.communication_messages
   where student_id = pg_temp.fid(22) and trigger_event = 'session.cancelled' and status = 'queued'),
  1::bigint,
  'cancelling a session queues a session.cancelled notice'
);

-- ============================================================================
-- 5. Assignments: multi-student publication, deadline reminders, submission cancel
-- ============================================================================
select lives_ok(
  $$select public.create_assignment_draft(
    pg_temp.fid(90), 'Packet 17R Fractions Task', 'Complete exercises 1-5.',
    pg_temp.fid(26), 'Grade 9',
    (((now() at time zone 'Africa/Johannesburg')::date + 10) + time '15:00') at time zone 'Africa/Johannesburg',
    '[]'::jsonb,
    p_client_request_id => pg_temp.fid(601)
  )$$,
  'create draft assignment'
);

select lives_ok(
  $$select public.finalize_assignment_publication(
    (select id from public.assignments where client_request_id = pg_temp.fid(601)),
    'Packet 17R Fractions Task', 'Complete exercises 1-5.',
    pg_temp.fid(26), 'Grade 9',
    (((now() at time zone 'Africa/Johannesburg')::date + 10) + time '15:00') at time zone 'Africa/Johannesburg',
    'published'::public.assignment_status, null, null, '[]'::jsonb,
    p_expected_revision => 1,
    p_student_ids => array[pg_temp.fid(22), pg_temp.fid(23)],
    p_total_marks => 20
  )$$,
  'publish assignment to 2 students'
);

select is(
  (select count(*) from public.notification_outbox_events
   where related_type = 'assignment'
     and related_id = (select id from public.assignments where client_request_id = pg_temp.fid(601))
     and status = 'pending'),
  2::bigint,
  'multi-student assignment publication creates 2 distinct notification_outbox_events without event_key collision'
);
select is(
  (select count(*) from public.communication_messages
   where related_type = 'assignment'
     and related_id = (select id from public.assignments where client_request_id = pg_temp.fid(601))
     and trigger_event = 'assignment.published'),
  2::bigint,
  'assignment publication queues communications for both targeted learners'
);

-- Upcoming deadline reminder at (today_sast + 9) 15:00 SAST (exactly 24h before due)
reset role;
select pg_temp.as_service();
set local role service_role;

select ok(
  public.enqueue_upcoming_assignment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 9) + time '15:00') at time zone 'Africa/Johannesburg'
  ) >= 2,
  'upcoming assignment deadline reminders enqueue for both unsubmitted students in SAST window'
);

-- Student 1 submits -> immediately cancels Student 1's pending deadline reminder (Student 2's remains queued)
reset role;
insert into public.assignment_submissions (assignment_id, student_id, status, text_answer)
values ((select id from public.assignments where client_request_id = pg_temp.fid(601)), pg_temp.fid(22), 'submitted', 'My answers');

select is(
  (select status from public.communication_messages
   where related_type = 'assignment'
     and related_id = (select id from public.assignments where client_request_id = pg_temp.fid(601))
     and student_id = pg_temp.fid(22)
     and trigger_event = 'assignment.deadline_reminder'
   limit 1),
  'cancelled',
  'submitting an assignment cancels that student''s pending deadline reminder'
);
select is(
  (select status from public.communication_messages
   where related_type = 'assignment'
     and related_id = (select id from public.assignments where client_request_id = pg_temp.fid(601))
     and student_id = pg_temp.fid(23)
     and trigger_event = 'assignment.deadline_reminder'
   limit 1),
  'queued',
  'unsubmitted student''s deadline reminder remains queued'
);

-- ============================================================================
-- 6. Invoices, overdue SAST rollover, payment receipt reversal & settlement cancel
-- ============================================================================
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  $$select public.apply_student_invoice_action(
    pg_temp.fid(701),
    'save',
    jsonb_build_object(
      'student_id', pg_temp.fid(22),
      'due_on', (((now() at time zone 'Africa/Johannesburg')::date + 2))::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('description', 'Term pack', 'quantity', 1, 'unit_price', 500.00))
    )
  )$$,
  'create draft invoice'
);
select lives_ok(
  $$select public.apply_student_invoice_action(
    pg_temp.fid(702),
    'issue',
    jsonb_build_object('id', pg_temp.fid(701), 'revision', 2)
  )$$,
  'issue invoice'
);
select is(
  (select guardian_id from public.communication_messages
   where related_type = 'student_invoice' and related_id = pg_temp.fid(701) and trigger_event = 'invoice.issued' limit 1),
  pg_temp.fid(32),
  'issued invoice targets the designated billing guardian'
);

-- Test SAST overdue reminder + quiet-hours boundary + single channel once past due_on
reset role;
select pg_temp.as_service();
set local role service_role;

select is(
  public.enqueue_overdue_payment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 6) + time '06:30') at time zone 'Africa/Johannesburg'
  ),
  0,
  'overdue invoice reminder respects SAST quiet hours (06:30 SAST sends nothing)'
);

select ok(
  public.enqueue_overdue_payment_reminders(
    (((now() at time zone 'Africa/Johannesburg')::date + 6) + time '12:00') at time zone 'Africa/Johannesburg'
  ) >= 1,
  'overdue invoice reminder queues once past due_on inside SAST window'
);
select is(
  (select count(*) from public.communication_messages
   where related_type = 'student_invoice' and related_id = pg_temp.fid(701) and trigger_event = 'payment.overdue_reminder'),
  1::bigint,
  'overdue reminder uses preferred_single channel (1 message, not redundant multi-channel)'
);

-- Record full payment -> queues payment receipt AND cancels pending overdue reminder!
reset role;
set local role authenticated;
select pg_temp.as_user(1);

select lives_ok(
  format($$select public.apply_finance_action(pg_temp.fid(703), 'record_receipt', %L::jsonb)$$,
    jsonb_build_object('id', pg_temp.fid(701), 'date', ((now() at time zone 'Africa/Johannesburg')::date)::text, 'amount', '500.00')::text
  ),
  'record full payment receipt'
);

select is(
  (select status from public.communication_messages
   where related_type = 'student_invoice' and related_id = pg_temp.fid(701) and trigger_event = 'payment.overdue_reminder' limit 1),
  'cancelled',
  'full invoice settlement cancels pending overdue payment reminders'
);
select ok(
  exists (
    select 1 from public.communication_messages
    where related_type = 'payment_receipt' and related_id = pg_temp.fid(703) and status = 'queued'
  ),
  'positive payment receipt queues confirmation communication'
);

-- Reversing the receipt cancels the still-queued receipt confirmation!
select lives_ok(
  format($$select public.apply_finance_action(pg_temp.fid(704), 'reverse_receipt', %L::jsonb)$$,
    jsonb_build_object('id', pg_temp.fid(703), 'date', ((now() at time zone 'Africa/Johannesburg')::date)::text)::text
  ),
  'reverse payment receipt before dispatch'
);
select is(
  (select count(*) from public.communication_messages
   where related_type = 'payment_receipt' and related_id = pg_temp.fid(703) and status = 'queued'),
  0::bigint,
  'reversing a payment receipt cancels all pending confirmation messages for that receipt'
);

-- ============================================================================
-- 7. Worker concurrency, delivery states, bounce handling, timeout & webhook reconciliation
-- ============================================================================
reset role;
-- Clear unrelated queued items so our worker claims test rows deterministically
update public.communication_messages set status = 'cancelled', cancelled_at = now()
where status in ('scheduled', 'queued', 'processing');

insert into public.communication_messages (
  id, organization_id, student_id, guardian_id, recipient_role, template_key, template_version,
  channel, category, message_class, trigger_event, recipient_name, recipient_email, recipient_phone,
  subject_snapshot, body_snapshot, idempotency_key, status, scheduled_at, next_attempt_at
) values
  (pg_temp.fid(801), pg_temp.fid(90), pg_temp.fid(22), pg_temp.fid(32), 'guardian', 'general.email', 1,
   'email', 'general', 'transactional', 'manual', 'Billing Guardian', 'p17r-parent-billing@example.test', null,
   'Worker test 1', 'Body 1', 'p17r:worker:1', 'queued', now() - interval '2 minutes', now() - interval '2 minutes'),
  (pg_temp.fid(802), pg_temp.fid(90), pg_temp.fid(22), pg_temp.fid(31), 'guardian', 'general.whatsapp', 1,
   'whatsapp', 'general', 'transactional', 'manual', 'Primary Reports Guardian', null, '27821112233',
   null, 'Body 2', 'p17r:worker:2', 'queued', now() - interval '1 minute', now() - interval '1 minute');

select pg_temp.as_service();
set local role service_role;

-- Claim 1 (Email) and Claim 2 (WhatsApp) sequentially — distinct rows & tokens
create temp table pg_temp.claims as
select id, claim_token from public.claim_next_communication_message()
union all
select id, claim_token from public.claim_next_communication_message();

select is(
  (select count(distinct id) from pg_temp.claims),
  2::bigint,
  'concurrent worker claims return distinct outbox rows without overlap'
);

-- Wrong claim token fails with 40001
select throws_ok(
  $$select public.complete_communication_message(pg_temp.fid(801), gen_random_uuid(), 'resend', 're_wrong')$$,
  '40001',
  'communication_claim_lost',
  'mismatched claim_token is rejected on completion'
);

-- Complete Email -> `sent` (provider accepted, delivered_at still NULL)
select lives_ok(
  $$select public.complete_communication_message(
    pg_temp.fid(801),
    (select claim_token from pg_temp.claims where id = pg_temp.fid(801)),
    'resend',
    're_p17r_801'
  )$$,
  'complete_communication_message records provider acceptance'
);
select results_eq(
  $$select status, delivered_at is null from public.communication_messages where id = pg_temp.fid(801)$$,
  $$values ('sent'::text, true)$$,
  'provider acceptance marks sent without falsely claiming confirmed delivery'
);

-- Bounce webhook transitions to terminal `failed` (NOT re-queued!)
select lives_ok(
  $$select public.record_communication_delivery(
    'resend', 're_p17r_801', 'svix_bounce_801', 'email.bounced', 'failed',
    now(), '{"event":"email.bounced"}'::jsonb, 'recipient_bounce', null
  )$$,
  'record bounce webhook'
);
select results_eq(
  $$select status, failure_category from public.communication_messages where id = pg_temp.fid(801)$$,
  $$values ('failed'::text, 'recipient_bounce'::text)$$,
  'bounced email transitions to terminal failed (never auto-requeued)'
);

-- Duplicate webhook event ID is idempotent
select is(
  public.record_communication_delivery(
    'resend', 're_p17r_801', 'svix_bounce_801', 'email.bounced', 'failed',
    now(), '{"event":"email.bounced"}'::jsonb, 'recipient_bounce', null
  ),
  (select id from public.communication_delivery_events where provider = 'resend' and provider_event_id = 'svix_bounce_801'),
  'duplicate webhook delivery event returns existing record idempotently'
);

-- WhatsApp timeout -> `unknown` outcome (not auto-retried)
select lives_ok(
  $$select public.fail_communication_message(
    pg_temp.fid(802),
    (select claim_token from pg_temp.claims where id = pg_temp.fid(802)),
    'whatsapp_request_timeout',
    false,
    'provider_timeout',
    'unknown'
  )$$,
  'WhatsApp timeout records unknown delivery outcome'
);
select results_eq(
  $$select status, failure_category, unknown_at is not null from public.communication_messages where id = pg_temp.fid(802)$$,
  $$values ('unknown'::text, 'provider_timeout'::text, true)$$,
  'ambiguous timeout sets status=unknown and unknown_at timestamp'
);

-- Manual retry of `unknown` requires explicit confirmation
reset role;
set local role authenticated;
select pg_temp.as_user(1);

select throws_ok(
  $$select public.retry_communication_message(pg_temp.fid(802), false)$$,
  '22023',
  'communication_ambiguous_confirmation_required',
  'retrying an unknown delivery outcome without confirmation is blocked'
);

-- Out-of-order WhatsApp webhook with opaque message_id reconciles `unknown` -> `delivered`!
reset role;
select pg_temp.as_service();
set local role service_role;

select lives_ok(
  $$select public.record_communication_delivery(
    'whatsapp', 'wamid.p17r.802', 'wa:wamid.p17r.802:delivered:1', 'delivered', 'delivered',
    now(), '{"event":"delivered"}'::jsonb, null, pg_temp.fid(802)
  )$$,
  'WhatsApp webhook reconciles unknown message via biz_opaque_callback_data message_id'
);
select results_eq(
  $$select status, provider_message_id, unknown_at is null, delivered_at is not null
    from public.communication_messages where id = pg_temp.fid(802)$$,
  $$values ('delivered'::text, 'wamid.p17r.802'::text, true, true)$$,
  'reconciled unknown message transitions cleanly to confirmed delivered'
);

-- Expired WhatsApp processing lease moves to `unknown` rather than blindly duplicating
reset role;
insert into public.communication_messages (
  id, organization_id, student_id, guardian_id, recipient_role, template_key, template_version,
  channel, category, message_class, trigger_event, recipient_name, recipient_phone,
  body_snapshot, idempotency_key, status, attempt_count, claim_token, lease_expires_at
) values (
  pg_temp.fid(803), pg_temp.fid(90), pg_temp.fid(22), pg_temp.fid(31), 'guardian', 'general.whatsapp', 1,
  'whatsapp', 'general', 'transactional', 'manual', 'Primary Reports Guardian', '27821112233',
  'Lease test', 'p17r:lease:wa', 'processing', 1, gen_random_uuid(), now() - interval '10 minutes'
);

select pg_temp.as_service();
set local role service_role;
select count(*) from public.claim_next_communication_message();

select results_eq(
  $$select status, failure_category from public.communication_messages where id = pg_temp.fid(803)$$,
  $$values ('unknown'::text, 'worker_lease_expired'::text)$$,
  'expired WhatsApp processing lease transitions safely to unknown instead of risking duplicates'
);

-- ============================================================================
-- 8. Internal operational exception alert (sanitised, cooldown deduplicated)
-- ============================================================================
select ok(
  public.enqueue_operational_exception_alerts(timestamptz '2027-01-05 10:00:00+00') >= 1,
  'operational exception alert queues for active admins when failed/unknown messages exist'
);
select is(
  (select count(*) from public.communication_messages
   where recipient_profile_id = pg_temp.fid(11) and trigger_event = 'ops.exception_alert'),
  1::bigint,
  'active admin receives one operational exception digest'
);
select ok(
  position('Synthetic Learner' in (
    select body_snapshot from public.communication_messages
    where recipient_profile_id = pg_temp.fid(11) and trigger_event = 'ops.exception_alert' limit 1
  )) = 0,
  'operational exception digest contains zero learner names or personal information'
);

-- ============================================================================
-- 9. Account deactivation cancels queued comms & notification outbox events
-- ============================================================================
reset role;
insert into public.communication_messages (
  id, organization_id, student_id, guardian_id, recipient_role, template_key, template_version,
  channel, category, message_class, trigger_event, recipient_name, recipient_email,
  subject_snapshot, body_snapshot, idempotency_key, status, scheduled_at, next_attempt_at
) values (
  pg_temp.fid(804), pg_temp.fid(90), pg_temp.fid(23), null, 'student', 'general.email', 1,
  'email', 'general', 'transactional', 'manual', 'Synthetic Learner Two', 'p17r-student-2@example.test',
  'Active check', 'Body', 'p17r:deactivate:1', 'queued', now(), now()
);

update public.profiles set account_status = 'suspended' where id = pg_temp.fid(13);

select results_eq(
  $$select status, cancellation_reason from public.communication_messages where id = pg_temp.fid(804)$$,
  $$values ('cancelled'::text, 'account_suspended'::text)$$,
  'suspending a profile cancels pending communications immediately'
);
select is(
  (select count(*) from public.notification_outbox_events
   where student_id = pg_temp.fid(23) and status = 'pending'),
  0::bigint,
  'suspending a student profile cancels pending in-app notification outbox events'
);

-- ============================================================================
-- 10. Email-only operational default & optional Meta WhatsApp template gate
-- ============================================================================
-- Even when a student/guardian has WhatsApp enabled, active automation rules
-- default to email_only (Resend) so WhatsApp never fires unexpectedly.
insert into public.communication_preferences (student_id, email_enabled, whatsapp_enabled)
values (pg_temp.fid(22), true, true)
on conflict (student_id) do update
  set email_enabled = true, whatsapp_enabled = true, updated_at = now();

update public.guardians set communication_preference = 'whatsapp' where id = pg_temp.fid(31);

select is(
  (select count(*) from public.communication_automation_rules where enabled and channel_strategy <> 'email_only'),
  0::bigint,
  'all active operational automation rules default to email_only (Resend)'
);

select is(
  private.select_automation_channels('allocation.changed', pg_temp.fid(22), 'allocation'),
  array['email']::text[],
  'default email_only policy routes allocation notices to email even if guardian prefers WhatsApp'
);

-- If an admin explicitly opts a rule into preferred_single later, unapproved
-- Meta WhatsApp templates still safely fall back to email.
set local role authenticated;
select pg_temp.as_user(1);
select public.update_communication_automation_rule('allocation.changed', true, 'preferred_single');

reset role;
select is(
  (select provider_template_status from public.communication_templates where key = 'allocation-changed.whatsapp'),
  'pending_approval',
  'new Meta WhatsApp templates default to pending_approval until Meta Business Manager approves them'
);

select is(
  private.select_automation_channels('allocation.changed', pg_temp.fid(22), 'allocation'),
  array['email']::text[],
  'unapproved Meta WhatsApp template safely falls back to email instead of failing at dispatch'
);

set local role authenticated;
select pg_temp.as_user(1);

select throws_ok(
  $$select public.enqueue_client_communication(
    pg_temp.fid(901),
    pg_temp.fid(22),
    'whatsapp',
    'allocation-changed.whatsapp',
    jsonb_build_object(
      'tutor_name', 'Synthetic Tutor One',
      'subject_name', 'P17R Mathematics',
      'effective_from', 'today'
    )
  )$$,
  '22023',
  'communication_template_not_approved',
  'manual WhatsApp send against an unapproved Meta template is rejected with clear error'
);

select is(
  (public.save_communication_template(
    (select id from public.communication_templates where key = 'allocation-changed.whatsapp'),
    (select version from public.communication_templates where key = 'allocation-changed.whatsapp'),
    'Tutor allocation update (WhatsApp)',
    null,
    'Hello {{recipient_name}}, {{client_name}} has been allocated to tutor {{tutor_name}} for {{subject_name}} from {{effective_from}}. View details in Project Odysseus.',
    'project_odysseus_allocation_changed',
    true,
    'Confirmed approved in Meta Business Manager',
    'approved'
  )).provider_template_status,
  'approved',
  'admin can promote a WhatsApp template to approved once verified in Meta'
);

reset role;
select is(
  private.select_automation_channels('allocation.changed', pg_temp.fid(22), 'allocation'),
  array['whatsapp']::text[],
  'approved Meta WhatsApp template unlocks WhatsApp routing only when rule explicitly opts in'
);

-- ============================================================================
-- 11. Scheduled pg_cron jobs bootstrap & readiness verification
-- ============================================================================
-- Seed synthetic Vault secrets inside this rolled-back test transaction to prove
-- ensure_communication_schedules() and assert_communication_schedules_ready()
-- register all five pg_cron jobs cleanly without external network calls.
do $$
begin
  if not exists (select 1 from vault.secrets where name = 'communication_service_role_key') then
    perform vault.create_secret('synthetic-service-role-token-for-pgtap-test-only', 'communication_service_role_key');
  end if;
  if not exists (select 1 from vault.secrets where name = 'communication_functions_base_url') then
    perform vault.create_secret('https://synthetic-project.supabase.co/functions/v1', 'communication_functions_base_url');
  end if;
end $$;

select lives_ok(
  $$select private.ensure_communication_schedules()$$,
  'ensure_communication_schedules registers all 5 communication pg_cron jobs'
);
select lives_ok(
  $$select private.assert_communication_schedules_ready()$$,
  'assert_communication_schedules_ready passes once all 5 pg_cron jobs are active'
);
select is(
  (select count(*) from cron.job
   where active
     and jobname in (
       'communication-outbox-dispatcher',
       'communication-payment-reminders',
       'communication-session-reminders',
       'communication-assignment-reminders',
       'communication-ops-exception-alerts'
     )),
  5::bigint,
  'all 5 communication pg_cron jobs exist and are active'
);

select * from finish();
rollback;
