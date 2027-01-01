begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

-- Isolate the missing-issuer case even when the disposable stack has been used
-- for browser testing. The fixture transaction restores the previous setting.
delete from public.invoice_issuer_settings;

insert into auth.users (id, aud, role, email) values
  ('f2020000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'inv-admin@example.test'),
  ('f2020000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'inv-learner@example.test'),
  ('f2020000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'inv-tutor@example.test');

insert into public.profiles (id, auth_user_id, role, email, full_name) values
  ('f2020000-0000-4000-8000-000000000011', 'f2020000-0000-4000-8000-000000000001', 'admin', 'inv-admin@example.test', 'Invoice Admin'),
  ('f2020000-0000-4000-8000-000000000012', 'f2020000-0000-4000-8000-000000000002', 'student', 'inv-learner@example.test', 'Invoice Learner'),
  ('f2020000-0000-4000-8000-000000000013', 'f2020000-0000-4000-8000-000000000003', 'tutor', 'inv-tutor@example.test', 'Invoice Tutor');

insert into public.students (id, profile_id, grade, status)
values ('f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000012', 'Grade 9', 'active');

insert into public.tutors (id, profile_id, status, approval_status)
values ('f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000013', 'active', 'approved');

insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference)
values ('f2020000-0000-4000-8000-000000000023', 'approved', now() - interval '1 day', now() + interval '1 year', 'inv-test-vetting');

insert into public.subjects (id, name, grade, curriculum)
values ('f2020000-0000-4000-8000-000000000024', 'Invoice Test Maths', 'Grade 9', 'CAPS');

insert into public.tutor_student_allocations (id, tutor_id, student_id, subject_id, status)
values ('f2020000-0000-4000-8000-000000000025', 'f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000024', 'active');

-- Sessions: A (approved, present, 60m), B (approved, late, 40m), C (absent), D (submitted), E (future)
insert into public.sessions (id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time, duration_minutes, mode, status, attendance_status) values
  ('f2020000-0000-4000-8000-000000000031', 'f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000025', ((now() at time zone 'Africa/Johannesburg')::date - 2), '14:00', '15:00', 60, 'online', 'approved', 'present'),
  ('f2020000-0000-4000-8000-000000000032', 'f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000025', ((now() at time zone 'Africa/Johannesburg')::date - 1), '14:00', '14:40', 40, 'online', 'approved', 'late'),
  ('f2020000-0000-4000-8000-000000000033', 'f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000025', ((now() at time zone 'Africa/Johannesburg')::date - 1), '15:00', '16:00', 60, 'online', 'approved', 'absent'),
  ('f2020000-0000-4000-8000-000000000034', 'f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000025', ((now() at time zone 'Africa/Johannesburg')::date - 1), '16:00', '17:00', 60, 'online', 'submitted', 'present'),
  ('f2020000-0000-4000-8000-000000000035', 'f2020000-0000-4000-8000-000000000023', 'f2020000-0000-4000-8000-000000000022', 'f2020000-0000-4000-8000-000000000025', ((now() at time zone 'Africa/Johannesburg')::date + 2), '14:00', '15:00', 60, 'online', 'approved', 'present');

-- Privilege boundaries for anonymous role
select ok(not has_function_privilege('anon', 'public.apply_student_invoice_action(uuid,text,jsonb)', 'execute'), 'anon cannot execute invoice mutations');
select ok(not has_function_privilege('anon', 'public.get_student_invoice_document(text,uuid)', 'execute'), 'anon cannot fetch invoice documents');
select ok(not has_function_privilege('authenticated', 'public.get_orphaned_student_invoice_objects(integer)', 'execute'), 'authenticated cannot execute service-only orphan scan');

-- Act as admin
select set_config('request.jwt.claim.sub', 'f2020000-0000-4000-8000-000000000001', true);
set local role authenticated;

select throws_ok($$update public.student_invoices set state = 'voided'$$, '42501', 'permission denied for table student_invoices', 'admin must mutate invoices through the RPC');

select is(
  (select count(*) from public.invoice_billable_sessions where student_id = 'f2020000-0000-4000-8000-000000000022'),
  2::bigint,
  'only completed approved present/late sessions are billable'
);

-- Create a draft with session A (60m @ 400 = 400), session B (40m @ 300 = 200 exact), manual item (2 x 75.50 = 151), discount 51 -> total 700
select lives_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000101', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 51.00,
      'lines', jsonb_build_array(
        jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000031', 'unit_price', 400.00),
        jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000032', 'unit_price', 300.00),
        jsonb_build_object('description', 'Study guide pack', 'quantity', 2, 'unit_price', 75.50)
      )
    )::text
  ),
  'create draft invoice from sessions, manual items, custom rates and discount'
);

