begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select no_plan();

create function pg_temp.rev(n integer) returns uuid language sql immutable as $$
  select ('bd080000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;

create temp view original_revision_items as
select v.id,v.question_item_id,v.review_status,skill.skill_id
from public.question_items i join public.question_versions v on v.question_item_id=i.id
join public.question_version_skill_links skill on skill.question_version_id=v.id and skill.relationship_type='primary'
where i.item_code like 'Q.G9.PRACTICE.REVISION.%' and v.version_number=1;
select is((select count(*) from original_revision_items),51::bigint,'one original revision variant exists for each active mapped skill');
select is((select count(distinct skill_id) from original_revision_items),51::bigint,'the batch preserves the existing 51 skill mappings');
select is_empty($$select id from original_revision_items where cardinality(public.validate_question_version_for_approval(id))<>0$$,
  'all original revisions satisfy the existing approval validator');

insert into auth.users(id,aud,role,email) values
  (pg_temp.rev(1),'authenticated','authenticated','revision-1@example.test'),
  (pg_temp.rev(2),'authenticated','authenticated','revision-2@example.test'),
  (pg_temp.rev(3),'authenticated','authenticated','revision-admin@example.test');
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status) values
  (pg_temp.rev(11),pg_temp.rev(1),'student','revision-1@example.test','Revision learner','active'),
  (pg_temp.rev(12),pg_temp.rev(2),'student','revision-2@example.test','Other revision learner','active'),
  (pg_temp.rev(13),pg_temp.rev(3),'admin','revision-admin@example.test','Revision test release authority','active');
insert into public.students(id,profile_id,grade,status) values
  (pg_temp.rev(21),pg_temp.rev(11),'Grade 9','active'),
  (pg_temp.rev(22),pg_temp.rev(12),'Grade 9','active');

update public.question_versions v set review_status='approved',reviewed_by=pg_temp.rev(13),reviewed_at=now()
from public.question_items i where i.id=v.question_item_id and i.item_code like 'Q.G9.PRACTICE.%' and v.review_status='draft';

create temp view baseline_form as
select d.*,q.question_version_id,l.skill_id,v.prompt,v.answer_config,v.marks,v.reasoning_classification
from public.learning_assessment_definitions d
join public.learning_assessment_definition_questions q on q.learning_assessment_definition_id=d.id
join public.question_version_skill_links l on l.question_version_id=q.question_version_id and l.relationship_type='primary'
join public.curriculum_skills s on s.id=l.skill_id and s.skill_code='G9-NUM-WHOLE-HCF-LCM'
join public.question_versions v on v.id=q.question_version_id
where d.code='G9-T1-WHOLE-MASTERY-TOPIC-BASELINE'
order by q.display_order limit 1;

insert into public.learning_assessment_form_versions(id,learning_assessment_definition_id,form_version,duration_minutes,question_order_mode,solution_release_policy)
select pg_temp.rev(24),id,9001,15,'fixed','after_submission' from baseline_form;
insert into public.learning_assessment_sessions(id,student_id,learning_assessment_definition_id,learning_assessment_form_version_id,
  curriculum_version_id,curriculum_topic_id,assessment_type,status,start_idempotency_key,started_at,expires_at,original_expires_at,submitted_at,finalised_at)
select pg_temp.rev(25),pg_temp.rev(21),id,pg_temp.rev(24),curriculum_version_id,curriculum_topic_id,'topic_baseline','submitted',
  pg_temp.rev(26),now()-interval '8 days 15 minutes',now()-interval '8 days',now()-interval '8 days',now()-interval '8 days',now()-interval '8 days'
from baseline_form;
insert into public.learning_assessment_session_questions(id,learning_assessment_session_id,question_version_id,primary_skill_id,
  sequence_number,prompt_snapshot,options_snapshot,marks_snapshot,reasoning_classification)
select pg_temp.rev(27),pg_temp.rev(25),question_version_id,skill_id,1,prompt,answer_config->'options',marks,reasoning_classification
from baseline_form;
insert into public.learning_assessment_session_question_results(learning_assessment_session_id,learning_assessment_session_question_id,
  skill_id,reasoning_classification,selected_option,is_correct,marks_awarded,marks_available)
select pg_temp.rev(25),pg_temp.rev(27),skill_id,reasoning_classification,answer_config->>'correct_option',true,marks,marks
from baseline_form;

insert into public.skill_mastery_evaluations(id,student_id,skill_id,rule_set_id,state,reason,determined_at)
select pg_temp.rev(n),pg_temp.rev(21),s.id,rule.id,'developing','Test independent evidence',now()-interval '7 days'
from (values(30,'G9-NUM-RATIO-RATE'),(31,'G9-NUM-FINANCIAL-APPLICATIONS'),
  (32,'G9.ALG.FACTOR.DOTS'),(33,'G9.FUNC.INPUT_OUTPUT'),(34,'G9-GEOM-LINES-REASONS')) seed(n,code)
