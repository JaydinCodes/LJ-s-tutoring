begin;

select no_plan();

select is(
  (select count(*) from public.curriculum_topics topic
   join public.curriculum_areas area on area.id = topic.curriculum_area_id
   join public.curriculum_versions version on version.id = area.curriculum_version_id
   where version.code = 'CAPS-MATH-G9-2026' and topic.term = 2
     and topic.code in ('ALGEBRAIC-EXPRESSIONS', 'ALGEBRAIC-EQUATIONS', 'FUNCTIONS-RELATIONSHIPS')),
  3::bigint,
  'the complete Grade 9 Term 2 DBE CAPS topic sequence is mapped'
);

select is(
  (select count(*) from public.grade9_skill_metadata metadata
   join public.curriculum_versions version on version.id = metadata.curriculum_version_id
   join public.curriculum_skills skill on skill.id = metadata.curriculum_skill_id
   where version.code = 'CAPS-MATH-G9-2026' and metadata.term = 2 and metadata.valid_until is null and skill.is_active),
  20::bigint,
  'all 20 Grade 9 Term 2 atomic skills mapped under CAPS-MATH-G9-2026 are active canonical skills'
);

select ok(
  exists (
    select 1 from public.skill_prerequisites dependency
    join public.curriculum_skills target on target.id = dependency.skill_id
    join public.curriculum_skills prerequisite on prerequisite.id = dependency.prerequisite_skill_id
    where target.skill_code = 'G9.ALG.LANGUAGE'
      and prerequisite.skill_code = 'G8-ALG-LANGUAGE-TERMS'
  ),
  'Algebraic language points to the targeted Grade 8 algebra bridge'
);

select ok(
  exists (
    select 1 from public.skill_prerequisites dependency
    join public.curriculum_skills target on target.id = dependency.skill_id
    join public.curriculum_skills prerequisite on prerequisite.id = dependency.prerequisite_skill_id
    where target.skill_code = 'G9.EQN.EXPONENTIAL'
      and prerequisite.skill_code = 'G9-EXP-LAWS-EXTENDED'
  ),
  'Exponential equations link back to Grade 9 Term 1 exponent laws'
);

select ok(
  exists (
    select 1 from public.skill_prerequisites dependency
    join public.curriculum_skills target on target.id = dependency.skill_id
    join public.curriculum_skills prerequisite on prerequisite.id = dependency.prerequisite_skill_id
    where target.skill_code = 'G9.FUNC.RULE_FROM_TABLE'
      and prerequisite.skill_code = 'G9-PAT-GENERAL-RULE'
  ),
  'Functions and relationships link back to Grade 9 Term 1 linear patterns'
);

select is(
  (select count(*) from public.topic_mastery_policies
   where code in ('G9-T2-ALG-EXPR-MASTERY', 'G9-T2-ALG-EQN-MASTERY', 'G9-T2-FUNC-MASTERY')
     and review_status = 'draft'),
  3::bigint,
  'all three Grade 9 Term 2 topic mastery policies are seeded as drafts'
);

select is(
  (select count(*) from public.learning_assessment_definitions
   where code like 'G9-T2-%' and term = 2 and review_status = 'draft'),
  13::bigint,
  'Term 2 entry baseline, topic pathways and independent reassessment forms are represented as drafts'
);

select ok(
  not has_function_privilege('anon', 'public.get_my_grade9_learning_journey(smallint)', 'execute'),
  'anon cannot execute the multi-term learner journey RPC'
);

select ok(
  has_function_privilege('authenticated', 'public.get_my_grade9_learning_journey(smallint)', 'execute'),
  'authenticated can execute the multi-term learner journey RPC'
);

select ok(
  not has_function_privilege('anon', 'public.get_grade9_learning_journey_readiness(smallint)', 'execute'),
  'anon cannot execute the admin readiness RPC'
);

-- Student fixture verifies Term 2 journey, topic map and context RPCs without
-- leaking unpublished drafts.
insert into auth.users(id, aud, role, email, created_at, updated_at)
  values('fa260000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'term2-student@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role)
  values('fa260000-0000-4000-8000-000000000002', 'fa260000-0000-4000-8000-000000000001', 'Term 2 student fixture', 'term2-student@example.test', 'student');
insert into public.students(id, profile_id, grade, school, status)
  values('fa260000-0000-4000-8000-000000000003', 'fa260000-0000-4000-8000-000000000002', 'Grade 9', 'Fixture High', 'active');

select set_config('request.jwt.claim.sub', 'fa260000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"fa260000-0000-4000-8000-000000000001","role":"authenticated","aal":"aal1"}', true);
set local role authenticated;

select is(
  jsonb_array_length(public.get_my_grade9_learning_journey(2::smallint)->'topics'),
  3,
  'Term 2 journey projects all three Term 2 topics'
);

select is(
  (public.get_my_grade9_learning_journey(2::smallint)->>'contentAvailable')::boolean,
  false,
  'Term 2 journey stays unpublished until content is explicitly approved'
);

select ok(
  (public.get_my_grade9_learning_journey(1::smallint)->'availableTerms') @> '[1, 2]'::jsonb,
  'Term 1 journey advertises both Term 1 and Term 2 as available terms'
);

select is(
  jsonb_array_length(public.get_my_grade9_topic_learning_map('FUNCTIONS-RELATIONSHIPS')->'skills'),
  3,
  'Term 2 topic map projects the three Functions and Relationships skills'
);

select lives_ok(
  $$select public.set_my_grade9_learning_context('ALGEBRAIC-EXPRESSIONS', null, null)$$,
  'student can select a Term 2 topic in learning journey context'
);

