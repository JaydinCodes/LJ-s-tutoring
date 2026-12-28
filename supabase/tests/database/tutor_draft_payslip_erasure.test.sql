begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(6);

create function pg_temp.payslip_id(n integer) returns uuid
language sql immutable set search_path = '' as $$
  select ('f1400000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid;
$$;

insert into public.profiles (id, full_name, email, role)
values (pg_temp.payslip_id(1), 'Tutor draft fixture', 'payslip-subject@example.test', 'tutor'),
  (pg_temp.payslip_id(2), 'Other tutor fixture', 'payslip-other@example.test', 'tutor');
insert into public.tutors (id, profile_id, status, approval_status)
values (pg_temp.payslip_id(11), pg_temp.payslip_id(1), 'active', 'approved'),
  (pg_temp.payslip_id(12), pg_temp.payslip_id(2), 'active', 'approved');
insert into public.invoices (id, tutor_id, invoice_number, period_start, period_end, total_amount, status)
values (pg_temp.payslip_id(21), pg_temp.payslip_id(11), 'TUTOR-DRAFT-FIXTURE', '2001-05-07', '2001-05-13', 100, 'issued'),
  (pg_temp.payslip_id(22), pg_temp.payslip_id(12), 'OTHER-DRAFT-FIXTURE', '2001-05-07', '2001-05-13', 150, 'issued');
insert into public.tutor_deletion_requests (id, tutor_id, processing_state, processing_claim_token, processing_lease_expires_at)
values (pg_temp.payslip_id(31), pg_temp.payslip_id(11), 'auth_banned', pg_temp.payslip_id(41), now() + interval '5 minutes');

select ok(not has_function_privilege('anon', 'public.get_tutor_deletion_draft_payslip_paths(uuid,uuid)', 'EXECUTE'),
  'anonymous callers cannot read draft payslip paths');
select ok(not has_function_privilege('authenticated', 'public.get_tutor_deletion_draft_payslip_paths(uuid,uuid)', 'EXECUTE'),
  'authenticated callers cannot read the worker manifest');
set local role service_role;
select is(public.get_tutor_deletion_draft_payslip_paths(pg_temp.payslip_id(31), pg_temp.payslip_id(41)),
  array[pg_temp.payslip_id(11)::text || '/TUTOR-DRAFT-FIXTURE/payslip_' || pg_temp.payslip_id(21)::text || '-draft.pdf'],
  'the worker manifest contains only the subject invoice draft, even when that object is absent');
select throws_ok($$select public.get_tutor_deletion_draft_payslip_paths(pg_temp.payslip_id(31), pg_temp.payslip_id(42))$$,
  '55P03', 'tutor_deletion_lease_lost', 'a different claim cannot read the manifest');

reset role;
update public.tutor_deletion_requests set processing_lease_expires_at = now() - interval '1 second' where id = pg_temp.payslip_id(31);
set local role service_role;
select throws_ok($$select public.get_tutor_deletion_draft_payslip_paths(pg_temp.payslip_id(31), pg_temp.payslip_id(41))$$,
  '55P03', 'tutor_deletion_lease_lost', 'an expired claim cannot read the manifest');

reset role;
update public.tutor_deletion_requests
set processing_lease_expires_at = now() + interval '5 minutes', processing_state = 'storage_deleted'
where id = pg_temp.payslip_id(31);
set local role service_role;
select throws_ok($$select public.get_tutor_deletion_draft_payslip_paths(pg_temp.payslip_id(31), pg_temp.payslip_id(41))$$,
  '23514', 'invalid_tutor_deletion_stage', 'the manifest is available only during the storage deletion stage');

reset role;
select * from finish();
rollback;
