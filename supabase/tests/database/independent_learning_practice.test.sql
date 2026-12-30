begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.practice_id(n integer) returns uuid language sql immutable as $$
  select ('bd730000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;

insert into auth.users(id,aud,role,email)
select pg_temp.practice_id(n),'authenticated','authenticated','practice-'||n||'@example.test'
from generate_series(1,4) n;
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status)
select pg_temp.practice_id(n+10),pg_temp.practice_id(n),'student','practice-'||n||'@example.test','Practice test',state
from (values (1,'active'),(2,'active'),(3,'suspended'),(4,'active')) fixture(n,state);
insert into public.students(id,profile_id,grade,school,status)
select pg_temp.practice_id(n+20),pg_temp.practice_id(n+10),grade,'Practice test school','active'
from (values (1,'Grade 9'),(2,'9'),(3,'Grade 9'),(4,'Grade 8')) fixture(n,grade);

-- A clean install has no platform reviewer when it seeds the DOTS items.
-- A disposable reviewer makes their versions eligible within this test only.
insert into auth.users(id,aud,role,email)
values (pg_temp.practice_id(5),'authenticated','authenticated','practice-admin@example.test');
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status)
values (pg_temp.practice_id(15),pg_temp.practice_id(5),'admin','practice-admin@example.test','Practice test reviewer','active');
update public.question_versions v
set review_status = 'approved', reviewed_by = pg_temp.practice_id(15), reviewed_at = now()
from public.question_items i
where i.id = v.question_item_id and v.review_status = 'draft'
  and i.item_code in ('Q.G9.DEMO.DOTS.01','Q.G9.DEMO.DOTS.03','Q.G9.DEMO.DOTS.04');

-- Isolate the three graded pilot questions from the starter variations.
update public.question_items set retired_at = now() where item_code like 'Q.G9.PRACTICE.%';
insert into public.question_hints(id,question_version_id,hint_level,prompt)
select pg_temp.practice_id(90), v.id, 1, 'Write each term as a square.'
from public.question_versions v join public.question_items i on i.id = v.question_item_id
where i.item_code = 'Q.G9.DEMO.DOTS.01' and v.review_status='approved'
on conflict do nothing;
insert into public.question_hints(question_version_id,hint_level,prompt)
select v.id, 1, 'Identify the squared terms.'
from public.question_versions v join public.question_items i on i.id = v.question_item_id
where i.item_code = 'Q.G9.DEMO.DOTS.04' and v.review_status = 'approved'
on conflict do nothing;

create function pg_temp.start_practice(request integer, thinking public.caps_cognitive_level default null)
returns uuid language sql as $$
  select public.start_my_independent_practice(
    'ALGEBRAIC-EXPRESSIONS', 1::smallint, 3::smallint, pg_temp.practice_id(request), 'G9.ALG.FACTOR.DOTS', thinking
  )
$$;
create function pg_temp.practice_state() returns jsonb language sql as $$
  select public.get_my_independent_practice(current_setting('practice.session')::uuid)
