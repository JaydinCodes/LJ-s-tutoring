begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select plan(16);

create temp view followthrough_versions as
select v.id, v.prompt, v.review_status, i.item_code, v.difficulty, v.cognitive_level, l.skill_id
from public.question_versions v
join public.question_items i on i.id = v.question_item_id
join public.question_version_skill_links l on l.question_version_id = v.id and l.relationship_type = 'primary'
where i.item_code like 'Q.G9.FOLLOWUP.%' and v.version_number = 1;

select is((select count(*) from followthrough_versions), 31::bigint, 'the original batch imports all 31 versions');
select is((select count(distinct skill_id) from followthrough_versions), 21::bigint, 'all 21 existing skills resolve');
select is((select count(*) from followthrough_versions where review_status = 'draft'), 31::bigint, 'every new version starts in draft');
select is_empty($$
  select id from followthrough_versions where cardinality(public.validate_question_version_for_approval(id)) <> 0
$$, 'all versions pass the existing approval validator');
select is_empty($$
  select v.id from followthrough_versions v
  left join public.question_hints hint on hint.question_version_id = v.id
  group by v.id having count(hint.id) <> 2
$$, 'every version has two hints');
select is_empty($$
  select id from followthrough_versions where id in (select version_id from public.independent_practice_pool())
$$, 'draft versions cannot enter the practice pool');

insert into auth.users(id, aud, role, email) values
  ('e2060000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'followthrough-reviewer@example.test'),
  ('e2060000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'followthrough-learner@example.test');

insert into public.profiles(id, auth_user_id, role, email, full_name, account_status) values
  ('e2060000-0000-4000-8000-000000000011', 'e2060000-0000-4000-8000-000000000001', 'admin',
    'followthrough-reviewer@example.test', 'Synthetic review fixture', 'active'),
  ('e2060000-0000-4000-8000-000000000012', 'e2060000-0000-4000-8000-000000000002', 'student',
    'followthrough-learner@example.test', 'Synthetic learner fixture', 'active');

insert into public.students(id, profile_id, grade, school, status) values
  ('e2060000-0000-4000-8000-000000000022', 'e2060000-0000-4000-8000-000000000012', 'Grade 9', 'Test school', 'active');

select set_config('followthrough.draft', (select id::text from followthrough_versions where item_code = 'Q.G9.FOLLOWUP.EXP-03'), true);
grant select on followthrough_versions to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select set_config('request.jwt.claim.sub', 'e2060000-0000-4000-8000-000000000002', true);
select throws_ok(
  $$select public.review_question_version_action(current_setting('followthrough.draft')::uuid, 'submit_for_review')$$,
  '42501', 'not_authorized', 'a learner cannot submit a draft for review'
);

select set_config('request.jwt.claim.sub', 'e2060000-0000-4000-8000-000000000001', true);
select public.review_question_version_action(id, 'submit_for_review', 'Rollback-only review fixture')
from followthrough_versions;

reset role;
select is_empty($$
  select id from followthrough_versions where id in (select version_id from public.independent_practice_pool())
$$, 'versions in review remain unavailable');

set local role authenticated;
select public.review_question_version_action(id, 'approve', 'Rollback-only review fixture')
from followthrough_versions;

reset role;
select is((select count(*) from followthrough_versions v
  where v.id in (select version_id from public.independent_practice_pool())), 31::bigint,
  'all 31 approved versions are eligible, including curriculum and assessment reservation checks');
select is((select count(*) from followthrough_versions v
  join public.question_review_events event on event.question_version_id = v.id
  where event.action = 'approved' and event.reviewer_id = 'e2060000-0000-4000-8000-000000000011'),
  31::bigint, 'approval is attributed to the authenticated reviewer');

set local role authenticated;
select set_config('request.jwt.claim.sub', 'e2060000-0000-4000-8000-000000000002', true);
select set_config('followthrough.session', public.start_my_independent_practice(
  'EXPONENTS', 3::smallint, 2::smallint, 'e2060000-0000-4000-8000-000000000025', 'G9-EXP-NEGATIVE-SCI', 'complex'
)::text, true);

select is(public.get_my_independent_practice(current_setting('followthrough.session')::uuid)#>>'{question,id}',
  current_setting('followthrough.draft'), 'the negative-exponent complex item loads in the real learner practice route');
select ok(not (
  (public.get_my_independent_practice(current_setting('followthrough.session')::uuid)->'question')
    ?| array['answerConfig','solution','correct','sourceAnswer']
), 'learner question excludes answers and working');
select ok(jsonb_array_length(public.open_my_independent_practice_hint(
    current_setting('followthrough.session')::uuid, 1::smallint, 0::smallint
  )#>'{question,hints}') = 1, 'the learner reveals the first hint through the existing practice RPC');

select set_config('followthrough.attempt', (
  select attempt_id::text from public.submit_my_independent_practice_attempt(
    current_setting('followthrough.session')::uuid, 1::smallint, current_setting('followthrough.draft')::uuid,
    '{"answer":"1/8"}'::jsonb, 30, 'e2060000-0000-4000-8000-000000000026'
  )
), true);
select is(public.get_my_independent_practice(current_setting('followthrough.session')::uuid)#>>'{feedback,solution}',
  null::text, 'submitting an answer alone does not reveal the worked solution');

reset role;
select set_config('request.jwt.claim.role', 'service_role', true);
select public.apply_automatic_learning_evaluation(current_setting('followthrough.attempt')::uuid, true, 1);
select ok(exists (
  select 1 from public.learning_attempts attempt
  join public.learning_attempt_skill_evidence evidence on evidence.learning_attempt_id = attempt.id
  where attempt.id = current_setting('followthrough.attempt')::uuid and attempt.evidence_context = 'formative'
    and evidence.is_target_skill and evidence.independence = 'assisted'
), 'the hint is reflected in formative evidence for the existing skill');

set local role authenticated;
select set_config('request.jwt.claim.role', 'authenticated', true);
select ok(public.get_my_independent_practice(current_setting('followthrough.session')::uuid)#>>'{feedback,solution}' is not null,
  'worked feedback becomes available after evaluation');

reset role;
select * from finish();
rollback;
