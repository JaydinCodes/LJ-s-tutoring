begin;
select plan(8);

-- 1-2: Unprivileged roles cannot execute Moodle service-role RPCs.
select ok(
  not has_function_privilege('anon', 'public.admin_moodle_get_sync_state(uuid[])', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.admin_moodle_get_sync_state(uuid[])', 'EXECUTE'),
  'anon and authenticated cannot execute admin_moodle_get_sync_state'
);

select ok(
  not has_function_privilege('anon', 'public.get_moodle_learner_context(uuid, uuid, uuid[])', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.get_moodle_learner_context(uuid, uuid, uuid[])', 'EXECUTE'),
  'anon and authenticated cannot execute get_moodle_learner_context'
);

-- 3: service_role has EXECUTE on both RPCs.
select ok(
  has_function_privilege('service_role', 'public.admin_moodle_get_sync_state(uuid[])', 'EXECUTE')
  and has_function_privilege('service_role', 'public.get_moodle_learner_context(uuid, uuid, uuid[])', 'EXECUTE'),
  'service_role can execute Moodle sync RPCs'
);

-- 4-5: Calling without service_role JWT fails closed with 42501.
select set_config('request.jwt.claims', '{"role":"authenticated"}', true);
select throws_ok(
  'select public.admin_moodle_get_sync_state()',
  '42501',
  'service_role_jwt_required',
  'admin_moodle_get_sync_state rejects non-service_role JWT'
);

select throws_ok(
  'select public.get_moodle_learner_context(null, null, null)',
  '42501',
  'service_role_jwt_required',
  'get_moodle_learner_context rejects non-service_role JWT'
);

-- 6-8: Calling with service_role JWT executes cleanly at runtime (no pg_catalog.coalesce error).
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select ok(
  (public.admin_moodle_get_sync_state() ? 'classLinks')
  and (public.admin_moodle_get_sync_state() ? 'learnerLinks')
  and (public.admin_moodle_get_sync_state() ? 'resourceMappings')
  and (public.admin_moodle_get_sync_state() ? 'gradeItemMappings'),
  'admin_moodle_get_sync_state executes cleanly at runtime for service_role'
);

select ok(
  (public.get_moodle_learner_context(null, null, null) ? 'learner')
  and (public.get_moodle_learner_context(null, null, null) ? 'classes'),
  'get_moodle_learner_context executes cleanly at runtime for service_role (null scope)'
);

select ok(
  (public.get_moodle_learner_context(gen_random_uuid(), gen_random_uuid(), array[gen_random_uuid()]) ->> 'learner') is null,
  'get_moodle_learner_context executes cleanly at runtime for service_role (unlinked student)'
);

select * from finish();
rollback;
