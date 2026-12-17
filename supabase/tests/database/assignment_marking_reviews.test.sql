begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.fixture(number integer) returns uuid language sql immutable as $$
  select ('ab520000-0000-4000-8000-' || lpad(number::text, 12, '0'))::uuid
$$;
create function pg_temp.actor(number integer) returns text language sql as $$
  select set_config('request.jwt.claim.sub', pg_temp.fixture(number)::text, true)
$$;

insert into auth.users (id, aud, role, email)
select pg_temp.fixture(n), 'authenticated', 'authenticated', 'review-' || n || '@example.test'
from generate_series(1,4) n;
insert into public.profiles (id, auth_user_id, role, email, full_name)
select pg_temp.fixture(n+10), pg_temp.fixture(n), role::public.user_role, 'review-' || n || '@example.test', 'Review tester ' || n
from (values (1,'admin'), (2,'student'), (3,'tutor'), (4,'tutor')) accounts(n,role);
insert into public.organizations(id,name,type) values (pg_temp.fixture(90),'Review test org','direct');
insert into public.students(id,profile_id,organization_id,grade,status)
values (pg_temp.fixture(22),pg_temp.fixture(12),pg_temp.fixture(90),'Grade 10','active');
insert into public.tutors(id,profile_id,status,approval_status)
select pg_temp.fixture(n+20),pg_temp.fixture(n+10),'active','approved' from generate_series(3,4) n;
insert into public.assignments (id, organization_id, title, grade, status, created_by, due_date, total_marks)
values (pg_temp.fixture(30),pg_temp.fixture(90),'Review maths','Grade 10','published',pg_temp.fixture(13),now()+interval '1 day',3);
insert into public.assignment_submissions (id, assignment_id, student_id, text_answer, ai_marks_awarded, ai_math_result_json)
values (pg_temp.fixture(41), pg_temp.fixture(30), pg_temp.fixture(22), 'x = 3', 33.33,
  '{"provisional":true,"questions":[{"id":"1.a","maxMarks":2,"marksAwarded":1,"flags":[]},{"id":"1.b","maxMarks":1,"marksAwarded":0,"flags":["uncertain"]}]}');

set local role authenticated;
select pg_temp.actor(3);
select throws_ok($$ select public.mark_assignment_submission(pg_temp.fixture(41), 50, 'Bypass', 'marked', '{}', true, true, 1) $$,
  '42501', 'tutor_approval_required', 'legacy release cannot bypass tutor approval');
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 1, 'publish') $$,
  '42501', 'tutor_approval_required', 'cannot publish before approval');
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 1, 'save', '{"1.a":2.01,"1.b":0}') $$,
  '23514', 'review_score_out_of_range', 'override cannot exceed question maximum');
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 1, 'approve', '{"1.a":1.25,"1.b":null}') $$,
  '23514', 'invalid_review_scores', 'a blank question requires a mark before approval');
select results_eq($$ select submission_revision, raw_total, max_total, percentage, scores, original_ai#>>'{questions,0,marksAwarded}'
  from public.save_assignment_marking_review(pg_temp.fixture(41), 1, 'save', '{"1.a":1.25,"1.b":0.5}', 'Check your signs.') $$,
  $$ select 2, 1.75::numeric, 3::numeric, 58.33::numeric, '{"1.a":1.25,"1.b":0.5}'::jsonb, '1'::text $$,
  'fractional adjustments recalculate without replacing original AI marks');

select pg_temp.actor(1);
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 2, 'approve', '{"1.a":1.25,"1.b":0.5}') $$,
  '42501', 'submission_review_not_allowed', 'an admin cannot approve in place of a tutor');
select pg_temp.actor(4);
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 2, 'approve', '{"1.a":1.25,"1.b":0.5}') $$,
  '42501', 'submission_review_not_allowed', 'an unrelated tutor cannot approve');