join public.curriculum_skills s on s.skill_code=seed.code
join public.mastery_rule_sets rule on rule.code='GRADE9-EVIDENCE-MASTERY-V2';

insert into public.learning_retention_checks(id,student_id,skill_id,source_mastery_evaluation_id,rule_set_id,stage,due_at)
select pg_temp.rev(36),evaluation.student_id,evaluation.skill_id,evaluation.id,rule.id,'short_delay',now()+interval '3 days'
from public.skill_mastery_evaluations evaluation
join public.learning_retention_rule_sets rule on rule.code='grade9_default' and rule.version=1
where evaluation.id=pg_temp.rev(34);

select set_config('request.jwt.claim.role','service_role',true);
select is(public.materialize_learning_retention_checks(now()),5,'materialisation queues five distinct reviews and skips a pending legacy skill');
select is(public.materialize_learning_retention_checks(now()),0,'retry does not duplicate scheduled reviews');
select is((select count(*) from public.learning_retention_checks where student_id=pg_temp.rev(21) and status='due'),
  5::bigint,'overdue checks remain due without expiring');
select is((select due_at from public.learning_retention_checks where id=pg_temp.rev(36)),now()+interval '3 days',
  'a legacy scheduled date is preserved');

select set_config('revision.baseline',(select q.id::text from public.learning_retention_checks q join baseline_form b on q.skill_id=b.skill_id
  where q.student_id=pg_temp.rev(21)),true);
select is((select due_at from public.learning_retention_checks where id=current_setting('revision.baseline')::uuid),
  now()-interval '4 days','the first recall is due four days after initial assessment');
select is((select evaluation.state::text from public.learning_retention_checks q join public.skill_mastery_evaluations evaluation
  on evaluation.id=q.source_mastery_evaluation_id where q.id=current_setting('revision.baseline')::uuid),'unassessed',
  'the formal baseline schedules revision without awarding skill mastery');

set local role authenticated;
select set_config('request.jwt.claim.sub',pg_temp.rev(2)::text,true);
select set_config('request.jwt.claim.role','authenticated',true);
select is(public.get_my_revision_overview()->>'dueCount','0','another learner cannot see this queue');
select is_empty($$select * from public.get_my_retention_activity_state('REVISION-G9',current_setting('revision.baseline')::uuid)$$,
  'another learner cannot pin or read the question');
select set_config('request.jwt.claim.sub',pg_temp.rev(1)::text,true);
select is(jsonb_array_length(public.get_my_revision_overview()->'recommended'),3,'a short session offers up to three reviews');
select is((select count(distinct card->>'topicCode') from jsonb_array_elements(public.get_my_revision_overview()->'recommended') card),
  3::bigint,'the recommended session interleaves topics before repeating one');
select is(jsonb_array_length(public.get_my_revision_overview()->'recent'),0,'no solutions are available before completing a check');

create function pg_temp.question() returns uuid language sql as $$
  select question_version_id from public.get_my_retention_activity_state('REVISION-G9',current_setting('revision.baseline')::uuid)
$$;
select set_config('revision.question',pg_temp.question()::text,true);
select is(pg_temp.question()::text,current_setting('revision.question'),'refresh restores the pinned bank question');
select throws_ok($$select public.submit_my_retention_attempt(current_setting('revision.baseline')::uuid,'REVISION-G9',
    pg_temp.question(),'{"answer":"12"}',null,15,pg_temp.rev(51),array[pg_temp.rev(52)])$$,
  '22023','invalid_revision_response','revision cannot submit hidden hints');
select set_config('revision.attempt',(select attempt_id::text from public.submit_my_retention_attempt(
  current_setting('revision.baseline')::uuid,'REVISION-G9',pg_temp.question(),'{"answer":"12"}',null,15,pg_temp.rev(53))),true);
select is((select attempt_id::text from public.submit_my_retention_attempt(
  current_setting('revision.baseline')::uuid,'REVISION-G9',pg_temp.question(),'{"answer":"12"}',null,15,pg_temp.rev(54))),
  current_setting('revision.attempt'),'retry preserves one answer attempt');

reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('revision.attempt')::uuid,true,1);
set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(public.complete_my_learning_retention_check(current_setting('revision.baseline')::uuid,'REVISION-G9'),'passed',
  'the pinned bank answer completes a separate revision check');
select is(public.complete_my_learning_retention_check(current_setting('revision.baseline')::uuid,'REVISION-G9'),'passed',
  'completion retries preserve the outcome');
