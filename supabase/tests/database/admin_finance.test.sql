begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;

select no_plan();

insert into auth.users (id, aud, role, email) values
  ('f1010000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'finance-admin@example.test'),
  ('f1010000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'finance-learner@example.test'),
  ('f1010000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'finance-tutor@example.test');
insert into public.profiles (id, auth_user_id, role, email, full_name) values
  ('f1010000-0000-4000-8000-000000000011', 'f1010000-0000-4000-8000-000000000001', 'admin', 'finance-admin@example.test', 'Finance Admin'),
  ('f1010000-0000-4000-8000-000000000012', 'f1010000-0000-4000-8000-000000000002', 'student', 'finance-learner@example.test', 'Finance Learner'),
  ('f1010000-0000-4000-8000-000000000013', 'f1010000-0000-4000-8000-000000000003', 'tutor', 'finance-tutor@example.test', 'Finance Tutor');
insert into public.organizations (id, name, type)
values ('f1010000-0000-4000-8000-000000000090', 'Finance test organisation', 'direct');
insert into public.students (id, profile_id, grade, status, organization_id)
values ('f1010000-0000-4000-8000-000000000022', 'f1010000-0000-4000-8000-000000000012',
  'Grade 9', 'active', 'f1010000-0000-4000-8000-000000000090');
insert into public.tutors (id, profile_id, status, approval_status)
values ('f1010000-0000-4000-8000-000000000023', 'f1010000-0000-4000-8000-000000000013', 'active', 'approved');
insert into public.pay_periods (period_start_date, period_end_date, status) values ('2001-02-05', '2001-02-11', 'locked');
insert into public.invoices (id, tutor_id, period_start, period_end, invoice_number, total_amount, status)
values ('f1010000-0000-4000-8000-000000000031', 'f1010000-0000-4000-8000-000000000023', '2001-02-05', '2001-02-11', 'FINANCE-TEST', 80.11, 'issued');

select ok(not has_function_privilege('anon', 'public.apply_finance_action(uuid,text,jsonb)', 'execute'), 'anonymous callers have no mutation grant');
select set_config('request.jwt.claim.sub', 'f1010000-0000-4000-8000-000000000001', true);
set local role authenticated;

select throws_ok($$update public.payments set amount = 1$$, '42501', 'permission denied for table payments', 'admin must mutate through the RPC');
select throws_ok(
  $$select public.record_audit_event('finance.record_receipt', 'finance', 'fake')$$,
  '42501', 'audit_action_not_allowed', 'generic audit RPC cannot forge a finance event'
);
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000040', 'create_charge', '{"amount":"100.001"}')$$,
  '22023', 'finance_invalid_amount', 'overprecision is rejected before NUMERIC rounding'
);
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000041', 'create_charge',
    '{"account_id":"f1010000-0000-4000-8000-000000000022","date":"2001-01-01","due_date":"2001-01-08","amount":"100.03","label":"Tuition"}')$$,
  'create a dated bill'
);
select is((select status from public.finance_charges where id = 'f1010000-0000-4000-8000-000000000041'), 'overdue', 'overdue is computed from the due date');
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000042', 'record_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000041","date":"2001-01-14","amount":"33.01"}')$$, 'accept partial receipt'
);
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000042', 'record_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000041","date":"2001-01-14","amount":"33.01"}')$$, 'same request is safe to retry'
);
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000042', 'record_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000041","date":"2001-01-14","amount":"30"}')$$,
  '23505', 'finance_request_conflict', 'changed payload cannot reuse a request ID'
);
select is((select balance from public.finance_charges where id = 'f1010000-0000-4000-8000-000000000041'), 67.02::numeric, 'partial balance is cent exact');
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000043', 'record_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000041","date":"2001-02-05","amount":"67.03"}')$$,
  '22023', 'finance_amount_exceeds_balance', 'cannot overpay by one cent'
);
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000044', 'void_charge',
    '{"id":"f1010000-0000-4000-8000-000000000041"}')$$,
  '22023', 'finance_charge_has_receipts', 'cannot void a bill while it has net receipts'
);
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000045', 'record_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000041","date":"2001-02-05","amount":"67.02"}')$$, 'record the final receipt'
);
select is((select status from public.finance_charges where id = 'f1010000-0000-4000-8000-000000000041'), 'paid', 'exact settlement marks the bill paid');
select is((select revenue from public.finance_monthly_report('2001-01-01', '2001-01-31')), 33.01::numeric, 'revenue follows receipt dates');
select is((select overdue from public.finance_monthly_report('2001-01-01', '2001-01-31')), 67.02::numeric, 'historical overdue excludes a later receipt');
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000046', 'reverse_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000045","date":"2001-03-10"}')$$, 'reversal records a negative cash entry'
);
select is((select balance from public.finance_charges where id = 'f1010000-0000-4000-8000-000000000041'), 67.02::numeric, 'reversal reopens the bill');
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000047', 'record_receipt',
    '{"id":"f1010000-0000-4000-8000-000000000041","date":"2001-01-15","amount":"60"}')$$,
  '22023', 'finance_amount_exceeds_balance', 'backdating cannot overpay an intermediate period'
);
select is((select revenue from public.finance_monthly_report('2001-03-01', '2001-03-31')), -67.02::numeric, 'reversals affect the date of correction');
select is((select jsonb_array_length(public.export_student_data('f1010000-0000-4000-8000-000000000022')->'payment_receipts')), 3, 'privacy export includes original receipts and reversal');
select is((select count(*) from public.audit_log where id = 'f1010000-0000-4000-8000-000000000042' and actor_user_id = 'f1010000-0000-4000-8000-000000000001'), 1::bigint, 'receipt, actor and retry produce one audit entry');
select is((select count(*) from public.audit_log where id = 'f1010000-0000-4000-8000-000000000043'), 0::bigint, 'rejected write leaves no audit event');

