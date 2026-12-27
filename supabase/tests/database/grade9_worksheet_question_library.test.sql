begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(12);

insert into auth.users(id,aud,role,email) values
('b9ab0000-0000-4000-8000-000000000001','authenticated','authenticated','worksheet-admin@example.test'),
('b9ab0000-0000-4000-8000-000000000002','authenticated','authenticated','worksheet-grade9@example.test'),
('b9ab0000-0000-4000-8000-000000000003','authenticated','authenticated','worksheet-grade8@example.test');
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status) values
('b9ab0000-0000-4000-8000-000000000011','b9ab0000-0000-4000-8000-000000000001','admin','worksheet-admin@example.test','Worksheet test admin','active'),
('b9ab0000-0000-4000-8000-000000000012','b9ab0000-0000-4000-8000-000000000002','student','worksheet-grade9@example.test','Worksheet test learner','active'),
('b9ab0000-0000-4000-8000-000000000013','b9ab0000-0000-4000-8000-000000000003','student','worksheet-grade8@example.test','Worksheet test grade 8','active');
insert into public.students(id,profile_id,grade,school,status) values
('b9ab0000-0000-4000-8000-000000000022','b9ab0000-0000-4000-8000-000000000012','Grade 9','Worksheet test school','active'),
('b9ab0000-0000-4000-8000-000000000023','b9ab0000-0000-4000-8000-000000000013','Grade 8','Worksheet test school','active');

create function pg_temp.worksheet_batch() returns jsonb language sql immutable as $$
  select jsonb_build_array(jsonb_build_object('digest',repeat('c',64),'sourceHash',repeat('b',64),
    'recordId','Q.INGEST.TEST.1#2','prompt','Expand the product of 3 and the sum of x and 5.',
    'topicCode','ALGEBRAIC-EXPRESSIONS'))
$$;

select is(private.publish_grade9_worksheet_questions(repeat('a',64),pg_temp.worksheet_batch()),
  '{"submitted":1,"available":1}'::jsonb,'release publishes a question-only version');
select is(private.publish_grade9_worksheet_questions(repeat('a',64),pg_temp.worksheet_batch()),
  '{"submitted":1,"available":1}'::jsonb,'retry keeps one published version');
select is((select count(*) from public.grade9_worksheet_question_sources where source_record_id='Q.INGEST.TEST.1#2'),
  1::bigint,'the same source record is stored once');
select throws_ok($$select private.publish_grade9_worksheet_questions(repeat('a',64),pg_temp.worksheet_batch() || pg_temp.worksheet_batch())$$,
  '22023','invalid_or_duplicate_worksheet_prompt','an incoming batch cannot repeat a digest');
select throws_ok($$select private.publish_grade9_worksheet_questions(repeat('a',64),
  jsonb_set(pg_temp.worksheet_batch(),'{0,memo}','"answer"'::jsonb))$$,
  '22023','invalid_or_duplicate_worksheet_prompt','memo data cannot pass the publication boundary');
select ok(not has_table_privilege('authenticated','public.grade9_worksheet_question_sources','select'), 'source evidence stays private');
select ok(not has_function_privilege('anon','public.get_my_grade9_worksheet_questions(text,integer)','execute'), 'anonymous access is denied');
select ok(not exists (select 1 from public.independent_practice_pool() p join public.grade9_worksheet_question_sources s on s.question_version_id=p.version_id),
  'ungraded worksheet prompts stay outside the marked practice pool');
select throws_ok($$
  insert into public.learning_attempts(student_id,question_version_id,attempt_number,response)
  select 'b9ab0000-0000-4000-8000-000000000022',question_version_id,1,'{"answer":"example"}'
  from public.grade9_worksheet_question_sources where source_record_id='Q.INGEST.TEST.1#2'
$$, '23514','worksheet_question_is_ungraded','worksheet prompts cannot create marked attempts');

set local role authenticated;
select set_config('request.jwt.claim.sub','b9ab0000-0000-4000-8000-000000000002',true);
select is(public.get_my_grade9_worksheet_questions('ALGEBRAIC-EXPRESSIONS')->>'total','1',
  'active Grade 9 learners can filter the released worksheet');
select is((public.get_my_grade9_worksheet_questions()->'questions'->0) - array['id','prompt','topic'], '{}'::jsonb,
  'learner response contains only display fields');
select set_config('request.jwt.claim.sub','b9ab0000-0000-4000-8000-000000000003',true);
select throws_ok($$select public.get_my_grade9_worksheet_questions()$$,'42501','not_authorized','Grade 8 learners cannot access the Grade 9 collection');

select * from finish();
rollback;