select is((select subtotal from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 751.00::numeric, 'exact cent math for 40-minute session + 60-minute session + manual item');
select is((select total from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 700.00::numeric, 'discount subtracted cleanly from subtotal');
select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 'draft', 'new invoice starts as draft');

-- Idempotent retry & conflict check
select lives_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000101', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 51.00,
      'lines', jsonb_build_array(
        jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000031', 'unit_price', 400.00),
        jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000032', 'unit_price', 300.00),
        jsonb_build_object('description', 'Study guide pack', 'quantity', 2, 'unit_price', 75.50)
      )
    )::text
  ),
  'idempotent retry returns safely'
);

select throws_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000101', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('description', 'Changed payload', 'quantity', 1, 'unit_price', 10))
    )::text
  ),
  '23505', 'invoice_request_conflict', 'reusing request id with different payload fails'
);

-- Duplicate billing prevention
select throws_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000102', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000031', 'unit_price', 400.00))
    )::text
  ),
  '23505', null, 'already-claimed session cannot be billed on a second draft'
);

-- Unbillable sessions rejected (absent, submitted, future)
select throws_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000103', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000033', 'unit_price', 400.00))
    )::text
  ),
  '22023', 'invoice_session_unavailable', 'absent session cannot be billed'
);

select throws_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000104', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000034', 'unit_price', 400.00))
    )::text
  ),
  '22023', 'invoice_session_unavailable', 'unapproved session cannot be billed'
);

select throws_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000105', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000035', 'unit_price', 400.00))
    )::text
  ),
  '22023', 'invoice_session_unavailable', 'future session cannot be billed'
);

-- Stale revision check
select throws_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000106', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'id', 'f2020000-0000-4000-8000-000000000101',
      'revision', 99,
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date + 14)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('description', 'Stale edit', 'quantity', 1, 'unit_price', 100))
    )::text
  ),
  '22023', 'invoice_stale', 'optimistic concurrency blocks stale edits'
);

-- Draft PDF is unavailable before issuing
select throws_ok(
  $$select public.get_student_invoice_document('invoice', 'f2020000-0000-4000-8000-000000000101')$$,
  'P0002', 'invoice_document_unavailable', 'draft invoice has no downloadable PDF'
);

-- Issuing without issuer settings fails
select throws_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000107', 'issue', '{"id":"f2020000-0000-4000-8000-000000000101","revision":2}')$$,
  '22023', 'invoice_issuer_required', 'issuer settings are required before issuing'
);

-- Issuer validation rejects bad branch code
select throws_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000108', 'settings',
    '{"company_name":"Project Odysseus","address":"1 Main Rd","email":"billing@odysseus.test","bank":"FNB","account_holder":"Odysseus","account_number":"6200123456","branch_code":"12345"}')$$,
  '22023', 'invoice_invalid_issuer', 'branch code must be exactly 6 digits'
);

-- Save valid issuer settings
select lives_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000109', 'settings',
    '{"company_name":"Project Odysseus (Pty) Ltd","address":"12 Academy Ave, Cape Town","email":"billing@odysseus.test","registration":"2026/123456/07","bank":"First National Bank","account_holder":"Project Odysseus","account_number":"6200123456","branch_code":"250655"}')$$,
  'save valid issuer company and banking details'
);

