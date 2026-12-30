begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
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

create function pg_temp.suspend_profile(p_profile_id uuid, p_auth_user_id uuid)
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  update public.profiles set account_status = 'suspended' where id = p_profile_id;
  perform pg_temp.authenticate_as(p_auth_user_id);
end;
$$;

insert into public.subjects (id, name)
values ('a11a0000-0000-4000-8000-000000000041', 'Packet 11A Mathematics');
insert into public.curriculum_versions (id, subject_id, code, grade, name, valid_from)
values ('a11a0000-0000-4000-8000-000000000042', 'a11a0000-0000-4000-8000-000000000041', 'PACKET-11A', 'Grade 9', 'RLS fixture', current_date);
insert into public.curriculum_areas (id, curriculum_version_id, code, name)
values ('a11a0000-0000-4000-8000-000000000043', 'a11a0000-0000-4000-8000-000000000042', 'NUMBER', 'Number');
insert into public.curriculum_topics (id, curriculum_area_id, code, name)
values ('a11a0000-0000-4000-8000-000000000044', 'a11a0000-0000-4000-8000-000000000043', 'FACTORS', 'Factors');
insert into public.curriculum_skills (id, subject_id, grade, strand, topic, skill_code, title)
values ('a11a0000-0000-4000-8000-000000000045', 'a11a0000-0000-4000-8000-000000000041', 'Grade 9', 'Number', 'Factors', 'PACKET-11A-FACTORS', 'Factors');
insert into public.grade9_skill_metadata (curriculum_skill_id, curriculum_version_id, curriculum_topic_id, valid_from)
values ('a11a0000-0000-4000-8000-000000000045', 'a11a0000-0000-4000-8000-000000000042', 'a11a0000-0000-4000-8000-000000000044', current_date);
insert into public.learning_skill_content (id, curriculum_skill_id, title, explanation, worked_example)
values ('a11a0000-0000-4000-8000-000000000046', 'a11a0000-0000-4000-8000-000000000045', 'Factors', 'A factor divides a number exactly.', 'Three divides six.');
insert into public.learning_skill_content_revisions (id, learning_skill_content_id, revision_number, snapshot, change_note)
values ('a11a0000-0000-4000-8000-000000000047', 'a11a0000-0000-4000-8000-000000000046', 1, '{}', 'Fixture revision');
insert into public.question_items (id, curriculum_version_id, item_code)
values ('a11a0000-0000-4000-8000-000000000048', 'a11a0000-0000-4000-8000-000000000042', 'Q.RLS.ACTIVE.PRINCIPAL');
insert into public.question_versions (
  id, question_item_id, version_number, activity_type, cognitive_level, representation, prompt, answer_config, solution, marks
)
values (
  'a11a0000-0000-4000-8000-000000000049', 'a11a0000-0000-4000-8000-000000000048', 1,
  'independent_practice', 'routine', 'symbolic', 'Find the highest common factor of 8 and 12.',
  '{"type":"numeric","accepted":["4"]}', 'The highest common factor is 4.', 1
);
insert into public.question_version_skill_links (question_version_id, skill_id, relationship_type)
values ('a11a0000-0000-4000-8000-000000000049', 'a11a0000-0000-4000-8000-000000000045', 'primary');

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
  ('a11a0000-0000-4000-8000-000000000003', 'packet11a-admin@example.test'),
  ('a11a0000-0000-4000-8000-000000000005', 'packet11a-coordinator@example.test')
) as seed(id, email);

insert into public.organizations (id, name, type, status)
values
  ('a11a0000-0000-4000-8000-000000000011', 'Packet 11A School', 'school', 'active'),
  ('a11a0000-0000-4000-8000-000000000012', 'Packet 11A Other School', 'school', 'active');

insert into public.profiles (id, auth_user_id, full_name, email, role)
values
  ('a11a0000-0000-4000-8000-000000000021', 'a11a0000-0000-4000-8000-000000000001', 'Packet 11A Learner', 'packet11a-student@example.test', 'student'),
  ('a11a0000-0000-4000-8000-000000000022', 'a11a0000-0000-4000-8000-000000000002', 'Packet 11A Tutor', 'packet11a-tutor@example.test', 'tutor'),
  ('a11a0000-0000-4000-8000-000000000023', 'a11a0000-0000-4000-8000-000000000003', 'Packet 11A Admin', 'packet11a-admin@example.test', 'admin'),
  ('a11a0000-0000-4000-8000-000000000025', 'a11a0000-0000-4000-8000-000000000005', 'Packet 11A Coordinator', 'packet11a-coordinator@example.test', 'tutor');

