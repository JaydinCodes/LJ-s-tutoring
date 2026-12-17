begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.fixture(n integer) returns uuid language sql immutable as $$
  select ('ab510000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid
$$;
create function pg_temp.actor(n integer) returns void language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.fixture(n)::text, true);
$$;
create function pg_temp.file_path(attempt integer, digest text, extension text) returns text language sql as $$
  select pg_temp.fixture(22)::text || '/' || pg_temp.fixture(30)::text || '/' || pg_temp.fixture(attempt)::text
    || '/' || repeat(digest, 64) || '/submission.' || extension
$$;
create function pg_temp.answer_hash() returns text language sql as $$
  select encode(extensions.digest('My working'::text, 'sha256'), 'hex')
$$;
create function pg_temp.marking_path(n integer, filename text) returns text language sql as $$
  select pg_temp.fixture(30)::text || '/staging/' || pg_temp.fixture(n)::text || '/' || filename
$$;
create function pg_temp.pages() returns jsonb language sql as $$
  select jsonb_build_array(jsonb_build_object('storage_key', pg_temp.file_path(41, 'b', 'pdf'),
    'original_filename', 'page-two.pdf', 'mime_type', 'application/pdf', 'size_bytes', 50))
$$;
create function pg_temp.commit_pages() returns setof uuid language sql as $$
  select submission_id from public.submit_assignment_submission(pg_temp.fixture(30), pg_temp.fixture(41),
    pg_temp.file_path(41, 'a', 'jpg'), pg_temp.file_path(41, 'a', 'jpg'), 'page-one.jpg', 'image/jpeg', 50, 'My working')
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.fixture(n), 'authenticated', 'authenticated', 'submit-' || n || '@example.test'
from generate_series(1,5) n;
insert into public.profiles (id, auth_user_id, role, email, full_name)
select pg_temp.fixture(n+10), pg_temp.fixture(n), role::public.user_role, 'submit-' || n || '@example.test', 'Submission tester ' || n
from (values (1,'admin'), (2,'student'), (3,'student'), (4,'tutor'), (5,'tutor')) p(n,role);
insert into public.organizations(id,name,type) values (pg_temp.fixture(90),'Submission test org','direct');
insert into public.students(id,profile_id,organization_id,grade,status)
select pg_temp.fixture(n+20),pg_temp.fixture(n+10),pg_temp.fixture(90),'Grade 10','active' from generate_series(2,3) n;
insert into public.tutors(id,profile_id,status,approval_status)
select pg_temp.fixture(n+20),pg_temp.fixture(n+10),'active','approved' from generate_series(4,5) n;
insert into public.organization_members (organization_id,profile_id,org_role)
select pg_temp.fixture(90),pg_temp.fixture(n+10),'tutor' from generate_series(4,5) n
on conflict do nothing;
insert into public.subjects (id, name, grade) values (pg_temp.fixture(91), 'Mathematics', 'Marking test');
insert into public.assignments (id, organization_id, title, grade, status, created_by, due_date, allow_resubmissions, subject_id, attachment_url, memo_url, total_marks)
values (pg_temp.fixture(30),pg_temp.fixture(90),'Handwritten homework','Grade 10','published',pg_temp.fixture(14),now()+interval '1 day',false,
  pg_temp.fixture(91),pg_temp.marking_path(80,'paper.pdf'),pg_temp.marking_path(80,'ai-memo-key.pdf'),10);
insert into public.assignment_student_targets (assignment_id,student_id) values (pg_temp.fixture(30),pg_temp.fixture(22));

set local role authenticated;
select pg_temp.actor(2);
select throws_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30), pg_temp.fixture(41),
  pg_temp.file_path(41,'a','jpg'),'page-one.jpg','image/jpeg',5000000,repeat('a',64),'My working',pg_temp.answer_hash(),
  jsonb_set(pg_temp.pages(),'{0,size_bytes}','5000000'))$$,
  '23514','submission_files_too_large','combined file size is enforced before reserving');
select throws_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30), pg_temp.fixture(41),
  pg_temp.file_path(41,'a','jpg'),'page-one.jpg','image/png',50,repeat('a',64),'My working',pg_temp.answer_hash(),pg_temp.pages())$$,
  '23514','submission_file_type_not_allowed','declared file type must match path extension');
