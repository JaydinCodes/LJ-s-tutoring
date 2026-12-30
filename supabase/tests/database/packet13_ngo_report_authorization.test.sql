begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(5);

insert into auth.users (id, aud, role, email)
values ('c0130000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'cohort-viewer@example.test');
insert into public.profiles (id, auth_user_id, full_name, email, role)
values ('c0130000-0000-4000-8000-000000000002', 'c0130000-0000-4000-8000-000000000001',
  'Cohort fixture partner', 'cohort-viewer@example.test', 'ngo_partner');
insert into public.organizations (id, name, type, status)
values ('c0130000-0000-4000-8000-000000000003', 'Cohort fixture', 'ngo', 'active'),
  ('c0130000-0000-4000-8000-000000000004', 'Separate cohort fixture', 'ngo', 'active');
insert into public.organization_members (organization_id, profile_id, org_role, status)
values ('c0130000-0000-4000-8000-000000000003', 'c0130000-0000-4000-8000-000000000002', 'partner_viewer', 'active');

select set_config('request.jwt.claim.sub', 'c0130000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"c0130000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;

select is(
  (public.get_org_cohort_report('c0130000-0000-4000-8000-000000000003')->>'suppressed')::boolean,
  true, 'an active partner retains access to their suppressed cohort summary'
);
select ok(
  not (public.get_org_cohort_report('c0130000-0000-4000-8000-000000000003') ? 'session_count'),
  'a suppressed report omits outcome metrics'
);
select throws_ok($$select public.get_org_cohort_report('c0130000-0000-4000-8000-000000000004')$$,
  '42501', 'not_authorized', 'the partner cannot read a different cohort');

reset role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
update public.profiles set account_status = 'suspended' where id = 'c0130000-0000-4000-8000-000000000002';
select set_config('request.jwt.claims', '{"sub":"c0130000-0000-4000-8000-000000000001","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.get_org_cohort_report('c0130000-0000-4000-8000-000000000003')$$,
  '42501', 'not_authorized', 'a suspended partner loses report access even with an active membership');

reset role;
select ok(not has_function_privilege('anon', 'public.get_org_cohort_report(uuid)', 'EXECUTE'),
  'anonymous callers cannot execute the cohort report');
select * from finish();
rollback;
