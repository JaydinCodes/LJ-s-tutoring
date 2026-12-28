begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.id(n integer) returns uuid language sql immutable as $$
  select ('cd706000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;

insert into auth.users(id,aud,role,email)
values (pg_temp.id(1),'authenticated','authenticated','guided-learner@example.test'),
       (pg_temp.id(2),'authenticated','authenticated','guided-admin@example.test');
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status)
values (pg_temp.id(11),pg_temp.id(1),'student','guided-learner@example.test','Guided learner','active'),
       (pg_temp.id(12),pg_temp.id(2),'admin','guided-admin@example.test','Guided test release authority','active');
insert into public.students(id,profile_id,grade,school,status)
values (pg_temp.id(21),pg_temp.id(11),'Grade 9','Guided test school','active');

-- Choose approved versions of real authored items across the four topic families.
-- Fresh migrations can seed them as drafts before the first platform admin exists.
update public.question_versions v
set review_status = 'approved', reviewed_by = pg_temp.id(12), reviewed_at = now()
from public.question_items item
where item.id = v.question_item_id and v.review_status = 'draft' and item.item_code in (
  'Q.G9.PRACTICE.G9-NUM-WHOLE-HCF-LCM.1', 'Q.G9.PRACTICE.G9.ALG.FACTOR.DOTS.1',
  'Q.G9.PRACTICE.G9.FUNC.INPUT_OUTPUT.1', 'Q.G9.PRACTICE.G9-GEOM-LINES-REASONS.1'
);

-- Four test-only records exercise exact thinking levels and equal-difficulty
-- selection, even when the released bank has sparse L1/L4 coverage.
create temp view guided_variants as
select * from (values
  (30,'knowledge','Which number is a factor of every whole number?',
    '{"type":"multiple_choice","options":{"A":"0","B":"1","C":"2","D":"3"},"correct_option":"B","distractor_explanations":{"A":"A divisor cannot be zero.","C":"Two only divides even numbers.","D":"Three does not divide every whole number."}}',
    'Every whole number is a multiple of one.'),
  (31,'knowledge','Which positive number divides both 5 and 7?',
    '{"type":"numeric","accepted":["1"]}', 'One is the only common positive divisor.'),
  (32,'complex','An alarm rings every 8 minutes and another every 12. How many times do they ring together in the hour after a joint ring?',
    '{"type":"numeric","accepted":["2"]}', 'They ring together after 24 and 48 minutes.'),
  (33,'problem_solving','A courier must revisit two depots every 10 and 15 minutes. Find the shortest cycle for a return to both and state its length in minutes.',
    '{"type":"numeric","accepted":["30"]}', 'The first shared positive multiple of 10 and 15 is 30.')
) seed(number, level, prompt, config, solution);

insert into public.question_items(id,curriculum_version_id,item_code,source_tier)
select pg_temp.id(number), curriculum.id, 'Q.G9.PRACTICE.TEST.GUIDED.' || number, 'Odysseus_authored'
from guided_variants cross join public.curriculum_versions curriculum where curriculum.code = 'CAPS-MATH-G9-2026';
insert into public.question_versions(
  id,question_item_id,version_number,activity_type,cognitive_level,representation,difficulty,prompt,
  answer_config,solution,marks,review_status,reviewed_by,reviewed_at
)
select pg_temp.id(number + 10),pg_temp.id(number),1,'independent_practice',level::public.caps_cognitive_level,
  'verbal',1,prompt,config::jsonb,solution,1,'approved',pg_temp.id(12),now()
from guided_variants;
insert into public.question_version_skill_links(question_version_id,skill_id,relationship_type)
select pg_temp.id(number + 10),skill.id,'primary'
from guided_variants cross join public.curriculum_skills skill where skill.skill_code = 'G9-NUM-WHOLE-HCF-LCM';

create function pg_temp.start_run(n integer, topic text, skill text, level public.caps_cognitive_level)
returns uuid language sql as $$
  select public.start_my_independent_practice(topic, 1::smallint, 3::smallint, pg_temp.id(n), skill, level)
$$;

select ok(not has_function_privilege('authenticated','private.eligible_independent_practice_versions()','execute'),
  'learner cannot read the private eligible version list');
select ok(not has_function_privilege('authenticated',
  'private.independent_practice_hint_limit(public.independent_practice_questions)','execute'),
  'learner cannot call the internal hint policy');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub',pg_temp.id(1)::text,true);
select set_config('guided.number',pg_temp.start_run(100,'WHOLE-NUMBERS','G9-NUM-WHOLE-HCF-LCM','routine')::text,true);
select set_config('guided.algebra',pg_temp.start_run(101,'ALGEBRAIC-EXPRESSIONS','G9.ALG.FACTOR.DOTS','routine')::text,true);
select set_config('guided.function',pg_temp.start_run(102,'FUNCTIONS-RELATIONSHIPS','G9.FUNC.INPUT_OUTPUT','routine')::text,true);
select set_config('guided.geometry',pg_temp.start_run(103,'GEOMETRY-OF-STRAIGHT-LINES','G9-GEOM-LINES-REASONS','routine')::text,true);
select set_config('guided.l1',pg_temp.start_run(104,'WHOLE-NUMBERS','G9-NUM-WHOLE-HCF-LCM','knowledge')::text,true);
select set_config('guided.l3',pg_temp.start_run(105,'WHOLE-NUMBERS','G9-NUM-WHOLE-HCF-LCM','complex')::text,true);
select set_config('guided.l4',pg_temp.start_run(106,'WHOLE-NUMBERS','G9-NUM-WHOLE-HCF-LCM','problem_solving')::text,true);