-- Issue the invoice
select lives_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000110', 'issue', '{"id":"f2020000-0000-4000-8000-000000000101","revision":2}')$$,
  'issue draft invoice'
);

select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 'issued', 'issued invoice shows issued status');
select matches((select invoice_number from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), '^ODO-[0-9]{4}-[0-9]{6,}$', 'unique ODO-YYYY-NNNNNN invoice number generated');
select is((select amount from public.finance_charges where id = 'f2020000-0000-4000-8000-000000000101'), 700.00::numeric, 'issued invoice posts linked Packet 01 charge');
select is((select balance from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 700.00::numeric, 'issued invoice balance matches Packet 01 charge');

-- Changing issuer settings later does not mutate already-issued invoice snapshot
select lives_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000111', 'settings',
    '{"company_name":"Updated Name","address":"99 New Rd","email":"new@odysseus.test","bank":"Standard Bank","account_holder":"Updated","account_number":"9999888877","branch_code":"051001"}')$$,
  'update issuer settings after issue'
);
select is(
  (select public.get_student_invoice_document('invoice', 'f2020000-0000-4000-8000-000000000101')->'issuer'->>'company_name'),
  'Project Odysseus (Pty) Ltd',
  'issued invoice PDF keeps immutable snapshotted issuer details'
);

-- Reconcile partial and full payments with Packet 01
select lives_ok(
  format($$select public.apply_finance_action('f2020000-0000-4000-8000-000000000120', 'record_receipt', %L::jsonb)$$,
    jsonb_build_object('id', 'f2020000-0000-4000-8000-000000000101', 'date', ((now() at time zone 'Africa/Johannesburg')::date)::text, 'amount', '250.00')::text
  ),
  'record partial payment via Packet 01'
);
select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 'partially_paid', 'partial payment sets partially_paid status');
select is((select balance from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 450.00::numeric, 'partial payment updates invoice balance');
select is((select public.get_student_invoice_document('receipt', 'f2020000-0000-4000-8000-000000000120')->>'state'), 'original', 'receipt document is available');

select lives_ok(
  format($$select public.apply_finance_action('f2020000-0000-4000-8000-000000000121', 'record_receipt', %L::jsonb)$$,
    jsonb_build_object('id', 'f2020000-0000-4000-8000-000000000101', 'date', ((now() at time zone 'Africa/Johannesburg')::date)::text, 'amount', '450.00')::text
  ),
  'record final payment via Packet 01'
);
select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 'paid', 'full settlement marks invoice paid');

-- Cannot void an invoice with unreversed receipts
select throws_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000122', 'void', '{"id":"f2020000-0000-4000-8000-000000000101","revision":3}')$$,
  '22023', 'finance_charge_has_receipts', 'cannot void invoice while receipts remain'
);

-- Reverse both receipts and verify receipt PDF switches to reversed state
select lives_ok(
  format($$select public.apply_finance_action('f2020000-0000-4000-8000-000000000123', 'reverse_receipt', %L::jsonb)$$,
    jsonb_build_object('id', 'f2020000-0000-4000-8000-000000000121', 'date', ((now() at time zone 'Africa/Johannesburg')::date)::text)::text
  ),
  'reverse final receipt'
);
select is((select public.get_student_invoice_document('receipt', 'f2020000-0000-4000-8000-000000000121')->>'state'), 'reversed', 'reversed receipt PDF is marked reversed');

select lives_ok(
  format($$select public.apply_finance_action('f2020000-0000-4000-8000-000000000124', 'reverse_receipt', %L::jsonb)$$,
    jsonb_build_object('id', 'f2020000-0000-4000-8000-000000000120', 'date', ((now() at time zone 'Africa/Johannesburg')::date)::text)::text
  ),
  'reverse first receipt'
);