select throws_ok(
  $$select public.get_grade9_learning_journey_readiness(2::smallint)$$,
  '42501', null,
  'a student cannot read admin Term 2 journey readiness'
);

select throws_ok(
  $$select public.get_grade9_term2_content_qa()$$,
  '42501', null,
  'a student cannot read admin Term 2 instructional QA'
);

select throws_ok(
  $$select public.get_grade9_term2_assessment_content_qa()$$,
  '42501', null,
  'a student cannot read admin Term 2 formal assessment QA'
);

reset role;

-- Admin fixture verifies Term 2 readiness, instructional QA, formal QA, and
-- disposable-fixture publication validation across all 13 Term 2 forms.
insert into auth.users(id, aud, role, email, created_at, updated_at)
  values('fa260000-0000-4000-8000-000000000011', 'authenticated', 'authenticated', 'term2-admin@example.test', now(), now());
insert into public.profiles(id, auth_user_id, full_name, email, role)
  values('fa260000-0000-4000-8000-000000000012', 'fa260000-0000-4000-8000-000000000011', 'Term 2 admin fixture', 'term2-admin@example.test', 'admin');

select set_config('request.jwt.claim.sub', 'fa260000-0000-4000-8000-000000000011', true);
select set_config('request.jwt.claims', '{"sub":"fa260000-0000-4000-8000-000000000011","role":"authenticated","aal":"aal2"}', true);
set local role authenticated;

select is(
  jsonb_array_length(public.get_grade9_learning_journey_readiness(2::smallint)),
  3,
  'admin readiness reports all three Grade 9 Term 2 topics'
);

select is(
  jsonb_array_length(public.get_grade9_term2_assessment_content_coverage()),
  13,
  'admin assessment coverage reports all 13 draft Term 2 definitions'
);

select is(
  jsonb_array_length(public.get_grade9_term2_assessment_content_qa()),
  13,
  'admin formal QA reports all 13 Term 2 forms'
);

select is(
  (select coalesce(sum((row->>'questionCount')::integer), 0)
   from jsonb_array_elements(public.get_grade9_term2_assessment_content_qa()) row),
  204::bigint,
  'all 204 formal questions are linked across the 13 Term 2 definitions'
);

select is(
  (select coalesce(sum((row->>'invalidQuestionCount')::integer), 0)
   from jsonb_array_elements(public.get_grade9_term2_assessment_content_qa()) row),
  0::bigint,
  'every linked Term 2 formal question passes answer-config validation'
);

select is(
  jsonb_array_length(public.get_grade9_term2_content_qa()->'lessons'),
  25,
  'admin Term 2 QA reports all 25 draft lessons (20 Grade 9 + 5 Grade 8 bridges)'
);

select is(
  jsonb_array_length(public.get_grade9_term2_content_qa()->'practice'),
  25,
  'admin Term 2 QA reports all 25 draft two-stage practice activities'
);

-- Disposable-fixture check: approve Term 2 formal questions, policies and
-- definitions through the real review RPCs, then verify all 13 forms pass
-- Postgres publication validation and independent-form publication checks.
do $$
declare
  v_id uuid;
begin
  for v_id in
    select v.id
    from public.question_versions v
    join public.question_items i on i.id = v.question_item_id
    where i.item_code like 'Q.G9.T2F.%' and v.review_status = 'draft'
  loop
    perform public.review_question_version_action(v_id, 'submit_for_review', 'Disposable Term 2 pgTAP check');
    perform public.review_question_version_action(v_id, 'approve', 'Disposable Term 2 pgTAP check');
  end loop;

  for v_id in
    select id from public.topic_mastery_policies
    where code like 'G9-T2-%' and review_status = 'draft'
  loop
    perform public.review_topic_mastery_policy_action(v_id, 'submit_for_review', 'Disposable Term 2 pgTAP check');
    perform public.review_topic_mastery_policy_action(v_id, 'approve', 'Disposable Term 2 pgTAP check');
  end loop;

  for v_id in
    select id from public.learning_assessment_definitions
    where code like 'G9-T2-%' and review_status = 'draft'
  loop
    perform public.review_learning_assessment_action(v_id, 'submit_for_review', 'Disposable Term 2 pgTAP check');
    perform public.review_learning_assessment_action(v_id, 'approve', 'Disposable Term 2 pgTAP check');
    perform public.publish_learning_assessment_form(v_id);
  end loop;
end;
$$;

select is(
  (select count(*) from jsonb_array_elements(public.get_grade9_term2_assessment_content_qa()) row
   where (row->'publicationValidation'->>'valid')::boolean = true),
  13::bigint,
  'all 13 Term 2 formal forms pass database critical-skill, reasoning and independence publication checks'
);

reset role;

select is(
  (select count(*) from public.question_items where item_code ~ '^Q\.G[89]\.T2\.PRACTICE\.'),
  100::bigint,
  'all 100 Grade 9 Term 2 practice question items are persisted as drafts'
);

select is(
  (select count(*) from public.question_versions v join public.question_items i on i.id = v.question_item_id where i.item_code ~ '^Q\.G[89]\.T2\.PRACTICE\.' and v.review_status = 'draft'),
  100::bigint,
  'every Grade 9 Term 2 practice question version stays in draft until reviewed'
);

select is(
  (select count(*) from public.question_items where item_code like 'Q.G9.T2F.%'),
  204::bigint,
  'all 204 Grade 9 Term 2 formal assessment items are persisted'
);

select * from finish();
rollback;