select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000051', 'create_payout',
    '{"id":"f1010000-0000-4000-8000-000000000031"}')$$, 'queue a payout from locked payroll'
);
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000052', 'create_payout',
    '{"id":"f1010000-0000-4000-8000-000000000031"}')$$, '23505', null, 'same statement cannot have two live payouts'
);
select is((select total_amount from public.finance_payroll_items where payout_id = 'f1010000-0000-4000-8000-000000000051'), 80.11::numeric, 'payout uses the locked statement amount');
select is((select payroll from public.finance_monthly_report('2001-02-01', '2001-02-28')), 0::numeric, 'pending payouts do not count as cash expenses');
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000053', 'settle_payout',
    '{"id":"f1010000-0000-4000-8000-000000000051","date":"2001-02-10"}')$$, 'record a payout settlement'
);
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000061', 'create_expense',
    '{"date":"2001-02-11","amount":"3.29","label":"Transport"}')$$, 'record an operating expense'
);
select is((select expenses from public.finance_monthly_report('2001-02-01', '2001-02-28')), 83.40::numeric, 'expenses include actual tutor payouts and operating expenses');
select is((select profit from public.finance_monthly_report('2001-02-01', '2001-02-28')), -16.38::numeric, 'cash profit is exact');
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000062', 'void_expense',
    '{"id":"f1010000-0000-4000-8000-000000000061"}')$$, 'void a recorded expense'
);
select is((select expenses from public.finance_monthly_report('2001-02-01', '2001-02-28')), 83.40::numeric, 'void preserves historical cash and books a correction today');
select throws_ok(
  $$select * from public.finance_monthly_report('1995-01-01', '2001-03-31')$$,
  '22023', 'finance_invalid_range', 'report input is bounded'
);

reset role;
insert into public.payments (id, student_id, payment_type, amount, recorded_on, status) values
  ('f1010000-0000-4000-8000-000000000071', 'f1010000-0000-4000-8000-000000000022', 'Legacy paid', 5.00, '2001-04-01', 'paid'),
  ('f1010000-0000-4000-8000-000000000072', 'f1010000-0000-4000-8000-000000000022', 'Legacy due', 8.00, '2001-04-01', 'pending');
insert into public.payment_receipts (id, payment_id, amount, legacy)
values ('f1010000-0000-4000-8000-000000000071', 'f1010000-0000-4000-8000-000000000071', 5, true);
set local role authenticated;
select is((select outstanding from public.finance_monthly_report('2001-03-01', '2001-03-31')), 67.02::numeric, 'an entirely undated legacy bill cannot invent an earlier balance');
select is((select outstanding from public.finance_monthly_report('2001-04-01', '2001-04-30')), 75.02::numeric, 'an undated legacy bill enters balances when first recorded');
select is((select revenue from public.finance_monthly_report('2001-04-01', '2001-04-30')), 0::numeric, 'undated legacy receipt has no invented cash date');
select is((select undated_receipts from public.finance_monthly_report('2001-04-01', '2001-04-30')), 1::bigint, 'undated receipts are flagged in reports');
select lives_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000073', 'void_charge',
    '{"id":"f1010000-0000-4000-8000-000000000072"}')$$, 'void an unpaid bill'
);
select is((select balance from public.finance_charges where id = 'f1010000-0000-4000-8000-000000000072'), 0::numeric, 'voided bill has no outstanding balance');

reset role;
select set_config('request.jwt.claim.sub', 'f1010000-0000-4000-8000-000000000002', true);
set local role authenticated;
select is((select count(*) from public.finance_entries), 0::bigint, 'student has no ledger access, including own records');
select is((select count(*) from public.payment_receipts), 0::bigint, 'student cannot read the base receipt table directly');
select throws_ok(
  $$select public.apply_finance_action('f1010000-0000-4000-8000-000000000060', 'create_expense', '{}')$$,
  '42501', 'finance_admin_required', 'student cannot invoke finance mutations'
);
select throws_ok(
  $$select * from public.finance_monthly_report('2001-01-01', '2001-01-31')$$,
  '42501', 'finance_admin_required', 'student cannot calculate admin summaries'
);
reset role;
select set_config('request.jwt.claim.sub', 'f1010000-0000-4000-8000-000000000003', true);
set local role authenticated;
select is((select count(*) from public.finance_payroll_items), 0::bigint, 'tutor cannot read the admin payroll projection');

select * from finish();
rollback;
