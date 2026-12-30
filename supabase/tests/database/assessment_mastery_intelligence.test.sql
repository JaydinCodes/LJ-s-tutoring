begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.packet7(n integer) returns uuid language sql immutable as $$
  select ('10770000-0000-4000-8000-' || lpad(n::text,12,'0'))::uuid
$$;

insert into auth.users(id,aud,role,email) values
  (pg_temp.packet7(1),'authenticated','authenticated','packet7-learner@example.test'),
  (pg_temp.packet7(2),'authenticated','authenticated','packet7-admin@example.test');
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status) values
  (pg_temp.packet7(11),pg_temp.packet7(1),'student','packet7-learner@example.test','Packet 07 Learner','active'),
  (pg_temp.packet7(12),pg_temp.packet7(2),'admin','packet7-admin@example.test','Packet 07 Admin','active');
insert into public.students(id,profile_id,grade,status) values
  (pg_temp.packet7(21),pg_temp.packet7(11),'Grade 9','active');

select set_config('packet7.skill',(select id::text from public.curriculum_skills where skill_code='G9.ALG.FACTOR.DOTS'),true);
select set_config('packet7.rule',(select id::text from public.mastery_rule_sets where code='GRADE9-EVIDENCE-MASTERY-V2'),true);
select set_config('packet7.recommendation_rule',(select id::text from public.recommendation_rule_sets where code='GRADE9-EVIDENCE-RECOMMENDATIONS-V2'),true);
select set_config('packet7.definition',(select id::text from public.learning_assessment_definitions where code='G9-T1-WHOLE-MASTERY-ENDLINE'),true);
select ok(not has_function_privilege('authenticated','public.get_skill_mastery_evidence_input(uuid,uuid,integer)','execute'),
  'learners cannot access the private service evidence feed');
select is((select count(*) from public.mastery_rule_sets where code='PILOT-MASTERY' and version=1 and not is_active),
  1::bigint,'pilot rule history is preserved');

update public.learning_activity_templates
set review_status='approved',reviewed_by=pg_temp.packet7(12),reviewed_at=now()
where code='ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS' and review_status='draft';
update public.question_versions version
set review_status='approved',reviewed_by=pg_temp.packet7(12),reviewed_at=now()
from public.learning_activity_templates activity
join public.learning_activity_stages stage on stage.learning_activity_template_id = activity.id
join public.learning_activity_stage_questions link on link.learning_activity_stage_id = stage.id
where activity.code='ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS' and link.question_version_id = version.id
  and version.review_status='draft';

with fixture(n,item_code,kind,at_offset,is_correct) as (values
  (30,'Q.G9.PRACTICE.G9.ALG.FACTOR.DOTS.1','formative',interval '10 days',true),
  (31,'Q.G9.DOTS.18','formative',interval '3 days',true),
  (32,'Q.G9.PRACTICE.G9.ALG.FACTOR.DOTS.2','formal_caps_assessment',interval '2 days',true)
)
insert into public.learning_attempts(id,student_id,question_version_id,evidence_context,attempt_number,status,
  is_correct,evaluated_at,occurred_at,response)
select pg_temp.packet7(f.n),pg_temp.packet7(21),v.id,f.kind::public.evidence_context,1,'evaluated',
  f.is_correct,now()-f.at_offset,now()-f.at_offset,'{"answer":"fixture"}'
from fixture f join public.question_items i using(item_code)
join public.question_versions v on v.question_item_id=i.id and v.version_number=1;

insert into public.learning_attempt_skill_evidence(id,learning_attempt_id,skill_id,independence,is_target_skill,cognitive_level,correct)
select pg_temp.packet7(n+10),attempt.id,current_setting('packet7.skill')::uuid,'independent',true,v.cognitive_level,attempt.is_correct
from generate_series(30,32) n join public.learning_attempts attempt on attempt.id=pg_temp.packet7(n)
join public.question_versions v on v.id=attempt.question_version_id;

-- A recorded hint takes priority over a legacy independence label.
insert into public.question_hints(id,question_version_id,hint_level,prompt)
select pg_temp.packet7(50),question_version_id,5,'Check the signs of the factors.'
from public.learning_attempts where id=pg_temp.packet7(30) on conflict do nothing;
insert into public.learning_attempt_hint_events(learning_attempt_id,question_hint_id,opened_order)
select pg_temp.packet7(30),h.id,1 from public.question_hints h
join public.learning_attempts a on a.question_version_id=h.question_version_id and a.id=pg_temp.packet7(30)
where h.hint_level=5;

create function pg_temp.input() returns jsonb language sql as $$
  select public.get_skill_mastery_evidence_input(pg_temp.packet7(21),current_setting('packet7.skill')::uuid,30)