$$;
create function pg_temp.submit_practice(p_answer text, p_position smallint) returns uuid language sql as $$
  select attempt_id from public.submit_my_independent_practice_attempt(
    current_setting('practice.session')::uuid, p_position, (pg_temp.practice_state()#>>'{question,id}')::uuid,
    jsonb_build_object('answer',p_answer), 10, pg_temp.practice_id(99)
  )
$$;

select ok(not has_table_privilege('authenticated','public.independent_practice_sessions','select'), 'session reads are authenticated RPCs');
select ok(not has_table_privilege('authenticated','public.independent_practice_questions','update'), 'question and attempt pins cannot be written directly');
select ok(not has_function_privilege('authenticated','public.independent_practice_pool()','execute'), 'internal pool cannot be called by learners');
select ok(not has_function_privilege('anon','public.get_my_independent_practice(uuid)','execute'), 'anonymous user cannot read sessions');
select ok(not exists (
  select 1 from public.independent_practice_pool() pool
  join public.question_items i on i.id=pool.item_id
  where i.item_code like 'Q.INGEST.%' or i.item_code like 'Q.G9.DIAG.%'
), 'local imported drafts and diagnostic questions are excluded from practice');

set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.practice_id(1)::text,true);
select set_config('practice.session',pg_temp.start_practice(50)::text,true);
select is(pg_temp.start_practice(50)::text,current_setting('practice.session'),'start retries resume the same session');
select throws_ok(
  $$select pg_temp.start_practice(50,'knowledge')$$,'22023','practice_request_reused_with_different_settings',
  'one request cannot create two different sessions'
);
select is(pg_temp.practice_state()#>>'{question,prompt}','Factorise: x² - 16.','uses an approved Grade 9 bank item at the starting level');
select is(pg_temp.practice_state()->>'feedback',null::text,'no feedback before submission');
select ok(not (pg_temp.practice_state()->'question' ?| array['answerConfig','solution','correct','sourceAnswer']),
  'question payload omits grading keys and worked solution');
select throws_ok(
  $$select public.advance_my_independent_practice(current_setting('practice.session')::uuid,1::smallint)$$,
  '22023','practice_answer_required','question cannot be advanced before answering'
);
select throws_ok(
  $$select public.submit_my_independent_practice_attempt(current_setting('practice.session')::uuid,1::smallint,
    pg_temp.practice_id(71),'{"answer":"4"}',1,pg_temp.practice_id(72))$$,
  '22023','practice_question_unavailable','another question version cannot be submitted'
);
select set_config('practice.attempt1',pg_temp.submit_practice('(x+4)(x-4)',1::smallint)::text,true);
select is(pg_temp.submit_practice('(x+4)(x-4)',1::smallint)::text,current_setting('practice.attempt1'),'response retry uses one attempt');
select throws_ok(
  $$select pg_temp.submit_practice('4',1::smallint)$$,
  '22023','practice_answer_already_submitted','saved response cannot be replaced'
);
select is(pg_temp.practice_state()#>>'{feedback,solution}',null::text,'pending evaluation does not release a solution');

reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('practice.attempt1')::uuid,true,1);
select is((select independence::text from public.learning_attempt_skill_evidence
  where learning_attempt_id=current_setting('practice.attempt1')::uuid and is_target_skill),
  'independent','unassisted response is reflected in existing skill evidence');
select ok((select evidence_context='formative' and source_submission_id is null and session_id is null
  from public.learning_attempts where id=current_setting('practice.attempt1')::uuid),'attempt is formative and separate from assignments');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(pg_temp.practice_state()#>>'{feedback,status}','correct','graded attempt is available to the learner');
select is(pg_temp.practice_state()#>>'{feedback,assisted}','false','the saved result distinguishes independent work');
select ok(pg_temp.practice_state()#>>'{feedback,solution}' like '%(x - 4)(x + 4)%','worked explanation is available after grading');
select ok(not exists (
  select 1 from public.get_my_learning_activity_state('ACT.G9.ALG.FACTOR.DOTS.CONTRASTING-PRACTICE')
  where attempt_id=current_setting('practice.attempt1')::uuid
), 'independent attempt does not finish a fixed checkpoint');
select is(public.advance_my_independent_practice(current_setting('practice.session')::uuid,1::smallint)->>'position','2',
  'advance selects another question');
select is(public.advance_my_independent_practice(current_setting('practice.session')::uuid,1::smallint)->>'position','2',
  'a retried advance cannot skip the next question');
select is(pg_temp.practice_state()#>>'{question,difficulty}','2','an unassisted correct answer unlocks the next difficulty');
select is(pg_temp.practice_state()#>>'{question,hintSupport}','limited','one independent success limits the next question to one hint');
select set_config('practice.attempt2',pg_temp.submit_practice('(y+7)(y-7)',2::smallint)::text,true);

reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('practice.attempt2')::uuid,true,1);
set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(public.advance_my_independent_practice(current_setting('practice.session')::uuid,2::smallint)->>'position','3',
  'second marked response lets the learner continue');
select is(pg_temp.practice_state()#>>'{question,difficulty}','3','success at level two unlocks level three');
select is(pg_temp.practice_state()#>>'{question,hintSupport}','independent','two independent successes fade new hints');
select is(jsonb_array_length(public.open_my_independent_practice_hint(
  current_setting('practice.session')::uuid,3::smallint,0::smallint
)#>'{question,hints}'),0,'direct requests cannot reopen faded hints');
select set_config('practice.attempt3',pg_temp.submit_practice('unsupported written method',3::smallint)::text,true);
reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.queue_learning_attempt_review(current_setting('practice.attempt3')::uuid,'unsupported_response');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(pg_temp.practice_state()#>>'{feedback,status}','needs_review','existing manual review queue surfaces an unsupported answer');
select is(pg_temp.practice_state()#>>'{feedback,solution}',null::text,'unmarked written response keeps the solution withheld');
select is(public.advance_my_independent_practice(current_setting('practice.session')::uuid,3::smallint)->>'complete',
  'true','pending review does not block completing the session');
select is(pg_temp.practice_state()->'counts','{"presented":3,"answered":3,"correct":2,"incorrect":0,"needsReview":1,"checking":0,"hinted":0}'::jsonb,
  'summary reports saved outcomes and hint use');
select set_config('practice.empty',pg_temp.start_practice(51,'knowledge')::text,true);
select is(public.get_my_independent_practice(current_setting('practice.empty')::uuid)->>'complete','true',
  'an unavailable cognitive level returns an empty session');

select set_config('request.jwt.claim.sub',pg_temp.practice_id(2)::text,true);
select throws_ok($$select pg_temp.practice_state()$$,'42501','practice_session_unavailable','another learner cannot read the session');
select throws_ok(
  $$select public.open_my_independent_practice_hint(current_setting('practice.session')::uuid,1::smallint,0::smallint)$$,
  '42501','practice_session_unavailable','another learner cannot reveal hints'
);
select set_config('practice.owner_session',current_setting('practice.session'),true);
select set_config('practice.session',pg_temp.start_practice(53)::text,true);
select is(jsonb_array_length(public.open_my_independent_practice_hint(current_setting('practice.session')::uuid,1::smallint,0::smallint)#>'{question,hints}'),1,'hint is released on request');
select is(jsonb_array_length(public.open_my_independent_practice_hint(current_setting('practice.session')::uuid,1::smallint,0::smallint)#>'{question,hints}'),1,'repeated hint request is idempotent');
select set_config('practice.hinted_attempt',pg_temp.submit_practice('(x-4)(x+4)',1::smallint)::text,true);
reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('practice.hinted_attempt')::uuid,true,1);
select is((select independence::text from public.learning_attempt_skill_evidence
  where learning_attempt_id=current_setting('practice.hinted_attempt')::uuid and is_target_skill),
  'assisted','saved hint is reflected in existing skill evidence');
set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(pg_temp.practice_state()#>>'{feedback,assisted}','true','reloaded feedback distinguishes attempts with hints');
select is(public.advance_my_independent_practice(current_setting('practice.session')::uuid,1::smallint)->>'complete',
  'true','assisted success holds the starting level and finishes when alternatives are exhausted');
select set_config('request.jwt.claim.sub',pg_temp.practice_id(3)::text,true);
select throws_ok($$select pg_temp.start_practice(52)$$,'42501','not_authorized','suspended learner cannot open practice');
select set_config('request.jwt.claim.sub',pg_temp.practice_id(4)::text,true);
select throws_ok($$select pg_temp.start_practice(52)$$,'42501','not_authorized','Grade 8 learner cannot start Grade 9 practice');

reset role;
select is((select count(*) from public.independent_practice_questions
  where session_id=current_setting('practice.owner_session')::uuid),3::bigint,'three distinct versions were delivered');

-- Rollback-scoped dependency and weakness exercise the selector with the same
-- real question pool and an explicit curriculum relationship.
insert into public.skill_prerequisites(skill_id,prerequisite_skill_id)
select focus.id, prerequisite.id
from public.curriculum_skills focus cross join public.curriculum_skills prerequisite
where focus.skill_code='G9.ALG.FACTOR.COMMON' and prerequisite.skill_code='G9.ALG.FACTOR.DOTS'
on conflict do nothing;
insert into public.skill_mastery_evaluations(student_id,skill_id,rule_set_id,state,reason)
select pg_temp.practice_id(22), skill.id, rule.id, 'emerging', 'Independent practice test evidence'
from public.curriculum_skills skill
cross join lateral (select id from public.mastery_rule_sets where is_active order by id limit 1) rule
where skill.skill_code='G9.ALG.FACTOR.DOTS';
set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.practice_id(2)::text,true);
select set_config('practice.prerequisite',public.start_my_independent_practice(
  'ALGEBRAIC-EXPRESSIONS',1::smallint,3::smallint,pg_temp.practice_id(54),'G9.ALG.FACTOR.COMMON'
)::text,true);
select is(public.get_my_independent_practice(current_setting('practice.prerequisite')::uuid)#>>'{question,reason}',
  'prerequisite','weak prerequisite may provide an approved question for the chosen skill');
select is(public.get_my_independent_practice(current_setting('practice.prerequisite')::uuid)#>>'{question,skillCode}',
  'G9.ALG.FACTOR.DOTS','prerequisite question retains its actual skill mapping');
reset role;
select * from finish();
rollback;
