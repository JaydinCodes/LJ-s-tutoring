begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.fixture_id(n integer) returns uuid
language sql immutable as $$
  select ('d1571200-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function pg_temp.actor(n integer) returns void
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', pg_temp.fixture_id(n)::text, true);
  perform set_config('request.jwt.claims', jsonb_build_object('sub', pg_temp.fixture_id(n), 'role', 'authenticated')::text, true);
end;
$$;
create function pg_temp.assignment_id() returns uuid
language sql stable as $$select current_setting('test.distribution_assignment')::uuid$$;
create function pg_temp.asset(file_name text) returns text
language sql stable as $$select pg_temp.assignment_id()::text || '/staging/00000000-0000-4000-8000-000000000001/' || file_name$$;

insert into auth.users (id, aud, role, email)
select pg_temp.fixture_id(n), 'authenticated', 'authenticated', 'distribution-' || n || '@example.test'
from generate_series(1, 6) as n;

insert into public.profiles (id, auth_user_id, role, email, full_name)
select pg_temp.fixture_id(n + 10), pg_temp.fixture_id(n), role::public.user_role,
       'distribution-' || n || '@example.test', 'Assignment fixture ' || n
from (values (1, 'admin'), (2, 'tutor'), (3, 'tutor'), (4, 'student'), (5, 'student'), (6, 'student')) as users(n, role);

insert into public.organizations (id, name, type) values (pg_temp.fixture_id(90), 'Assignment test organisation', 'direct');
insert into public.organization_members (organization_id, profile_id, org_role)
select pg_temp.fixture_id(90), pg_temp.fixture_id(n + 10),
       case when n <= 3 then 'tutor'::public.org_member_role else 'student'::public.org_member_role end
from generate_series(2, 6) n
on conflict do nothing;
insert into public.students (id, profile_id, grade, status, organization_id)
select pg_temp.fixture_id(n + 20), pg_temp.fixture_id(n + 10), 'Grade 10', 'active', pg_temp.fixture_id(90)
from generate_series(4, 6) n;
insert into public.tutors (id, profile_id, status, approval_status)
select pg_temp.fixture_id(n + 20), pg_temp.fixture_id(n + 10), 'active', 'approved'
from generate_series(2, 3) n;
insert into public.tutor_vetting_records (tutor_id, status, reviewed_at, expires_at, evidence_reference)
values (pg_temp.fixture_id(22), 'approved', now() - interval '1 day', now() + interval '1 year', 'distribution-fixture');
insert into public.tutor_student_allocations (tutor_id, student_id)
values (pg_temp.fixture_id(22), pg_temp.fixture_id(24)), (pg_temp.fixture_id(22), pg_temp.fixture_id(25));
insert into public.subjects (id, name, grade, curriculum)
values (pg_temp.fixture_id(92), 'Distribution fixture mathematics', 'Grade 10', 'CAPS');

set local role authenticated;
select pg_temp.actor(2);
select is(jsonb_array_length(public.get_assignment_distribution_options()->'learners'), 2, 'tutor sees only actively allocated recipients');

select set_config('test.distribution_assignment', (public.create_assignment_draft(
  pg_temp.fixture_id(90), 'Algebra worksheet', 'Show all calculations.',
  pg_temp.fixture_id(92), 'Grade 10', now() + interval '7 days', '[]'::jsonb,
  p_client_request_id => pg_temp.fixture_id(93)
)).id::text, true);
select is((select status::text from public.assignments where id = pg_temp.assignment_id()), 'draft', 'tutor starts with a private draft');
select is((public.create_assignment_draft(
  pg_temp.fixture_id(90), 'Algebra worksheet', 'Show all calculations.',
  pg_temp.fixture_id(92), 'Grade 10', now() + interval '7 days', '[]'::jsonb,
  p_client_request_id => pg_temp.fixture_id(93)
)).id, pg_temp.assignment_id(), 'retrying the same creation returns the original draft');

-- Storage metadata rows are test fixtures. RLS runs as it does for Storage.
insert into storage.objects (bucket_id, name, metadata) values
  ('assignment-files', pg_temp.asset('attachment-paper.pdf'), '{"mimetype":"application/pdf","size":90}'),
  ('assignment-files', pg_temp.asset('attachment-unpublished.pdf'), '{"mimetype":"application/pdf","size":90}'),
  ('assignment-memos', pg_temp.asset('ai-memo-marking.pdf'), '{"mimetype":"application/pdf","size":90}');

create function pg_temp.save_assignment(write_status public.assignment_status, expected integer, recipients uuid[])
returns public.assignments language sql as $$
  select public.finalize_assignment_publication(
    pg_temp.assignment_id(), 'Algebra worksheet', 'Show all calculations.',
    pg_temp.fixture_id(92), 'Grade 10', now() + interval '7 days', write_status,
    pg_temp.asset('attachment-paper.pdf'), pg_temp.asset('ai-memo-marking.pdf'),
    p_expected_revision => expected, p_student_ids => recipients, p_total_marks => 40
  )
$$;

select throws_ok(
  $$select pg_temp.save_assignment('published', 1, array[pg_temp.fixture_id(24), pg_temp.fixture_id(26)])$$,
  '42501', 'assignment_target_not_allocated_to_tutor', 'a tutor cannot publish to an unauthorised student'
);
select is((select status::text from public.assignments where id = pg_temp.assignment_id()), 'draft', 'invalid distribution rolls back publication');
select lives_ok(
  $$select pg_temp.save_assignment('draft', 1, array[pg_temp.fixture_id(24), pg_temp.fixture_id(25)])$$,
  'a draft persists multiple recipients, paper and memorandum'
);

select pg_temp.actor(4);
select is((select count(*) from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 0::bigint, 'selected learner cannot see a draft');
select is((select count(*) from storage.objects where name = pg_temp.asset('attachment-paper.pdf')), 0::bigint, 'draft paper cannot be read');

select pg_temp.actor(2);
select lives_ok(
  $$select pg_temp.save_assignment('published', 2, array[pg_temp.fixture_id(24), pg_temp.fixture_id(25)])$$,
  'tutor publishes to both allocated learners'
);
select results_eq(
  $$select (assignment).status::text, (assignment).total_marks, cardinality(student_ids), submission_count
    from public.get_assignment_distribution_library(pg_temp.assignment_id())$$,
  $$values ('published'::text, 40, 2, 0::bigint)$$,
  'library reread reflects published status, total marks, recipients and count'
);

select pg_temp.actor(4);
select is((select total_marks from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 40, 'first recipient sees published work and its total marks');
select is((select count(*) from public.assignments where id = pg_temp.assignment_id()), 0::bigint, 'student cannot read the raw row containing marking assets');
select is((select count(*) from storage.objects where bucket_id = 'assignment-files' and name = pg_temp.asset('attachment-paper.pdf')), 1::bigint, 'first recipient can read the distributed paper');
select is((select count(*) from storage.objects where name = pg_temp.asset('attachment-unpublished.pdf')), 0::bigint, 'student cannot read a staged replacement in the same folder');
select is((select count(*) from storage.objects where name = pg_temp.asset('ai-memo-marking.pdf')), 0::bigint, 'student cannot read the private memorandum');
select throws_ok($$select public.get_assignment_distribution_library()$$, '42501', 'assignment_staff_required', 'student cannot invoke the staff library');

select pg_temp.actor(5);
select is((select count(*) from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 1::bigint, 'second recipient sees the same assignment');
select pg_temp.actor(6);
select is((select count(*) from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 0::bigint, 'unselected learner in the same grade cannot see the assignment');
select is((select count(*) from storage.objects where name = pg_temp.asset('attachment-paper.pdf')), 0::bigint, 'unselected learner cannot read the paper');
select pg_temp.actor(3);
select is((select count(*) from storage.objects where name = pg_temp.asset('ai-memo-marking.pdf')), 0::bigint, 'another tutor cannot read the memorandum');

select pg_temp.actor(1);
select is(jsonb_array_length(public.get_assignment_distribution_options()->'learners') >= 3, true, 'admin can choose active learners without a tutor allocation');
select is((select count(*) from storage.objects where name = pg_temp.asset('ai-memo-marking.pdf')), 1::bigint, 'admin can read staff marking material');
select lives_ok($$select pg_temp.save_assignment('published', 3, array[pg_temp.fixture_id(24), pg_temp.fixture_id(26)])$$, 'admin can replace recipients on published work');
select pg_temp.actor(5);
select is((select count(*) from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 0::bigint, 'removed recipient loses assignment access');
select pg_temp.actor(6);
select is((select count(*) from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 1::bigint, 'new recipient gains assignment access');

reset role;
insert into public.assignment_submissions (assignment_id, student_id, status, text_answer)
values (pg_temp.assignment_id(), pg_temp.fixture_id(26), 'submitted', 'Worksheet response');
set local role authenticated;
select pg_temp.actor(6);
select ok(
  (select bool_and(not (to_jsonb(s) ? 'ai_assignment_snapshot_json'))
   from public.get_student_assignment_submissions() s where s.assignment_id = pg_temp.assignment_id()),
  'student submission reads omit the staff marking snapshot'
);

select pg_temp.actor(2);
insert into storage.objects (bucket_id, name, metadata)
values ('assignment-memos', pg_temp.asset('ai-memo-revised.pdf'), '{"mimetype":"application/pdf","size":100}');
select lives_ok(
  $$select public.finalize_assignment_publication(
    pg_temp.assignment_id(), 'Algebra worksheet', 'Show all calculations.',
    pg_temp.fixture_id(92), 'Grade 10', now() + interval '7 days', 'archived',
    pg_temp.asset('attachment-paper.pdf'), pg_temp.asset('ai-memo-revised.pdf'),
    p_expected_revision => 4, p_total_marks => 40
  )$$,
  'editing and archiving preserves the assignment and its recipients'
);
select results_eq(
  $$select (assignment).status::text, (assignment).memo_url, cardinality(student_ids), submission_count
    from public.get_assignment_distribution_library(pg_temp.assignment_id())$$,
  $$select 'archived'::text, pg_temp.asset('ai-memo-revised.pdf'), 2, 1::bigint$$,
  'archived work retains its active reference, distribution and submission count'
);
select results_eq(
  $$select ai_assignment_snapshot_json->>'marking_memo_path'
    from public.assignment_submissions where assignment_id = pg_temp.assignment_id()$$,
  $$select pg_temp.asset('ai-memo-marking.pdf')$$,
  'submitted work retains the memorandum version it was submitted against'
);
select ok(not public.can_remove_assignment_stage('assignment-memos', pg_temp.asset('ai-memo-marking.pdf')),
  'referenced older marking document cannot be removed by staging cleanup');
select pg_temp.actor(4);
select is((select count(*) from public.get_student_accessible_assignments() where id = pg_temp.assignment_id()), 0::bigint, 'archiving removes the published work');

reset role;
delete from public.assignment_student_targets where assignment_id = pg_temp.assignment_id();
set local role authenticated;
select pg_temp.actor(2);
select throws_ok(
  $$select pg_temp.save_assignment('published', 5, null)$$,
  '22023', 'assignment_recipients_required', 'losing the last recipient cannot turn individual work into grade-wide work'
);

select * from finish();
rollback;