select is(public.get_my_revision_overview()#>>'{recent,0,signal}','strong','recent skill reports independent recall');
select ok(public.get_my_revision_overview()#>>'{recent,0,solution}' is not null,'worked solution becomes available after completion');

reset role;
select set_config('revision.second',(select id::text from public.learning_retention_checks
  where source_mastery_evaluation_id=(select source_mastery_evaluation_id from public.learning_retention_checks where id=current_setting('revision.baseline')::uuid)
  and stage='medium_delay'),true);
select is((select due_at from public.learning_retention_checks where id=current_setting('revision.second')::uuid),
  now()+interval '14 days','strong initial recall schedules the second review fourteen days later');
update public.learning_retention_checks set due_at=now()-interval '1 minute' where id=current_setting('revision.second')::uuid;
update public.learning_retention_checks set completed_at=now()-interval '1 second' where id=current_setting('revision.baseline')::uuid;
select set_config('revision.baseline',current_setting('revision.second'),true);
set local role authenticated;
select isnt(pg_temp.question()::text,current_setting('revision.question'),'the next check selects a different approved item');
select set_config('revision.attempt',(select attempt_id::text from public.submit_my_retention_attempt(
  current_setting('revision.baseline')::uuid,'REVISION-G9',pg_temp.question(),'{"answer":"0"}',null,15,pg_temp.rev(55))),true);

reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('revision.attempt')::uuid,false,0);
set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(public.complete_my_learning_retention_check(current_setting('revision.baseline')::uuid,'REVISION-G9'),'failed',
  'incorrect independent recall is saved as evidence');
select is(public.get_my_revision_overview()#>>'{focus,0,signal}','partial','one incorrect recall suggests correction');
reset role;
select set_config('revision.third',(select id::text from public.learning_retention_checks
  where source_mastery_evaluation_id=(select source_mastery_evaluation_id from public.learning_retention_checks where id=current_setting('revision.second')::uuid)
  and stage='long_delay'),true);
select is((select due_at from public.learning_retention_checks where id=current_setting('revision.third')::uuid),
  now()+interval '4 days','partial recall gets a short corrective check');
update public.learning_retention_checks set due_at=now()-interval '1 minute' where id=current_setting('revision.third')::uuid;
update public.learning_retention_checks set completed_at=now()-interval '500 milliseconds' where id=current_setting('revision.second')::uuid;
select set_config('revision.baseline',current_setting('revision.third'),true);
set local role authenticated;
select set_config('revision.attempt',(select attempt_id::text from public.submit_my_retention_attempt(
  current_setting('revision.baseline')::uuid,'REVISION-G9',pg_temp.question(),'{"answer":"0"}',null,15,pg_temp.rev(56))),true);
reset role;
select set_config('request.jwt.claim.role','service_role',true);
select public.apply_automatic_learning_evaluation(current_setting('revision.attempt')::uuid,false,0);
set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select is(public.complete_my_learning_retention_check(current_setting('revision.baseline')::uuid,'REVISION-G9'),'failed',
  'the second item can provide new conflicting evidence');
select is(public.get_my_revision_overview()#>>'{focus,0,signal}','weak','two distinct errors warrant a refresher');
reset role;
select set_config('request.jwt.claims','{"role":"service_role"}',true);
select is((public.get_skill_mastery_evidence_input(pg_temp.rev(21),(select skill_id from baseline_form),30)#>>'{retention,signal}'),
  'weak','the existing mastery engine sees the actual retention signal');
select ok(not exists (select 1 from public.assignment_submissions where student_id=pg_temp.rev(21)),
  'scheduled revision never creates a tutor assignment submission');
-- A subsequent cycle anchors to a new evaluation and can run another
-- long-delay stage without changing a completed row.
insert into public.skill_mastery_evaluations(id,student_id,skill_id,rule_set_id,state,reason,determined_at)
select pg_temp.rev(n),pg_temp.rev(22),baseline.skill_id,rule.id,'retained','Synthetic scheduled recall',
  case when n=81 then now()-interval '80 days' else now()-interval '12 hours' end
from (values (81),(82)) seed(n)
cross join baseline_form baseline
join public.mastery_rule_sets rule on rule.code='GRADE9-EVIDENCE-MASTERY-V2';
insert into public.learning_retention_checks(id,student_id,skill_id,source_mastery_evaluation_id,
  rule_set_id,stage,due_at,status,outcome,completed_at)
select pg_temp.rev(n),pg_temp.rev(22),baseline.skill_id,pg_temp.rev(81),rule.id,
  stage,now()-delay,'completed','passed',now()-delay
from (values (83,'medium_delay',interval '30 days'),(84,'long_delay',interval '1 day')) seed(n,stage,delay)
cross join baseline_form baseline
join public.learning_retention_rule_sets rule on rule.code='grade9_default' and rule.version=2;

select set_config('request.jwt.claim.role','service_role',true);
select ok(public.materialize_learning_retention_checks(now())>0,'a fresh evaluation schedules another long review');
select is((select due_at from public.learning_retention_checks
  where student_id=pg_temp.rev(22) and source_mastery_evaluation_id=pg_temp.rev(82) and status='scheduled'),
  now()+interval '55 days','consecutive strong later checks extend the interval to 56 days after the last result');
select is((select count(*) from public.learning_retention_checks where student_id=pg_temp.rev(22) and status='completed'),
  2::bigint,'extending the interval preserves both completed checks');
select is(public.materialize_learning_retention_checks(now()),0,'the later course also materialises idempotently');

select * from finish();
rollback;