select lives_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30), pg_temp.fixture(41),
  pg_temp.file_path(41,'a','jpg'),'page-one.jpg','image/jpeg',50,repeat('a',64),'My working',pg_temp.answer_hash(),pg_temp.pages())$$,
  'reserve both pages and a typed answer');
select throws_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30), pg_temp.fixture(41),
  pg_temp.file_path(41,'a','jpg'),'page-one.jpg','image/jpeg',50,repeat('a',64),'My working',pg_temp.answer_hash(),'[]')$$,
  '23505','submission_retry_payload_mismatch','a retry cannot change the reserved pages');

insert into storage.objects(bucket_id,name,metadata,user_metadata)
values ('assignment-submissions',pg_temp.file_path(41,'a','jpg'),'{"mimetype":"image/jpeg","size":50}',
  jsonb_build_object('sha256',repeat('a',64)));
select throws_ok($$select pg_temp.commit_pages()$$,'P0002','submission_file_not_found','a partial upload cannot create a submission');
insert into storage.objects(bucket_id,name,metadata,user_metadata)
values ('assignment-submissions',pg_temp.file_path(41,'b','pdf'),'{"mimetype":"application/pdf","size":50}',
  jsonb_build_object('sha256',repeat('b',64)));
select is((select count(*) from storage.objects where name = pg_temp.file_path(41,'b','pdf')),0::bigint,'uncommitted pages cannot be signed or downloaded');

select pg_temp.actor(3);
select ok(not public.can_write_uncommitted_assignment_submission_storage(pg_temp.file_path(41,'b','pdf')), 'another learner cannot upload into this attempt');
select pg_temp.actor(2);
select results_eq($$select pg_temp.commit_pages()$$, $$select pg_temp.fixture(41)$$, 'commit creates one version');
select results_eq($$select pg_temp.commit_pages()$$, $$select pg_temp.fixture(41)$$, 'repeat commit returns the same version');
select results_eq(
  $$select version_number,is_latest,is_late,text_answer,additional_files,submitted_at is not null
    from public.get_student_assignment_submissions() where assignment_id=pg_temp.fixture(30)$$,
  $$select 1,true,false,'My working'::text,pg_temp.pages(),true$$,
  'student receives both files, text, version and server timestamp');
select is((select count(*) from storage.objects where name = pg_temp.file_path(41,'b','pdf')),1::bigint,'owner may read the committed second page');

select pg_temp.actor(3);
select is((select count(*) from storage.objects where name = pg_temp.file_path(41,'b','pdf')),0::bigint,'other learner cannot read a committed page');
select pg_temp.actor(5);
select is((select count(*) from storage.objects where name = pg_temp.file_path(41,'b','pdf')),0::bigint,'another tutor cannot read a committed page');
select pg_temp.actor(4);
select is((select count(*) from storage.objects where name = pg_temp.file_path(41,'b','pdf')),1::bigint,'assignment tutor can read all committed pages');

select pg_temp.actor(2);
select throws_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30),pg_temp.fixture(42),
  null,null,null,null,null,'My working',pg_temp.answer_hash())$$,
  '42501','assignment_resubmissions_disabled','resubmissions are checked before upload');
reset role;
update public.assignments set allow_resubmissions=true,due_date=now()-interval '1 hour' where id=pg_temp.fixture(30);
set local role authenticated;
select pg_temp.actor(2);
select is((select count(*) from public.get_student_accessible_assignments() where id=pg_temp.fixture(30)),1::bigint,'the learner can see past-due work');
select throws_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30),pg_temp.fixture(42),
  null,null,null,null,null,'My working',pg_temp.answer_hash())$$,
  '42501','assignment_not_open_for_submission','late work is blocked when the setting is off');
reset role;
update public.assignments set allow_late_submissions=true where id=pg_temp.fixture(30);
set local role authenticated;
select pg_temp.actor(2);
select lives_ok($$select public.begin_assignment_submission_pages(pg_temp.fixture(30),pg_temp.fixture(42),
  null,null,null,null,null,'My working',pg_temp.answer_hash())$$,'late text-only resubmission allowed by settings');
