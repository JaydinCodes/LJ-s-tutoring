begin;

select no_plan();

select is_empty(
  $$select c.relname
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'p') and not c.relrowsecurity$$,
  'all public application tables have RLS enabled'
);

select is_empty(
  $$select relation_name, privilege_name
    from (values ('public.grade9_skill_metadata'), ('public.learning_skill_content_revisions')) as relations(relation_name)
    cross join (values ('SELECT'), ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) as privileges(privilege_name)
    where has_table_privilege('anon', relation_name, privilege_name)$$,
  'anonymous callers have no privileges on either curriculum table'
);

select is_empty(
  $$select relation_name, privilege_name
    from (values ('public.grade9_skill_metadata'), ('public.learning_skill_content_revisions')) as relations(relation_name)
    cross join (values ('INSERT'), ('UPDATE'), ('DELETE'), ('TRUNCATE'), ('REFERENCES'), ('TRIGGER')) as privileges(privilege_name)
    where has_table_privilege('authenticated', relation_name, privilege_name)$$,
  'signed-in callers cannot modify either curriculum table directly'
);

create function pg_temp.authenticate_as(p_user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claim.sub', p_user_id::text, true);
  perform set_config(
    'request.jwt.claims',
    jsonb_build_object('sub', p_user_id, 'role', 'authenticated', 'aal', 'aal1')::text,
    true
  );
end;
$$;

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', seed.id::uuid, 'authenticated', 'authenticated', seed.email, '', now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(),
  seed.id, '', seed.id, seed.id
from (values
  ('a11a0000-0000-4000-8000-000000000001', 'packet11a-student@example.test'),
  ('a11a0000-0000-4000-8000-000000000002', 'packet11a-tutor@example.test'),
  ('a11a0000-0000-4000-8000-000000000003', 'packet11a-admin@example.test')
) as seed(id, email);

insert into public.organizations (id, name, type, status)
values
  ('a11a0000-0000-4000-8000-000000000011', 'Packet 11A School', 'school', 'active'),
  ('a11a0000-0000-4000-8000-000000000012', 'Packet 11A Other School', 'school', 'active');

insert into public.profiles (id, auth_user_id, full_name, email, role)
values
  ('a11a0000-0000-4000-8000-000000000021', 'a11a0000-0000-4000-8000-000000000001', 'Packet 11A Learner', 'packet11a-student@example.test', 'student'),
  ('a11a0000-0000-4000-8000-000000000022', 'a11a0000-0000-4000-8000-000000000002', 'Packet 11A Tutor', 'packet11a-tutor@example.test', 'tutor'),
  ('a11a0000-0000-4000-8000-000000000023', 'a11a0000-0000-4000-8000-000000000003', 'Packet 11A Admin', 'packet11a-admin@example.test', 'admin');

insert into public.students (id, profile_id, grade, school, status, organization_id)
values ('a11a0000-0000-4000-8000-000000000031', 'a11a0000-0000-4000-8000-000000000021', 'Grade 9', 'Packet 11A School', 'active', 'a11a0000-0000-4000-8000-000000000011');

insert into public.tutors (id, profile_id, subjects, grades, status, approval_status)
values ('a11a0000-0000-4000-8000-000000000032', 'a11a0000-0000-4000-8000-000000000022', array['Mathematics'], array['Grade 9'], 'pending', 'pending');

insert into public.organization_members (organization_id, profile_id, org_role, status)
values
  ('a11a0000-0000-4000-8000-000000000011', 'a11a0000-0000-4000-8000-000000000021', 'student', 'active'),
  ('a11a0000-0000-4000-8000-000000000011', 'a11a0000-0000-4000-8000-000000000022', 'tutor', 'active');

select pg_temp.authenticate_as('a11a0000-0000-4000-8000-000000000001');
set local role authenticated;

select ok(exists(select 1 from public.grade9_skill_metadata), 'active learners can read curriculum metadata');
select is_empty('select id from public.learning_skill_content_revisions', 'learners cannot read revision snapshots');
select is(public.current_student_org_id(), 'a11a0000-0000-4000-8000-000000000011'::uuid, 'active learner retains their own school identity');
select results_eq(
  'select public.current_org_ids()',
  $$values ('a11a0000-0000-4000-8000-000000000011'::uuid)$$,
  'active learner sees only their own school membership'
);
select is(public.current_org_role('a11a0000-0000-4000-8000-000000000011'), 'student'::public.org_member_role, 'active learner retains their own school role');
select is(public.current_org_role('a11a0000-0000-4000-8000-000000000012'), null::public.org_member_role, 'active learner has no role in a different school');

reset role;

-- Leave the JWT, membership and student record unchanged when suspending the account.
update public.profiles set account_status = 'suspended' where id = 'a11a0000-0000-4000-8000-000000000021';
set local role authenticated;

select is_empty('select curriculum_skill_id from public.grade9_skill_metadata', 'suspended learners cannot read curriculum metadata');
select is(public.current_student_org_id(), null::uuid, 'suspended learner loses the school identity');
select is_empty('select public.current_org_ids()', 'suspended learner loses active school memberships');
select is(public.current_org_role('a11a0000-0000-4000-8000-000000000011'), null::public.org_member_role, 'suspended learner loses the school role');

reset role;

select pg_temp.authenticate_as('a11a0000-0000-4000-8000-000000000002');
set local role authenticated;

select is(public.current_tutor_onboarding_id(), 'a11a0000-0000-4000-8000-000000000032'::uuid, 'pending tutor retains access to their onboarding identity');
select is_empty('select public.current_org_ids()', 'pending tutor has no operational school membership');
select is(public.current_org_role('a11a0000-0000-4000-8000-000000000011'), null::public.org_member_role, 'pending tutor has no operational school role');
select is_empty('select id from public.question_versions', 'pending tutor cannot read question versions containing answer keys');

reset role;

update public.profiles set account_status = 'suspended' where id = 'a11a0000-0000-4000-8000-000000000022';
set local role authenticated;

select is(public.current_tutor_onboarding_id(), null::uuid, 'suspended tutor loses the onboarding identity');

reset role;

select pg_temp.authenticate_as('a11a0000-0000-4000-8000-000000000003');
set local role authenticated;

select ok(exists(select 1 from public.learning_skill_content_revisions), 'active platform admins can read revision snapshots');

reset role;

update public.profiles set account_status = 'suspended' where id = 'a11a0000-0000-4000-8000-000000000023';
set local role authenticated;

select is_empty('select id from public.learning_skill_content_revisions', 'suspended admins cannot read revision snapshots');

reset role;

select * from finish();

rollback;