-- Now void the issued invoice: voids Packet 01 charge and releases session claims
select lives_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000125', 'void', '{"id":"f2020000-0000-4000-8000-000000000101","revision":3}')$$,
  'void issued invoice after reversing receipts'
);
select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'), 'voided', 'invoice register shows voided');
select is((select status from public.finance_charges where id = 'f2020000-0000-4000-8000-000000000101'), 'voided', 'linked Packet 01 charge is also voided');
select is((select public.get_student_invoice_document('invoice', 'f2020000-0000-4000-8000-000000000101')->>'state'), 'voided', 'voided invoice document returns voided state');
select is((select count(*) from public.student_invoice_session_claims where invoice_id = 'f2020000-0000-4000-8000-000000000101'), 0::bigint, 'voiding releases session claims');

-- Re-bill Session A on a second invoice, verify overdue status & Packet 01 void trigger
select lives_ok(
  format($$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000130', 'save', %L::jsonb)$$,
    jsonb_build_object(
      'student_id', 'f2020000-0000-4000-8000-000000000022',
      'due_on', ((now() at time zone 'Africa/Johannesburg')::date)::text,
      'discount', 0,
      'lines', jsonb_build_array(jsonb_build_object('session_id', 'f2020000-0000-4000-8000-000000000031', 'unit_price', 350.00))
    )::text
  ),
  'released session can be billed on a fresh draft'
);
select lives_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000131', 'issue', '{"id":"f2020000-0000-4000-8000-000000000130","revision":2}')$$,
  'issue second invoice with distinct invoice number'
);
select isnt(
  (select invoice_number from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000130'),
  (select invoice_number from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000101'),
  'every issued invoice receives a unique invoice number'
);

-- Simulate due date passing -> overdue status
reset role;
update public.payments set due_date = (now() at time zone 'Africa/Johannesburg')::date - 1 where id = 'f2020000-0000-4000-8000-000000000130';
set local role authenticated;
select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000130'), 'overdue', 'past-due unpaid invoice computes overdue status');

-- Voiding the Packet 01 charge directly voids the linked invoice via trigger
select lives_ok(
  $$select public.apply_finance_action('f2020000-0000-4000-8000-000000000132', 'void_charge', '{"id":"f2020000-0000-4000-8000-000000000130"}')$$,
  'void linked charge directly from Packet 01'
);
select is((select status from public.student_invoice_register where id = 'f2020000-0000-4000-8000-000000000130'), 'voided', 'Packet 01 void trigger voids linked student invoice');
select is((select count(*) from public.student_invoice_session_claims where invoice_id = 'f2020000-0000-4000-8000-000000000130'), 0::bigint, 'Packet 01 void trigger releases session claims');

-- Privacy export includes student_invoices and lines
select is(
  (select jsonb_array_length(public.export_student_data('f2020000-0000-4000-8000-000000000022')->'student_invoices')),
  2,
  'privacy export includes student invoices'
);

-- Student role isolation
reset role;
select set_config('request.jwt.claim.sub', 'f2020000-0000-4000-8000-000000000002', true);
set local role authenticated;
select is((select count(*) from public.student_invoice_register), 0::bigint, 'student cannot read invoice register');
select is((select count(*) from public.student_invoices), 0::bigint, 'student cannot read student_invoices');
select is((select count(*) from public.invoice_billable_sessions), 0::bigint, 'student cannot read billable sessions');
select is((select count(*) from public.invoice_issuer_settings), 0::bigint, 'student cannot read issuer settings');
select throws_ok(
  $$select public.apply_student_invoice_action('f2020000-0000-4000-8000-000000000140', 'settings', '{}')$$,
  '42501', 'invoice_admin_required', 'student cannot mutate invoices'
);
select throws_ok(
  $$select public.get_student_invoice_document('invoice', 'f2020000-0000-4000-8000-000000000101')$$,
  '42501', 'invoice_admin_required', 'student cannot fetch invoice documents'
);

select * from finish();
rollback;
