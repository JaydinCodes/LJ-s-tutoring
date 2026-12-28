begin;
create extension if not exists pgtap with schema extensions;
set local search_path=public,extensions;
select no_plan();

create function pg_temp.quality_id(n integer) returns uuid language sql immutable as $$
  select ('09090000-0000-4000-8000-'||lpad(n::text,12,'0'))::uuid
$$;
insert into auth.users(id,aud,role,email)
select pg_temp.quality_id(n),'authenticated','authenticated','quality-'||n||'@example.test'
from generate_series(1,14) n;
insert into public.profiles(id,auth_user_id,role,email,full_name,account_status)
select pg_temp.quality_id(n+20),pg_temp.quality_id(n),
  (case when n in (12,14) then 'admin' when n=13 then 'tutor' else 'student' end)::public.user_role,
  'quality-'||n||'@example.test','Synthetic quality fixture',case when n=14 then 'suspended' else 'active' end
from generate_series(1,14) n;
insert into public.students(id,profile_id,grade,status)
select pg_temp.quality_id(n+40),pg_temp.quality_id(n+20),case when n=11 then 'Grade 8' else 'Grade 9' end,'active'
from generate_series(1,11) n;

create temp view quality_items as
select i.id as item,v.id as version,s.id as skill,s.skill_code,m.curriculum_topic_id,v.cognitive_level
from public.question_items i
join public.question_versions v on v.question_item_id=i.id and v.version_number=1
join public.question_version_skill_links l on l.question_version_id=v.id and l.relationship_type='primary'
join public.curriculum_skills s on s.id=l.skill_id
join public.grade9_skill_metadata m on m.curriculum_skill_id=s.id
where i.item_code in ('Q.G9.PRACTICE.G9-NUM-WHOLE-HCF-LCM.1','Q.G9.PRACTICE.G9-NUM-RATIO-RATE.1');
update public.question_versions v set review_status='approved',reviewed_by=pg_temp.quality_id(32),reviewed_at=now()
where v.id in (select version from quality_items) and v.review_status='draft';

-- Ten learners attempt the same item. A Grade 8 row is excluded. A sparse
-- second skill and recent exposure exercise independent suppression and age.
insert into public.learning_attempts(id,student_id,question_version_id,evidence_context,attempt_number,status,
  is_correct,evaluated_at,occurred_at,response)
select pg_temp.quality_id(100+n),pg_temp.quality_id(40+n),version,'formative'::public.evidence_context,1,'evaluated'::public.attempt_status,
  n=11,now()-interval '2 days',now()-interval '2 days','{"answer":"withheld fixture free text"}'::jsonb
from quality_items cross join generate_series(1,11) n where skill_code='G9-NUM-WHOLE-HCF-LCM'
union all
select pg_temp.quality_id(150),pg_temp.quality_id(41),version,'formative'::public.evidence_context,1,'evaluated'::public.attempt_status,true,
  now()-interval '1 day',now()-interval '1 day','{"answer":"private"}'::jsonb
from quality_items where skill_code='G9-NUM-RATIO-RATE';
insert into public.learning_attempt_skill_evidence(learning_attempt_id,skill_id,independence,is_target_skill,cognitive_level,correct)
select a.id,i.skill,'independent',true,i.cognitive_level,a.is_correct
from quality_items i join public.learning_attempts a on a.question_version_id=i.version
where a.student_id in (select pg_temp.quality_id(40+n) from generate_series(1,11) n);
insert into public.learning_attempt_hint_events(learning_attempt_id,question_hint_id,opened_order)
select pg_temp.quality_id(100+n),hint.id,1
from quality_items i join public.question_hints hint on hint.question_version_id=i.version and hint.hint_level=1
cross join generate_series(1,6) n where i.skill_code='G9-NUM-WHOLE-HCF-LCM';

insert into public.independent_practice_sessions(id,student_id,topic_id,skill_id,initial_difficulty,question_limit,request_id,created_at)
select pg_temp.quality_id(200+n),pg_temp.quality_id(40+n),curriculum_topic_id,skill,1,2,pg_temp.quality_id(250+n),
  now()-interval '3 days'
from quality_items cross join generate_series(1,10) n where skill_code='G9-NUM-WHOLE-HCF-LCM';
insert into public.independent_practice_questions(session_id,position,item_id,version_id,skill_id,reason,assigned_at,attempt_id)
select pg_temp.quality_id(200+n),1,item,version,skill,'focus',now()-interval '2 days',
  case when n<=5 then pg_temp.quality_id(100+n) end
