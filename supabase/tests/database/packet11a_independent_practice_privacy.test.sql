begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(11);

create function pg_temp.privacy_id(p_number integer)
returns uuid language sql immutable as $$
  select ('c0211000-0000-4000-8000-' || lpad(p_number::text, 12, '0'))::uuid
$$;

insert into public.profiles (id, role, email, full_name, account_status)
values
  (pg_temp.privacy_id(1), 'student', 'practice-privacy-delete@example.test', 'Erasure fixture', 'active'),
  (pg_temp.privacy_id(2), 'student', 'practice-privacy-expired@example.test', 'Expired fixture', 'active'),
  (pg_temp.privacy_id(3), 'student', 'practice-privacy-current@example.test', 'Recent fixture', 'active');

insert into public.organizations (id, name, type, status)
values (pg_temp.privacy_id(52), 'Independent practice erasure school', 'school', 'active');
insert into public.students (id, profile_id, grade, status, organization_id)
select pg_temp.privacy_id(10+n), pg_temp.privacy_id(n), 'Grade 9', 'active', pg_temp.privacy_id(52)
from generate_series(1, 3) n;

insert into public.subjects (id, name)
values (pg_temp.privacy_id(61), 'Independent practice erasure mathematics');
insert into public.curriculum_versions (id, subject_id, code, grade, name, valid_from)
values (pg_temp.privacy_id(62), pg_temp.privacy_id(61), 'ERASURE-FIXTURE', 'Grade 9', 'Erasure fixture', current_date);
insert into public.curriculum_areas (id, curriculum_version_id, code, name)
values (pg_temp.privacy_id(63), pg_temp.privacy_id(62), 'NUMBER', 'Number');
insert into public.curriculum_topics (id, curriculum_area_id, code, name)
values (pg_temp.privacy_id(64), pg_temp.privacy_id(63), 'FACTORS', 'Factors');
insert into public.curriculum_skills (id, subject_id, grade, strand, topic, skill_code, title)
values (pg_temp.privacy_id(65), pg_temp.privacy_id(61), 'Grade 9', 'Number', 'Factors', 'ERASURE-FIXTURE-FACTORS', 'Factors');
insert into public.grade9_skill_metadata (curriculum_skill_id, curriculum_version_id, curriculum_topic_id, valid_from)
values (pg_temp.privacy_id(65), pg_temp.privacy_id(62), pg_temp.privacy_id(64), current_date);
insert into public.question_items (id, curriculum_version_id, item_code)
values (pg_temp.privacy_id(66), pg_temp.privacy_id(62), 'Q.ERASURE.FIXTURE');
insert into public.question_versions (
  id, question_item_id, version_number, activity_type, cognitive_level, representation, prompt, answer_config, marks
)
values (
  pg_temp.privacy_id(67), pg_temp.privacy_id(66), 1, 'independent_practice', 'routine',
  'symbolic', 'Find the highest common factor of 12 and 18.', '{"type":"numeric","accepted":["6"]}', 1
);
insert into public.question_version_skill_links (question_version_id, skill_id, relationship_type)
values (pg_temp.privacy_id(67), pg_temp.privacy_id(65), 'primary');

create temporary view practice_privacy_fixtures as
select pg_temp.privacy_id(10+n) as student_id,
  pg_temp.privacy_id(20+n) as attempt_id,
  pg_temp.privacy_id(30+n) as session_id,
  pg_temp.privacy_id(40+n) as request_id,
  now() - case when n = 2 then interval '4 years' else interval '1 day' end as practice_at,
  item.id as item_id, version.id as version_id, skill_link.skill_id, metadata.curriculum_topic_id
from generate_series(1, 3) n
cross join public.question_items item
join public.question_versions version on version.question_item_id = item.id and version.version_number = 1
join public.question_version_skill_links skill_link on skill_link.question_version_id = version.id
  and skill_link.relationship_type = 'primary'
join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = skill_link.skill_id
where item.id = pg_temp.privacy_id(66);

insert into public.learning_attempts (id, student_id, question_version_id, attempt_number, response,
  status, is_correct, occurred_at, evaluated_at, created_at)
select attempt_id, student_id, version_id, 1, '{"answer":"6"}'::jsonb,
  'evaluated', true, practice_at, practice_at, practice_at
from practice_privacy_fixtures;

insert into public.independent_practice_sessions (id, student_id, topic_id, skill_id,
  initial_difficulty, question_limit, request_id, created_at, completed_at)
select session_id, student_id, curriculum_topic_id, skill_id, 1, 1, request_id, practice_at, practice_at
from practice_privacy_fixtures;

insert into public.independent_practice_questions (session_id, position, item_id, version_id, skill_id,
  reason, assigned_at, attempt_id)
select session_id, 1, item_id, version_id, skill_id, 'focus', practice_at, attempt_id
from practice_privacy_fixtures;

select is((select count(*) from public.independent_practice_questions q
  join practice_privacy_fixtures f on q.session_id = f.session_id and q.attempt_id = f.attempt_id),
  3::bigint, 'all fixtures start with questions pinned to submitted attempts');

-- Run the real DB stage with earlier external stages represented by fixture state.
insert into public.privacy_requests (id, subject_student_id, subject_profile_id, request_type,
  status, processing_state)
values (pg_temp.privacy_id(51), pg_temp.privacy_id(11), pg_temp.privacy_id(1), 'deletion', 'pending', 'storage_deleted');

set local role service_role;
select lives_ok($$select public.erase_student_privacy_data(pg_temp.privacy_id(51))$$,
  'student erasure succeeds with a submitted Independent Practice response');
reset role;

select is((select processing_state from public.privacy_requests where id = pg_temp.privacy_id(51)),
  'db_erased', 'erasure advances the database stage');
select is((select count(*) from public.independent_practice_questions where session_id = pg_temp.privacy_id(31)),
  0::bigint, 'erasure removes the subject practice question');
select is((select count(*) from public.independent_practice_sessions where id = pg_temp.privacy_id(31)),
  0::bigint, 'erasure removes the subject practice session');
select is((select count(*) from public.learning_attempts where id = pg_temp.privacy_id(21)),
  0::bigint, 'erasure removes the subject response');

select ok((private.execute_retention_cleanup(false) #>> '{eligible,learning_records,independent_practice_questions}')::integer >= 1,
  'retention preview counts expired practice questions');
select is((select count(*) from public.independent_practice_questions where session_id = pg_temp.privacy_id(32)),
  1::bigint, 'retention preview preserves the expired question');
select lives_ok($$select private.execute_retention_cleanup(true)$$,
  'retention cleanup succeeds with an expired practice question pinning a response');

create temporary view practice_privacy_remaining as
select fixture.student_id, student.id is not null as student_present,
  session.id is not null as session_present, question.attempt_id is not null as question_present,
  attempt.id is not null as attempt_present
from practice_privacy_fixtures fixture
left join public.students student on student.id = fixture.student_id
left join public.independent_practice_sessions session on session.id = fixture.session_id
left join public.independent_practice_questions question on question.session_id = fixture.session_id
left join public.learning_attempts attempt on attempt.id = fixture.attempt_id;

select ok((select student_present and not (session_present or question_present or attempt_present)
  from practice_privacy_remaining where student_id = pg_temp.privacy_id(12)),
  'retention erases the expired learning graph and retains the student record');
select ok((select student_present and session_present and question_present and attempt_present
  from practice_privacy_remaining where student_id = pg_temp.privacy_id(13)),
  'retention and subject erasure preserve the recent graph for another learner');

select * from finish();
rollback;
