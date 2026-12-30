begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

insert into public.organizations (id, name, type, status)
values
  ('c0312000-0000-4000-8000-000000000001', 'Moodle privacy current organisation', 'direct', 'active'),
  ('c0312000-0000-4000-8000-000000000002', 'Moodle privacy previous organisation', 'direct', 'active');

insert into public.profiles (id, role, email, full_name, account_status)
values ('c0312000-0000-4000-8000-000000000003', 'student', 'moodle-revoke@example.test', 'Moodle privacy fixture', 'active');

insert into public.students (id, profile_id, grade, status, organization_id)
values ('c0312000-0000-4000-8000-000000000004', 'c0312000-0000-4000-8000-000000000003',
  'Grade 9', 'active', 'c0312000-0000-4000-8000-000000000001');

insert into private.moodle_learner_links (organization_id, student_id, moodle_user_id, status, remote_revoked_at)
values
  ('c0312000-0000-4000-8000-000000000001', 'c0312000-0000-4000-8000-000000000004', 310001, 'active', null),
  ('c0312000-0000-4000-8000-000000000002', 'c0312000-0000-4000-8000-000000000004', 310002, 'revoked', now());

select ok(not has_function_privilege('anon', 'public.get_student_moodle_privacy_links(uuid)', 'execute'),
  'anonymous callers cannot list linked organisations');
select ok(not has_function_privilege('authenticated', 'public.get_student_moodle_privacy_links(uuid)', 'execute'),
  'authenticated callers cannot list linked organisations');

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

select is((select count(*) from public.get_student_moodle_privacy_links('c0312000-0000-4000-8000-000000000004')),
  2::bigint, 'both current and previous organisation links require privacy revocation');
select is(public.admin_moodle_begin_revoke_learner_link('c0312000-0000-4000-8000-000000000002',
  'c0312000-0000-4000-8000-000000000004') ->> 'alreadyRevoked',
  'true', 'ordinary revocation recognises the prior administrator revocation');
select is(public.admin_moodle_begin_revoke_learner_link('c0312000-0000-4000-8000-000000000002',
  'c0312000-0000-4000-8000-000000000004', true) ->> 'alreadyRevoked',
  'false', 'privacy revocation still requires confirmed suspension');

select is(public.admin_moodle_complete_revoke_learner_link('c0312000-0000-4000-8000-000000000002',
  'c0312000-0000-4000-8000-000000000004', 310001, true, null, true) ->> 'updated',
  'false', 'completion cannot acknowledge a different Moodle account');
select is(public.admin_moodle_complete_revoke_learner_link('c0312000-0000-4000-8000-000000000002',
  'c0312000-0000-4000-8000-000000000004', 310002, false, 'moodle_timeout', true) ->> 'status',
  'revoking', 'provider failure keeps the link retryable');
select is((select count(*) from public.get_student_moodle_privacy_links('c0312000-0000-4000-8000-000000000004')),
  2::bigint, 'provider failure leaves the link in the privacy queue');

select is(public.admin_moodle_complete_revoke_learner_link('c0312000-0000-4000-8000-000000000002',
  'c0312000-0000-4000-8000-000000000004', 310002, true, null, true) ->> 'privacySuspended',
  'true', 'the database acknowledges the durable privacy suspension');
select results_eq(
  $$select organization_id from public.get_student_moodle_privacy_links('c0312000-0000-4000-8000-000000000004')$$,
  $$values ('c0312000-0000-4000-8000-000000000001'::uuid)$$,
  'the other linked organisation remains independently pending');
select is(public.admin_moodle_begin_revoke_learner_link('c0312000-0000-4000-8000-000000000002',
  'c0312000-0000-4000-8000-000000000004', true) ->> 'alreadyRevoked',
  'true', 'privacy retry recognises a previously confirmed suspension');

reset role;
select * from finish();
rollback;