select pg_temp.actor(3);
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 1, 'approve', '{"1.a":1.25,"1.b":0.5}') $$,
  '40001', 'submission_revision_conflict', 'stale approval cannot overwrite a saved adjustment');
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 2, 'approve', '{"1.a":1.25,"1.b":0.5}', 'Check your signs.')).action,
  'approve', 'assigned tutor explicitly approves the adjusted marks and feedback');

select is((select count(*) from public.assignment_marking_reviews where submission_id = pg_temp.fixture(41)),
  2::bigint, 'the assigned tutor can read marking review history');
select pg_temp.actor(4);
select is((select count(*) from public.assignment_marking_reviews where submission_id = pg_temp.fixture(41)),
  0::bigint, 'an unrelated tutor cannot read marking review history');
select pg_temp.actor(1);
select is((select count(*) from public.assignment_marking_reviews where submission_id = pg_temp.fixture(41)),
  2::bigint, 'an admin can read marking review history');

select pg_temp.actor(2);
select is((select count(*) from public.assignment_marking_reviews where submission_id = pg_temp.fixture(41)),
  0::bigint, 'a learner cannot read private marking review history');
select results_eq($$ select marks_awarded, feedback from public.get_student_assignment_submissions() where id = pg_temp.fixture(41) $$,
  $$ select null::numeric, null::text $$, 'approval alone does not release the result');
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 3, 'publish') $$,
  '42501', 'submission_review_not_allowed', 'a learner cannot publish an approved result');
select pg_temp.actor(1);
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 3, 'publish', '{"1.a":2,"1.b":1}', 'Not approved')).action,
  'publish', 'admin may publish only the previously approved version');
select pg_temp.actor(2);
select results_eq($$ select marks_awarded, feedback, rubric_scores_json from public.get_student_assignment_submissions() where id = pg_temp.fixture(41) $$,
  $$ select 58.33::numeric, 'Check your signs.'::text, '{"1.a":1.25,"1.b":0.5}'::jsonb $$, 'only tutor-approved marks and feedback are published');

select pg_temp.actor(3);
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 4, 'reopen', null, null, 'Check second page')).action,
  'reopen', 'published work can enter controlled re-marking with a reason');
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 5, 'publish') $$,
  '42501', 'tutor_approval_required', 'reopened review cannot publish without fresh tutor approval');
select throws_ok($$ select public.mark_assignment_submission(pg_temp.fixture(41), 99, 'Unapproved change', 'marked', '{}', false, false, 5) $$,
  '42501', 'tutor_approval_required', 'legacy marking cannot withdraw or replace the published result during re-marking');
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 5, 'reject', null, null, 'Second look needed')).action,
  'reject', 'rejection is recorded without replacing the published mark');
select throws_ok($$ select public.save_assignment_marking_review(pg_temp.fixture(41), 6, 'publish') $$,
  '42501', 'tutor_approval_required', 'a rejected review cannot publish');

select pg_temp.actor(2);
select results_eq($$ select marks_awarded, feedback from public.get_student_assignment_submissions() where id = pg_temp.fixture(41) $$,
  $$ select 58.33::numeric, 'Check your signs.'::text $$, 're-marking and rejection leave the last approved publication intact');

select pg_temp.actor(3);
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 6, 'reopen', null, null, 'Reconsider second question')).action,
  'reopen', 'tutor reopens the rejected review');
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 7, 'approve', '{"1.a":2,"1.b":0}', '')).action,
  'approve', 'tutor can approve a revised mark with feedback explicitly cleared');
select is((public.save_assignment_marking_review(pg_temp.fixture(41), 8, 'publish')).action,
  'publish', 'tutor can publish the approved replacement');
select pg_temp.actor(2);
select results_eq($$ select marks_awarded, feedback from public.get_student_assignment_submissions() where id = pg_temp.fixture(41) $$,
  $$ select 66.67::numeric, null::text $$, 'the replacement does not revive the old feedback');

select * from finish();
rollback;