from quality_items cross join generate_series(1,10) n where skill_code='G9-NUM-WHOLE-HCF-LCM';

select ok(not has_function_privilege('anon','public.get_admin_grade9_educational_quality(integer,integer)','execute'),
  'anonymous users cannot call the report');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub',pg_temp.quality_id(1)::text,true);
select throws_ok($$select public.get_admin_grade9_educational_quality(1,90)$$,'42501','not_authorized','learner is denied');
select set_config('request.jwt.claim.sub',pg_temp.quality_id(13)::text,true);
select throws_ok($$select public.get_admin_grade9_educational_quality(1,90)$$,'42501','not_authorized','tutor is denied');
select set_config('request.jwt.claim.sub',pg_temp.quality_id(14)::text,true);
select throws_ok($$select public.get_admin_grade9_educational_quality(1,90)$$,'42501','not_authorized','suspended admin is denied');
select set_config('request.jwt.claim.sub',pg_temp.quality_id(12)::text,true);
select throws_ok($$select public.get_admin_grade9_educational_quality(5,90)$$,'22023','invalid_educational_quality_scope','term is bounded');
select throws_ok($$select public.get_admin_grade9_educational_quality(1,999)$$,'22023','invalid_educational_quality_scope','window is bounded');

select set_config('quality.result',public.get_admin_grade9_educational_quality(1,90)::text,true);
create function pg_temp.quality_skill(code text) returns jsonb language sql as $$
  select row from jsonb_array_elements(current_setting('quality.result')::jsonb->'skills') row where row->>'code'=code