-- Suspending the test admin must preserve another active administrator.
insert into auth.users (id, aud, role, email)
values ('a11a0000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'packet11a-second-admin@example.test');
insert into public.profiles (id, auth_user_id, full_name, email, role)
values ('a11a0000-0000-4000-8000-000000000024', 'a11a0000-0000-4000-8000-000000000004', 'Packet 11A Second Admin', 'packet11a-second-admin@example.test', 'admin');

update public.question_versions
set review_status = 'approved', reviewed_at = now(), reviewed_by = 'a11a0000-0000-4000-8000-000000000023'
where id = 'a11a0000-0000-4000-8000-000000000049';

insert into public.students (id, profile_id, grade, school, status, organization_id)
values ('a11a0000-0000-4000-8000-000000000031', 'a11a0000-0000-4000-8000-000000000021', 'Grade 9', 'Packet 11A School', 'active', 'a11a0000-0000-4000-8000-000000000011');

insert into public.tutors (id, profile_id, subjects, grades, status, approval_status)
values
  ('a11a0000-0000-4000-8000-000000000032', 'a11a0000-0000-4000-8000-000000000022', array['Mathematics'], array['Grade 9'], 'pending', 'pending'),
  ('a11a0000-0000-4000-8000-000000000035', 'a11a0000-0000-4000-8000-000000000025', array['Mathematics'], array['Grade 9'], 'active', 'approved');

insert into public.organization_members (organization_id, profile_id, org_role, status)
values
  ('a11a0000-0000-4000-8000-000000000011', 'a11a0000-0000-4000-8000-000000000021', 'student', 'active'),
  ('a11a0000-0000-4000-8000-000000000011', 'a11a0000-0000-4000-8000-000000000022', 'tutor', 'active'),
  ('a11a0000-0000-4000-8000-000000000011', 'a11a0000-0000-4000-8000-000000000025', 'coordinator', 'active');

insert into public.assignments (id, organization_id, title, grade, status, created_by, subject_id)
values
  ('a11a0000-0000-4000-8000-000000000051', 'a11a0000-0000-4000-8000-000000000011', 'Local assignment', 'Grade 9', 'draft', 'a11a0000-0000-4000-8000-000000000023', 'a11a0000-0000-4000-8000-000000000041'),
  ('a11a0000-0000-4000-8000-000000000052', 'a11a0000-0000-4000-8000-000000000012', 'Other assignment', 'Grade 9', 'draft', 'a11a0000-0000-4000-8000-000000000023', 'a11a0000-0000-4000-8000-000000000041');

select pg_temp.authenticate_as('a11a0000-0000-4000-8000-000000000001');
set local role authenticated;

select ok(exists(select 1 from public.grade9_skill_metadata where curriculum_skill_id = 'a11a0000-0000-4000-8000-000000000045'), 'active learners can read curriculum metadata');
select is_empty('select id from public.learning_skill_content_revisions', 'learners cannot read revision snapshots');
select is((select prompt from public.get_learning_question_display('a11a0000-0000-4000-8000-000000000049')),
  'Find the highest common factor of 8 and 12.', 'active learners can read the approved question projection');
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
select pg_temp.suspend_profile('a11a0000-0000-4000-8000-000000000021', 'a11a0000-0000-4000-8000-000000000001');
set local role authenticated;

select is_empty('select curriculum_skill_id from public.grade9_skill_metadata', 'suspended learners cannot read curriculum metadata');
select throws_ok($$select public.get_learning_question('a11a0000-0000-4000-8000-000000000049')$$,
  '42501', 'not_authorized', 'suspended learners cannot use the legacy question projection');
select throws_ok($$select public.get_learning_question_display('a11a0000-0000-4000-8000-000000000049')$$,
  '42501', 'not_authorized', 'suspended learners cannot use the question display projection');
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
select throws_ok($$select public.get_learning_question_display('a11a0000-0000-4000-8000-000000000049')$$,
  '42501', 'not_authorized', 'pending tutor cannot use the question display projection');

reset role;

select pg_temp.suspend_profile('a11a0000-0000-4000-8000-000000000022', 'a11a0000-0000-4000-8000-000000000002');
set local role authenticated;

select is(public.current_tutor_onboarding_id(), null::uuid, 'suspended tutor loses the onboarding identity');

reset role;

select pg_temp.authenticate_as('a11a0000-0000-4000-8000-000000000003');
set local role authenticated;

select ok(exists(select 1 from public.learning_skill_content_revisions where id = 'a11a0000-0000-4000-8000-000000000047'), 'active platform admins can read revision snapshots');
select throws_ok($$insert into public.assignments (title) values ('Unexpected direct assignment')$$,
  '42501', 'permission denied for table assignments', 'admins must use the assignment draft RPC');
select throws_ok($$update public.assignments set title = 'Unexpected edit' where id = 'a11a0000-0000-4000-8000-000000000051'$$,
  '42501', 'permission denied for table assignments', 'admins must use the assignment update RPC');
select throws_ok($$delete from public.assignments where id = 'a11a0000-0000-4000-8000-000000000051'$$,
  '42501', 'permission denied for table assignments', 'admins cannot delete assignment rows directly');

reset role;

select pg_temp.suspend_profile('a11a0000-0000-4000-8000-000000000023', 'a11a0000-0000-4000-8000-000000000003');
set local role authenticated;

select is_empty('select id from public.learning_skill_content_revisions', 'suspended admins cannot read revision snapshots');

reset role;
select pg_temp.authenticate_as('a11a0000-0000-4000-8000-000000000005');
set local role authenticated;
select is((select title from public.assignments where id = 'a11a0000-0000-4000-8000-000000000051'),
  'Local assignment', 'an active coordinator can still read their organisation assignments');
select is_empty($$select id from public.assignments where id = 'a11a0000-0000-4000-8000-000000000052'$$,
  'a coordinator cannot read assignments in another organisation');
select throws_ok($$insert into public.assignments (title) values ('Unexpected direct assignment')$$,
  '42501', 'permission denied for table assignments', 'coordinators cannot insert assignment rows directly');
select throws_ok($$update public.assignments set title = 'Unexpected edit' where id = 'a11a0000-0000-4000-8000-000000000051'$$,
  '42501', 'permission denied for table assignments', 'coordinators cannot update assignment rows directly');
select throws_ok($$delete from public.assignments where id = 'a11a0000-0000-4000-8000-000000000051'$$,
  '42501', 'permission denied for table assignments', 'coordinators cannot delete assignment rows directly');

reset role;

select * from finish();

rollback;