$$;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select is(jsonb_array_length(pg_temp.input()->'evidence'),2,'formal attempts never become extra skill mastery votes');
select is(pg_temp.input()#>>'{evidence,0,independent}','false','a recorded hint excludes a legacy independent label');
select is(pg_temp.input()#>>'{evidence,0,purpose}','independent','an unscaffolded bank item retains its purpose even with a hint');
select is(pg_temp.input()#>>'{evidence,1,purpose}','formative','delayed item is formative until the authorised check is recorded');

insert into public.skill_mastery_evaluations(id,student_id,skill_id,rule_set_id,state,reason,determined_at)
select pg_temp.packet7(60),pg_temp.packet7(21),current_setting('packet7.skill')::uuid,id,'secure','Historic pilot decision',now()-interval '12 days'
from public.mastery_rule_sets where code='PILOT-MASTERY';
insert into public.learning_retention_checks(id,student_id,skill_id,source_mastery_evaluation_id,rule_set_id,stage,due_at,status,created_at)
select pg_temp.packet7(61),pg_temp.packet7(21),current_setting('packet7.skill')::uuid,pg_temp.packet7(60),id,
  'short_delay',now()-interval '2 days','due',now()-interval '7 days'
from public.learning_retention_rule_sets where code='grade9_default' and version=1;

set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',pg_temp.packet7(1))::text,true);
select throws_ok($$ select public.complete_my_learning_retention_check(pg_temp.packet7(61),'ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS') $$,
  '23514','retention_evidence_not_available','an attempt made before the due date cannot complete retention');
select is((select count(*) from public.get_my_retention_activity_state('ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS',pg_temp.packet7(61))),
  1::bigint,'a scheduled check shows only its delayed-retrieval question');
select is((select attempt_id from public.get_my_retention_activity_state('ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS',pg_temp.packet7(61))),
  null::uuid,'ordinary activity history cannot answer a new scheduled check');
select set_config('packet7.delayed_version',(
  select question_version_id::text from public.get_my_retention_activity_state('ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS',pg_temp.packet7(61))
),true);
select set_config('packet7.retention_attempt',(
  select attempt_id::text from public.submit_my_retention_attempt(
    pg_temp.packet7(61),'ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS',current_setting('packet7.delayed_version')::uuid,
    '{"answer":"new working"}',null,10,pg_temp.packet7(62),'{}')
),true);
select is((select attempt_id::text from public.get_my_retention_activity_state('ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS',pg_temp.packet7(61))),
  current_setting('packet7.retention_attempt'),'refresh restores the new pinned answer for this check');
select is((select attempt_id::text from public.submit_my_retention_attempt(
    pg_temp.packet7(61),'ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS',current_setting('packet7.delayed_version')::uuid,
    '{"answer":"new working"}',null,10,pg_temp.packet7(63),'{}')),
  current_setting('packet7.retention_attempt'),'a retried submit reuses the pinned answer');
reset role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select public.apply_automatic_learning_evaluation(current_setting('packet7.retention_attempt')::uuid,true,1);
set local role authenticated;
select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',pg_temp.packet7(1))::text,true);
select is(public.complete_my_learning_retention_check(pg_temp.packet7(61),'ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS'),
  'passed','the scheduled activity accepts a later independent answer');
select is(public.complete_my_learning_retention_check(pg_temp.packet7(61),'ACT.G9.ALG.FACTOR.DOTS.FOUNDATIONS'),
  'passed','retrying a completed check returns the saved outcome');
select throws_ok($$ select public.complete_my_learning_retention_check(pg_temp.packet7(61),'ACT.UNRELATED') $$,
  'P0002','retention_check_not_available','retry cannot point at a different activity');

select set_config('request.jwt.claims',jsonb_build_object('role','authenticated','sub',pg_temp.packet7(2))::text,true);
select cmp_ok((public.get_learning_assessment_publication_validation(current_setting('packet7.definition')::uuid)#>>'{cognitiveProfile,totalMarks}')::numeric,
  '>',0::numeric,'existing formal publishing validation includes a by-mark profile');
select is(public.get_learning_assessment_publication_validation(current_setting('packet7.definition')::uuid)#>>'{cognitiveProfile,problemSolving}',
  '0','the advisory makes missing L4 marks visible on an authored form');

reset role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select is(pg_temp.input()#>>'{retention,outcome}','passed','the feed cites the recorded result of the current retention check');
select is(pg_temp.input()#>>'{evidence,1,purpose}','formative','the older answer remains formative');
select is(pg_temp.input()#>>'{evidence,2,purpose}','retention','only the linked scheduled attempt becomes retention evidence');

create function pg_temp.write_packet7(p_seen_at timestamptz, p_state public.mastery_state) returns uuid language sql as $$
  select public.persist_automatic_learning_decision(
    pg_temp.packet7(21),current_setting('packet7.skill')::uuid,current_setting('packet7.rule')::uuid,p_state,
    'Test decision',array['INSUFFICIENT_DISTINCT_QUESTIONS'],array[pg_temp.packet7(41)],
    jsonb_build_object('assessmentMasteryV2',true,'asOf',p_seen_at,'state',p_state)::text,
    current_setting('packet7.recommendation_rule')::uuid,'retrieval_practice',array['retrieval_practice'],
    'Try new questions without hints.',array['MORE_INDEPENDENT_EVIDENCE']
  )
$$;
select is(pg_temp.write_packet7(now()-interval '1 minute','emerging'),null::uuid,'stale evidence snapshot cannot supersede a more recent attempt');
select set_config('packet7.new_id',pg_temp.write_packet7(clock_timestamp(),'developing')::text,true);
select is(pg_temp.write_packet7(clock_timestamp(),'developing')::text,current_setting('packet7.new_id'),
  'retry cites the same evaluation even when the calculation time changes');
select is((select state::text from public.skill_mastery_evaluations where id=pg_temp.packet7(60)),'secure',
  'appending a current decision leaves the old state and rule intact');
select ok(exists (select 1 from public.skill_mastery_evaluation_evidence
  where mastery_evaluation_id=current_setting('packet7.new_id')::uuid and learning_attempt_skill_evidence_id=pg_temp.packet7(41)),
  'the evaluation links to its exact attempt evidence');

select * from finish();
rollback;