select lives_ok($$select public.submit_assignment_submission(pg_temp.fixture(30),pg_temp.fixture(42),
  null,null,null,null,null,'My working')$$,'late version is accepted');
select results_eq(
  $$select version_number,is_latest,is_late from public.get_student_assignment_submissions()
    where assignment_id=pg_temp.fixture(30) order by version_number$$,
  $$values (1,false,false),(2,true,true)$$,
  'only the newest version is current and a deadline change does not reclassify the old version');

reset role;
update public.assignments set attachment_url = pg_temp.marking_path(81,'paper.pdf'), memo_url = pg_temp.marking_path(81,'ai-memo-key.pdf')
where id = pg_temp.fixture(30);
select results_eq($$select ai_assignment_snapshot_json->>'is_mathematics', ai_assignment_snapshot_json->>'question_paper_path', ai_assignment_snapshot_json->>'marking_memo_path'
  from public.assignment_submissions where id = pg_temp.fixture(42)$$,
  $$select 'true'::text, pg_temp.marking_path(80,'paper.pdf'), pg_temp.marking_path(80,'ai-memo-key.pdf')$$,
  'replacing the assignment documents does not change the maths snapshot');
set local role authenticated;
select pg_temp.actor(4);
select ok(not public.can_remove_assignment_stage('assignment-files', pg_temp.marking_path(80,'paper.pdf')), 'staff cannot remove a paper pinned to a submission');
select ok(not public.can_remove_assignment_stage('assignment-memos', pg_temp.marking_path(80,'ai-memo-key.pdf')), 'staff cannot remove a pinned memo');
select ok(public.can_remove_assignment_stage('assignment-files', pg_temp.marking_path(82,'unused.pdf')), 'unreferenced staging files remain removable');
select throws_ok($$select public.finish_math_grading_job(pg_temp.fixture(42), pg_temp.fixture(99), null, 'math_references_unavailable')$$,
  '42501', 'permission denied for function finish_math_grading_job', 'only the service worker may finish a maths job');

select pg_temp.actor(2);
select ok(public.enqueue_ai_grading(pg_temp.fixture(42)), 'learner queues their maths submission');
reset role;
set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select is((public.claim_ai_grading_job(pg_temp.fixture(42))).id, pg_temp.fixture(42), 'worker can claim maths job');
select is((public.claim_ai_grading_job(pg_temp.fixture(42))).id, null::uuid, 'concurrent invocation cannot claim the leased job');
select ok(not public.finish_math_grading_job(pg_temp.fixture(42), pg_temp.fixture(99), null, 'math_references_unavailable'), 'stale token cannot finalize a job');
select ok(public.finish_math_grading_job(pg_temp.fixture(42),
  (select ai_job_claim_token from public.assignment_submissions where id = pg_temp.fixture(42)),
  '{"provisional":true,"questions":[{"id":"1","marksAwarded":6.5}],"percentage":65,"confidence":70,"feedback":"Check question 1.","modelVersion":"mock-v1","estimatedCostUsd":0.002}'::jsonb,
  null), 'valid claim persists the provisional result and provider metadata');
select is((public.claim_ai_grading_job(pg_temp.fixture(42))).id, null::uuid, 'completed maths job cannot be claimed again');
reset role;
select set_config('request.jwt.claims', '{}', true);
set local role authenticated;
select pg_temp.actor(4);
select results_eq($$select ai_grading_status, ai_marks_awarded, ai_math_result_json->>'modelVersion', ai_math_result_json->>'estimatedCostUsd',
  marks_awarded, feedback, marks_released, feedback_released from public.assignment_submissions where id = pg_temp.fixture(42)$$,
  $$select 'completed'::text, 65::numeric,'mock-v1'::text,'0.002'::text,null::numeric,null::text,false,false$$,
  'tutor sees the draft and usage but final marks, feedback and release remain unchanged');
select pg_temp.actor(2);
select is((select count(*) from public.assignment_submissions where id = pg_temp.fixture(42)), 0::bigint, 'learners cannot read the raw AI result');
select results_eq($$select marks_awarded, feedback, rubric_scores_json from public.get_student_assignment_submissions() where id = pg_temp.fixture(42)$$,
  $$select null::numeric, null::text, '{}'::jsonb$$, 'the student projection stays unreleased');

select * from finish();
rollback;