$$;
select is((current_setting('quality.result')::jsonb)->>'grade','Grade 9','report scoped to Grade 9');
select is(jsonb_array_length(current_setting('quality.result')::jsonb->'skills'),13,'report covers all active Term 1 skills');
select is(pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,first,learners}','10','other-grade attempts are excluded');
select is((pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,first,value}')::numeric,0::numeric,'first-attempt accuracy uses eligible marked attempts');
select is((pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,hints,value}')::numeric,60::numeric,'hint evidence is counted separately');
select is(pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,independent,status}','insufficient','hinted first attempts do not qualify for independent accuracy');
select is(pg_temp.quality_skill('G9-NUM-RATIO-RATE')#>>'{measures,first,status}','insufficient','one learner cannot produce a visible rate');
select is(pg_temp.quality_skill('G9-NUM-RATIO-RATE')#>>'{measures,first,learners}',null::text,'small sample size is concealed');
select is(pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,retention,status}','empty','no evidence has its own state');
select is((pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,unanswered,value}')::numeric,50::numeric,
  'inactive unanswered work counts only aged practice slots');
select ok((current_setting('quality.result')::jsonb#>'{questions,0,signals}') ?& array['low_first_accuracy','high_hints','unanswered'],
  'version queue flags actionable question evidence');
select ok(strpos(current_setting('quality.result'),'withheld fixture free text')=0,'report excludes raw learner responses');
select ok(strpos(current_setting('quality.result'),'studentId')=0,'report excludes learner identifiers');
select ok(strpos(current_setting('quality.result'),'correct_option')=0,'report excludes answer keys');
select is(jsonb_array_length(public.get_admin_grade9_educational_quality(4,30)->'skills'),6,'Term 4 returns its own active mappings');
reset role;

-- A repeated-exposure scale fixture keeps the term/window workload bounded
-- and verifies that retry volume cannot inflate first-attempt samples.
with inserted as (
  insert into public.learning_attempts(student_id,question_version_id,evidence_context,attempt_number,status,
    is_correct,evaluated_at,occurred_at,response)
  select pg_temp.quality_id(40+n),v.version,'formative',attempt,'evaluated',
    true,now()-interval '1 hour',now()-interval '1 hour'+make_interval(secs=>attempt),'{"answer":"retry"}'
  from quality_items v cross join generate_series(1,10) n cross join generate_series(2,501) attempt
  where v.skill_code='G9-NUM-WHOLE-HCF-LCM'
  returning id,question_version_id
)
insert into public.learning_attempt_skill_evidence(learning_attempt_id,skill_id,independence,is_target_skill,cognitive_level,correct)
select inserted.id,i.skill,'independent',true,i.cognitive_level,true
from inserted join quality_items i on i.version=inserted.question_version_id;

set local role authenticated;
set local statement_timeout='8s';
select set_config('quality.result',public.get_admin_grade9_educational_quality(1,90)::text,true);
select is(pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,first,observations}','10',
  'five thousand retries do not inflate the first-attempt sample');
select is(pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,hints,observations}','5010',
  'aggregate includes counts beyond the API row limit');
reset role;
set local statement_timeout=0;

-- Verify paired change from two distinct items and dated guide completion.
delete from public.learning_attempt_hint_events
where learning_attempt_id in (select pg_temp.quality_id(100+n) from generate_series(1,10) n);
insert into public.learning_activity_templates(id,curriculum_version_id,target_skill_id,code,title,description,
  review_status,reviewed_by,reviewed_at)
select pg_temp.quality_id(300),m.curriculum_version_id,q.skill,'ACT.PACKET09.TEST',
  'Synthetic guided activity','Tests the matched evidence comparison.','approved',pg_temp.quality_id(32),now()
from quality_items q join public.grade9_skill_metadata m on m.curriculum_skill_id=q.skill
where q.skill_code='G9-NUM-WHOLE-HCF-LCM';
insert into public.learning_activity_stages(id,learning_activity_template_id,stage_type,sequence_number,learner_instruction)
values(pg_temp.quality_id(301),pg_temp.quality_id(300),'guided_practice',1,'Compare factors.');
insert into public.learning_activity_stage_questions(learning_activity_stage_id,question_version_id)
select pg_temp.quality_id(301),version from quality_items where skill_code='G9-NUM-RATIO-RATE';
insert into public.learner_activity_progress(student_id,learning_activity_template_id,status,started_at,completed_at)
select pg_temp.quality_id(40+n),pg_temp.quality_id(300),'completed',now()-interval '36 hours',now()-interval '24 hours'
from generate_series(1,10) n;

with followup as (
  select v.id,link.skill_id,v.cognitive_level from public.question_items i
  join public.question_versions v on v.question_item_id=i.id and v.version_number=1
  join public.question_version_skill_links link on link.question_version_id=v.id and link.relationship_type='primary'
  where i.item_code='Q.G9.PRACTICE.G9-NUM-WHOLE-HCF-LCM.2'
), inserted as (
  insert into public.learning_attempts(student_id,question_version_id,evidence_context,attempt_number,status,
    is_correct,evaluated_at,occurred_at,response)
  select pg_temp.quality_id(40+n),followup.id,'formative',1,'evaluated',true,
    now()-interval '23 hours',now()-interval '23 hours','{"answer":"fixture"}'
  from followup cross join generate_series(1,10) n returning id,question_version_id
)
insert into public.learning_attempt_skill_evidence(learning_attempt_id,skill_id,independence,is_target_skill,cognitive_level,correct)
select a.id,f.skill_id,'independent',true,f.cognitive_level,true from inserted a join followup f on f.id=a.question_version_id;
insert into public.skill_mastery_evaluations(id,student_id,skill_id,rule_set_id,state,reason,determined_at)
select pg_temp.quality_id(350+n),pg_temp.quality_id(40+n),i.skill,rule.id,
  case when n<=4 then 'developing'::public.mastery_state else 'secure'::public.mastery_state end,
  'Quality reporting fixture',now()-interval '8 days'
from quality_items i cross join public.mastery_rule_sets rule cross join generate_series(1,10) n
where i.skill_code='G9-NUM-WHOLE-HCF-LCM' and rule.code='GRADE9-EVIDENCE-MASTERY-V2';
insert into public.learning_retention_checks(student_id,skill_id,source_mastery_evaluation_id,rule_set_id,stage,due_at,status,outcome,completed_at)
select m.student_id,m.skill_id,m.id,rule.id,'short_delay',now()-interval '4 days','completed',
  case when n<=8 then 'passed' else 'failed' end,now()-interval '3 days'
from generate_series(1,10) n join public.skill_mastery_evaluations m on m.id=pg_temp.quality_id(350+n)
cross join public.learning_retention_rule_sets rule where rule.code='grade9_default' and rule.version=2;

set local role authenticated;
select set_config('quality.result',public.get_admin_grade9_educational_quality(1,90)::text,true);
select is((pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,afterInstruction,value}')::numeric,100::numeric,
  'paired change uses one fresh response on either side of completed guided work');
select is((pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,retention,value}')::numeric,80::numeric,
  'retention uses completed checks rather than raised or due flags');
select is((pg_temp.quality_skill('G9-NUM-WHOLE-HCF-LCM')#>>'{measures,remediation,value}')::numeric,40::numeric,
  'remediation uses the latest assessed state');
reset role;
select * from finish();
rollback;