select results_eq(
  $$select public.get_my_independent_practice(current_setting('guided.' || topic)::uuid)#>>'{question,skillCode}'
    from (values (1,'number'),(2,'algebra'),(3,'function'),(4,'geometry')) expected(position,topic) order by position$$,
  $$values ('G9-NUM-WHOLE-HCF-LCM'),('G9.ALG.FACTOR.DOTS'),('G9.FUNC.INPUT_OUTPUT'),('G9-GEOM-LINES-REASONS')$$,
  'number, algebra, function and geometry select the actual mapped skills'
);
select results_eq(
  $$select public.get_my_independent_practice(current_setting('guided.' || route)::uuid)#>>'{question,cognitive}'
    from (values (1,'l1'),(2,'number'),(3,'l3'),(4,'l4')) expected(position,route) order by position$$,
  $$values ('knowledge'),('routine'),('complex'),('problem_solving')$$,
  'all four CAPS levels filter independently of starting difficulty'
);

select set_config('guided.original',
  public.get_my_independent_practice(current_setting('guided.number')::uuid)#>>'{question,id}',true);
select is(public.get_my_independent_practice(current_setting('guided.l1')::uuid)#>>'{question,id}',pg_temp.id(40)::text,
  'multiple-choice item appears in the selected cognitive band');
select ok(not (public.get_my_independent_practice(current_setting('guided.l1')::uuid)->'question'
  ?| array['correct_option','distractorExplanation','answer_config','solution']), 'unanswered items omit marking information');
select set_config('guided.algebra_version',
  public.get_my_independent_practice(current_setting('guided.algebra')::uuid)#>>'{question,id}',true);
select set_config('guided.algebra_error',(
  select attempt_id::text from public.submit_my_independent_practice_attempt(
    current_setting('guided.algebra')::uuid,1::smallint,current_setting('guided.algebra_version')::uuid,
    '{"answer":"(x-11)^2"}',20,pg_temp.id(113))
),true);
select set_config('guided.wrong',(
  select attempt_id::text from public.submit_my_independent_practice_attempt(
    current_setting('guided.l1')::uuid,1::smallint,pg_temp.id(40),'{"answer":"A"}',9,pg_temp.id(111))
),true);

reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('guided.wrong')::uuid,false,0);
insert into public.question_version_misconceptions(question_version_id,misconception_id)
select current_setting('guided.algebra_version')::uuid,id from public.misconceptions
where code = 'DOTS_AS_SQUARE_OF_DIFFERENCE' on conflict do nothing;
select public.apply_automatic_learning_evaluation(current_setting('guided.algebra_error')::uuid,false,0,
  array['DOTS_AS_SQUARE_OF_DIFFERENCE']);

-- Publish a replacement for the version currently pinned in the number run.
insert into public.question_versions(
  id,question_item_id,version_number,activity_type,cognitive_level,representation,difficulty,prompt,
  answer_config,solution,marks,review_status,reviewed_by,reviewed_at
)
select pg_temp.id(49),v.question_item_id,
  (select max(existing.version_number) + 1 from public.question_versions existing where existing.question_item_id = v.question_item_id),
  v.activity_type,v.cognitive_level,v.representation,v.difficulty,
  'Find the highest common factor of 16 and 24.','{"type":"numeric","accepted":["8"]}',
  'The common factors are 1, 2, 4 and 8. The highest is 8.',1,'approved',pg_temp.id(12),now()
from public.question_versions v where v.id = current_setting('guided.original')::uuid;
insert into public.question_version_skill_links(question_version_id,skill_id,relationship_type)
select pg_temp.id(49),skill_id,relationship_type from public.question_version_skill_links
where question_version_id = current_setting('guided.original')::uuid;
select ok(exists (select 1 from public.independent_practice_pool() where version_id = pg_temp.id(49))
  and not exists (select 1 from public.independent_practice_pool() where version_id = current_setting('guided.original')::uuid),
  'new sessions use the latest eligible question version');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(public.get_my_independent_practice(current_setting('guided.l1')::uuid)#>>'{feedback,distractorExplanation}',
  'A divisor cannot be zero.','reloaded feedback explains the selected incorrect option');
select is(public.get_my_independent_practice(current_setting('guided.algebra')::uuid)#>>'{feedback,misconceptionCode}',
  'DOTS_AS_SQUARE_OF_DIFFERENCE','reloaded feedback uses misconception evidence recorded against this attempt');
select is(public.advance_my_independent_practice(current_setting('guided.l1')::uuid,1::smallint)#>>'{question,id}',
  pg_temp.id(41)::text,'an incorrect response gets a distinct follow-up in the same skill and level');
select is(public.get_my_independent_practice(current_setting('guided.number')::uuid)#>>'{question,id}',
  current_setting('guided.original'),'saved session keeps its older approved version');
select is(jsonb_array_length(public.open_my_independent_practice_hint(
    current_setting('guided.number')::uuid,1::smallint,0::smallint
  )#>'{question,hints}'),1,'the saved version can still open its own authored hint');
select lives_ok(
  $$select public.submit_my_independent_practice_attempt(current_setting('guided.number')::uuid,1::smallint,
    current_setting('guided.original')::uuid,'{"answer":"21"}',20,pg_temp.id(112))$$,
  'the existing attempt recorder accepts the pinned approved version'
);

reset role;
select * from finish();
rollback;
