-- Packet 09 extends the reporting surface over the authoritative learning data.
create index if not exists learning_attempts_quality_period_idx
  on public.learning_attempts(occurred_at, question_version_id)
  where evidence_context='formative' and source_submission_id is null and status='evaluated';
create index if not exists independent_practice_quality_period_idx
  on public.independent_practice_questions(assigned_at, skill_id);
create index if not exists learning_retention_quality_attempt_idx
  on public.learning_retention_checks(learning_attempt_id) where learning_attempt_id is not null;
create index if not exists learning_assessment_quality_period_idx
  on public.learning_assessment_sessions(submitted_at, curriculum_version_id)
  where status in ('submitted','timed_out');

-- A null sample distinguishes a suppressed denominator from no observations.
create or replace function private.educational_quality_measure(p_learners bigint, p_count bigint, p_value numeric)
returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object(
    'status',case when coalesce(p_count,0)=0 then 'empty' when p_learners<10 then 'insufficient' else 'available' end,
    'learners',case when p_learners>=10 then p_learners when coalesce(p_count,0)=0 then 0 end,
    'observations',case when p_learners>=10 then p_count when coalesce(p_count,0)=0 then 0 end,
    'value',case when p_learners>=10 then round(p_value,1) end
  );
$$;
revoke all on function private.educational_quality_measure(bigint,bigint,numeric) from public, anon, authenticated;

create or replace function public.get_admin_grade9_educational_quality(p_term integer, p_days integer)
returns jsonb language plpgsql stable security definer set search_path='' set jit=off as $$
declare
  cutoff timestamptz;
  report jsonb;
begin
  perform public.content_admin_required();
  if p_term is null or p_term not between 1 and 4 or p_days is null or p_days not in (30,90,180) then
    raise exception 'invalid_educational_quality_scope' using errcode='22023';
  end if;
  cutoff := now() - make_interval(days=>p_days);

  with skills as materialized (
    select distinct on (s.id) s.id,s.skill_code,s.title,m.display_order,
      topic.id as topic_id,topic.code as topic_code,topic.name as topic_name,
      cv.id as curriculum_id,cv.grade,subject.name as subject_name
    from public.grade9_skill_metadata m
    join public.curriculum_versions cv on cv.id=m.curriculum_version_id and cv.code='CAPS-MATH-G9-2026'
      and cv.is_active and current_date between cv.valid_from and coalesce(cv.valid_until,'infinity'::date)
    join public.subjects subject on subject.id=cv.subject_id
    join public.curriculum_skills s on s.id=m.curriculum_skill_id and s.is_active
    join public.curriculum_topics topic on topic.id=m.curriculum_topic_id and topic.is_active
    join public.curriculum_areas area on area.id=topic.curriculum_area_id and area.is_active
    where m.term=p_term and current_date between m.valid_from and coalesce(m.valid_until,'infinity'::date)
    order by s.id,m.valid_from desc
  ), topics as (
    select distinct topic_id,topic_code,topic_name,curriculum_id from skills
  ), bank as materialized (
    select p.*,v.prompt,v.answer_config->>'type' as answer_type,i.item_code,
      nullif(btrim(v.solution),'') is null or cardinality(public.validate_learning_answer_config(v.answer_config))>0 as invalid_memo
    from public.independent_practice_pool() p
    join skills s on s.id=p.skill_id
    join public.question_versions v on v.id=p.version_id
    join public.question_items i on i.id=p.item_id
  ), bank_counts as (
    select skill_id,count(*) as independent_questions,count(*) filter(where cognitive='problem_solving') as application,
      count(*) filter(where cognitive='knowledge') as l1,count(*) filter(where cognitive='routine') as l2,
      count(*) filter(where cognitive='complex') as l3,count(*) filter(where cognitive='problem_solving') as l4,
      count(distinct (representation,answer_type)) as formats,
      count(*)-count(distinct lower(signature)) as duplicate_prompts
    from bank group by skill_id
  ), drafts as (
    select s.id as skill_id,count(distinct i.id) as unpublished
    from skills s join public.question_version_skill_links link on link.skill_id=s.id and link.relationship_type='primary'
    join public.question_versions v on v.id=link.question_version_id and v.review_status in ('draft','in_review')
    join public.question_items i on i.id=v.question_item_id and i.retired_at is null
    where v.activity_type in ('retrieval','guided_practice','independent_practice','interleaved_review','representation_translation','error_analysis','investigation')
      and not exists (select 1 from public.question_versions published
        where published.question_item_id=i.id and published.review_status='approved')
    group by s.id
  ), stages as materialized (
    select template.id,template.target_skill_id,stage.stage_type,link.question_version_id,
      version.question_item_id,version.representation,version.cognitive_level,item.retired_at,
      version.review_status as question_status, version.solution,
      template.review_status as activity_status
    from skills s join public.learning_activity_templates template on template.target_skill_id=s.id
    join public.learning_activity_stages stage on stage.learning_activity_template_id=template.id
    join public.learning_activity_stage_questions link on link.learning_activity_stage_id=stage.id
    join public.question_versions version on version.id=link.question_version_id
    join public.question_items item on item.id=version.question_item_id
    where template.review_status in ('draft','in_review','approved')
  ), eligible_stages as materialized (
    select st.* from stages st
    where st.activity_status='approved'
      and not exists (select 1 from stages blocked where blocked.id=st.id
        and (blocked.question_status<>'approved' or blocked.retired_at is not null))
  ), stage_counts as (
    select target_skill_id,
      count(distinct question_item_id) filter(where stage_type in ('worked_example','faded_example','guided_practice')) as guided,
      count(distinct question_item_id) filter(where stage_type in ('independent_practice','interleaved_review','exit_check')
        and cognitive_level='problem_solving' and not exists (select 1 from bank where bank.item_id=eligible_stages.question_item_id)) as application,
      bool_or(representation in ('graphical','diagrammatic')) as diagram
    from eligible_stages group by target_skill_id
  ), prereq_gaps as (
    select edge.skill_id,count(*) as missing_explanations
    from skills s join public.skill_prerequisites edge on edge.skill_id=s.id
    join public.curriculum_skills prerequisite on prerequisite.id=edge.prerequisite_skill_id and prerequisite.is_active
    where not exists (
      select 1 from public.learning_skill_content lesson where lesson.curriculum_skill_id=prerequisite.id
        and lesson.review_status='approved')
    group by edge.skill_id
  ), assessment_forms as materialized (
    select d.id,d.curriculum_topic_id,d.assessment_type,
      exists (
        select 1 from public.learning_assessment_form_versions f
        where f.learning_assessment_definition_id=d.id and f.review_status='approved' and f.retired_at is null
          and exists (select 1 from public.learning_assessment_form_questions q where q.learning_assessment_form_version_id=f.id)
      ) and d.review_status='approved' as released
    from public.learning_assessment_definitions d
    join topics t on t.topic_id=d.curriculum_topic_id and t.curriculum_id=d.curriculum_version_id
    where d.review_status<>'retired'
  ), assessment_counts as (
    select curriculum_topic_id,count(*) filter(where released) as released,count(*) filter(where not released) as unpublished,
      count(*) filter(where released and assessment_type='topic_baseline') as baselines,
      count(*) filter(where released and assessment_type in ('endline','mastery_challenge')) as endlines
    from assessment_forms group by curriculum_topic_id
  ), assessed_skills as (
    select distinct q.primary_skill_id as skill_id, d.assessment_type,d.id
    from assessment_forms d
    join public.learning_assessment_form_versions f on f.learning_assessment_definition_id=d.id
      and f.review_status='approved' and f.retired_at is null
    join public.learning_assessment_form_questions q on q.learning_assessment_form_version_id=f.id
    where d.released
  ), skill_forms as (
    select skill_id,count(*) filter(where assessment_type='topic_baseline') as baselines,
      count(*) filter(where assessment_type in ('endline','mastery_challenge')) as endlines
    from assessed_skills group by skill_id
  ), learners as materialized (
    select student.id from public.students student
    where student.archived_at is null
      and regexp_replace(lower(btrim(student.grade)), '^grade[[:space:]]*', '')='9'
  ), answers as materialized (
    select s.id as skill_id,a.id,a.student_id,a.occurred_at,a.is_correct,
      v.id as version_id,v.question_item_id,v.cognitive_level,v.activity_type,v.representation,
      exists (select 1 from public.learning_attempt_hint_events hint where hint.learning_attempt_id=a.id) as hinted,
      (e.independence='independent' and (
        exists (select 1 from public.independent_practice_questions q where q.attempt_id=a.id)
        or (v.activity_type in ('independent_practice','interleaved_review','investigation')
          and not exists (
            select 1 from public.learning_activity_stage_questions link
            join public.learning_activity_stages stage on stage.id=link.learning_activity_stage_id
            where link.question_version_id=v.id and stage.stage_type not in ('independent_practice','interleaved_review','exit_check')
          ))
      )) as independent,
      not exists (
        select 1 from public.question_versions sibling join public.learning_attempts prior on prior.question_version_id=sibling.id
        where sibling.question_item_id=v.question_item_id and prior.student_id=a.student_id
          and prior.status<>'voided' and prior.source_submission_id is null
          and (prior.occurred_at,prior.attempt_number,prior.id)<(a.occurred_at,a.attempt_number,a.id)
      ) as first_exposure,
      lower(btrim(regexp_replace(v.prompt,'[[:space:]]+',' ','g'))) as prompt_key
    from public.learning_attempts a
    join learners on learners.id=a.student_id
    join public.learning_attempt_skill_evidence e on e.learning_attempt_id=a.id and e.is_target_skill
    join skills s on s.id=e.skill_id
    join public.question_versions v on v.id=a.question_version_id
    where a.occurred_at>=cutoff and a.occurred_at<=now()
      and a.evidence_context='formative' and a.source_submission_id is null and a.status='evaluated'
      and v.activity_type not in ('diagnostic','caps_assessment','delayed_retention')
      and not exists (select 1 from public.diagnostic_blueprint_questions d where d.question_version_id=v.id)
      and not exists (select 1 from public.learning_retention_checks q where q.learning_attempt_id=a.id)
  ), skill_attempts as (
    select skill_id,
      count(distinct student_id) filter(where independent and not hinted and first_exposure) as independent_learners,
      count(*) filter(where independent and not hinted and first_exposure) as independent_n,
      avg(is_correct::int) filter(where independent and not hinted and first_exposure) as independent_accuracy,
      count(distinct student_id) filter(where first_exposure) as first_learners,
      count(*) filter(where first_exposure) as first_n, avg(is_correct::int) filter(where first_exposure) as first_accuracy,
      count(distinct student_id) as learners,count(*) as n,avg(hinted::int) as hint_rate,
      count(distinct student_id) filter(where independent and not hinted and first_exposure and cognitive_level='problem_solving') as transfer_learners,
      count(*) filter(where independent and not hinted and first_exposure and cognitive_level='problem_solving') as transfer_n,
      avg(is_correct::int) filter(where independent and not hinted and first_exposure and cognitive_level='problem_solving') as transfer_accuracy
    from answers group by skill_id
  ), instruction_windows as (
    select progress.id,progress.student_id,activity.target_skill_id as skill_id,progress.started_at,progress.completed_at
    from public.learner_activity_progress progress
    join (select distinct id,target_skill_id from eligible_stages where stage_type in ('worked_example','faded_example','guided_practice')) activity
      on activity.id=progress.learning_activity_template_id
    where progress.status='completed' and progress.completed_at>=cutoff and progress.completed_at<=now()
  ), independent_answers as (
    select student_id,skill_id,occurred_at,id,is_correct,prompt_key from answers
    where independent and not hinted and first_exposure
  ), before_instruction as (
    select distinct on (instruction.id) instruction.*,a.is_correct as before_correct,a.prompt_key
    from instruction_windows instruction join independent_answers a
      on a.student_id=instruction.student_id and a.skill_id=instruction.skill_id
      and a.occurred_at<instruction.started_at and a.occurred_at>=instruction.started_at-interval '14 days'
    order by instruction.id,a.occurred_at desc,a.id desc
  ), after_instruction as (
    select distinct on (before.id) before.*,a.is_correct as after_correct
    from before_instruction before join independent_answers a
      on a.student_id=before.student_id and a.skill_id=before.skill_id and a.prompt_key<>before.prompt_key
      and a.occurred_at>before.completed_at and a.occurred_at<=before.completed_at+interval '14 days'
    order by before.id,a.occurred_at,a.id
  ), instruction_pairs as (
    select distinct on (student_id,skill_id) skill_id,student_id,before_correct,after_correct
    from after_instruction order by student_id,skill_id,completed_at desc,id
  ), changes as (
    select skill_id,count(*) as n,avg(after_correct::int-before_correct::int) as delta
    from instruction_pairs group by skill_id
  ), repeated as (
    select a.skill_id,tag.code,tag.name,a.student_id
    from answers a
    join public.learner_misconception_evidence e on e.learning_attempt_id=a.id
    join public.learner_misconceptions observed on observed.id=e.learner_misconception_id and observed.student_id=a.student_id
    join public.misconceptions tag on tag.id=observed.misconception_id and tag.skill_id=a.skill_id
    where not a.is_correct and a.independent and not a.hinted and a.first_exposure and observed.state in ('suspected','confirmed')
    group by a.skill_id,tag.code,tag.name,a.student_id having count(distinct a.prompt_key)>=2
  ), misconception_counts as (
    select skill_id,code,name,count(*) as learners from repeated
    group by skill_id,code,name having count(*)>=10
  ), mastery_latest as (
    select distinct on (m.skill_id,m.student_id) m.skill_id,m.student_id,m.state
    from skills s join public.skill_mastery_evaluations m on m.skill_id=s.id
    join learners l on l.id=m.student_id where m.determined_at>=cutoff and m.determined_at<=now()
    order by m.skill_id,m.student_id,m.determined_at desc,m.id desc
  ), mastery_counts as (
    select skill_id,count(*) as n,avg((state in ('emerging','developing'))::int) as needs_support
    from mastery_latest where state<>'unassessed' group by skill_id
  ), retention_counts as (
    select q.skill_id,count(distinct q.student_id) as learners,count(*) as n,avg((q.outcome='passed')::int) as pass_rate
    from skills s join public.learning_retention_checks q on q.skill_id=s.id
    join learners l on l.id=q.student_id
    where q.status='completed' and q.outcome is not null and q.completed_at>=cutoff and q.completed_at<=now()
    group by q.skill_id
  ), raw_form_results as (
    select r.skill_id,session.student_id,
      case when session.assessment_type='topic_baseline' then 'baseline' else 'endline' end as kind,
      session.id,session.submitted_at,sum(r.marks_awarded)/nullif(sum(r.marks_available),0) as score
    from public.learning_assessment_sessions session
    join learners l on l.id=session.student_id
    join public.learning_assessment_session_question_results r on r.learning_assessment_session_id=session.id
    join skills s on s.id=r.skill_id and s.curriculum_id=session.curriculum_version_id
    where session.status in ('submitted','timed_out') and session.submitted_at>=cutoff and session.submitted_at<=now()
      and session.assessment_type in ('topic_baseline','endline','mastery_challenge')
    group by r.skill_id,session.id
  ), formal_latest as (
    select distinct on (skill_id,student_id,kind) skill_id,student_id,kind,score
    from raw_form_results order by skill_id,student_id,kind,submitted_at desc,id desc
  ), formal_counts as (
    select skill_id,count(*) filter(where kind='baseline') as baseline_n,
      avg(score) filter(where kind='baseline') as baseline_score,count(*) filter(where kind='endline') as endline_n,
      avg(score) filter(where kind='endline') as endline_score
    from formal_latest group by skill_id
  ), slot_observations as materialized (
    select q.skill_id,q.version_id,session.student_id,
      attempt.id is null and session.completed_at is null and not exists (
        select 1 from public.independent_practice_questions later where later.session_id=q.session_id and later.position>q.position
      ) as inactive_unanswered
    from public.independent_practice_questions q
    join skills s on s.id=q.skill_id
    join public.independent_practice_sessions session on session.id=q.session_id
    join learners l on l.id=session.student_id
    left join public.learning_attempts attempt on attempt.id=q.attempt_id and attempt.status<>'voided'
    where q.assigned_at>=cutoff and q.assigned_at<=now()-interval '24 hours'
  ), exposures as (
    select skill_id,version_id,count(distinct student_id) as learners,count(*) as n,
      avg(inactive_unanswered::int) as inactive_rate
    from slot_observations group by grouping sets ((skill_id,version_id),(skill_id))
  ), activity_followthrough as (
    select activity.target_skill_id as skill_id,count(distinct progress.student_id) as learners,count(*) as n,
      avg((progress.status='in_progress')::int) as unfinished_rate
    from public.learner_activity_progress progress
    join (select distinct id,target_skill_id from eligible_stages) activity on activity.id=progress.learning_activity_template_id
    join learners l on l.id=progress.student_id
    where progress.started_at>=cutoff and progress.started_at<=now()-interval '7 days'
    group by activity.target_skill_id
  ), question_counts as (
    select version_id,count(distinct student_id) filter(where first_exposure) as first_learners,
      count(*) filter(where first_exposure) as first_n,avg(is_correct::int) filter(where first_exposure) as accuracy,
      count(distinct student_id) as learners,count(*) as n,avg(hinted::int) as hint_rate,
      count(distinct student_id) filter(where not is_correct) as wrong_learners
    from answers group by version_id
  ), review_candidates as (
    select * from bank
    union all
    (select distinct on (i.id) i.id,v.id,v.version_number,s.id,s.topic_id,v.difficulty,v.cognitive_level,
      v.representation,btrim(regexp_replace(v.prompt,'[[:space:]]+',' ','g')),v.prompt,
      v.answer_config->>'type',i.item_code,true
    from skills s
    join public.question_version_skill_links link on link.skill_id=s.id and link.relationship_type='primary'
    join public.question_versions v on v.id=link.question_version_id and v.review_status='approved'
    join public.question_items i on i.id=v.question_item_id and i.retired_at is null and i.curriculum_version_id=s.curriculum_id
    where v.activity_type in ('guided_practice','independent_practice','interleaved_review','investigation')
      and (nullif(btrim(v.solution),'') is null or cardinality(public.validate_learning_answer_config(v.answer_config))>0)
      and not exists (select 1 from bank b where b.item_id=i.id)
    order by 1,3 desc)
  ), question_checks as (
    select b.*,s.skill_code,c.first_learners,c.first_n,c.accuracy,c.learners,c.n,c.hint_rate,
      x.learners as exposure_learners,x.n as exposure_n,x.inactive_rate,
      array_remove(array[
        case when b.invalid_memo then 'memo_configuration' end,
        case when c.first_learners>=10 and c.wrong_learners>=10 and c.accuracy<=0.35 then 'low_first_accuracy' end,
        case when c.learners>=10 and c.hint_rate>=0.60 then 'high_hints' end,
        case when x.learners>=10 and x.inactive_rate>=0.35 then 'unanswered' end
      ],null) as signals
    from review_candidates b join skills s on s.id=b.skill_id
    left join question_counts c on c.version_id=b.version_id
    left join exposures x on x.version_id=b.version_id and x.skill_id=b.skill_id
  ), question_queue as (
    select * from question_checks where cardinality(signals)>0
    order by invalid_memo desc,cardinality(signals) desc,coalesce(first_n,0) desc,item_code
    limit 12
  )
  select jsonb_build_object(
    'term',p_term,'days',p_days,'minimumLearners',10,
    'grade',coalesce((select grade from skills limit 1),'Grade 9'),
    'subject',coalesce((select subject_name from skills limit 1),'Mathematics'),
    'topics',coalesce((select jsonb_agg(jsonb_build_object(
      'code',t.topic_code,'name',t.topic_name,'baselineForms',coalesce(forms.baselines,0),
      'endlineForms',coalesce(forms.endlines,0),'unpublishedForms',coalesce(forms.unpublished,0)
    ) order by t.topic_name,t.topic_code) from topics t left join assessment_counts forms on forms.curriculum_topic_id=t.topic_id),'[]'::jsonb),
    'skills',coalesce((select jsonb_agg(jsonb_build_object(
      'code',s.skill_code,'title',s.title,'topicCode',s.topic_code,
      'theory',coalesce(lesson.review_status::text,'missing'),
      'objective',coalesce(nullif(btrim(lesson.learning_objective),'') is not null,false),
      'workedExample',coalesce(nullif(btrim(lesson.worked_example),'') is not null,false),
      'misconceptionNote',coalesce(nullif(btrim(lesson.common_misconception),'') is not null,false),
      'guided',coalesce(stage.guided,0),'diagram',coalesce(stage.diagram,false),
      'practice',coalesce(b.independent_questions,0),'application',coalesce(b.application,0)+coalesce(stage.application,0),
      'formats',coalesce(b.formats,0),'duplicatePrompts',coalesce(b.duplicate_prompts,0),
      'cognitive',jsonb_build_array(coalesce(b.l1,0),coalesce(b.l2,0),coalesce(b.l3,0),coalesce(b.l4,0)),
      'pendingQuestions',coalesce(d.unpublished,0),'missingPrerequisites',coalesce(p.missing_explanations,0),
      'baselineForms',coalesce(forms.baselines,0),'endlineForms',coalesce(forms.endlines,0),
      'measures',jsonb_build_object(
        'independent',private.educational_quality_measure(a.independent_learners,a.independent_n,100*a.independent_accuracy),
        'first',private.educational_quality_measure(a.first_learners,a.first_n,100*a.first_accuracy),
        'hints',private.educational_quality_measure(a.learners,a.n,100*a.hint_rate),
        'unanswered',private.educational_quality_measure(x.learners,x.n,100*x.inactive_rate),
        'unfinishedActivity',private.educational_quality_measure(activity.learners,activity.n,100*activity.unfinished_rate),
        'afterInstruction',private.educational_quality_measure(changes.n,changes.n,100*changes.delta),
        'transfer',private.educational_quality_measure(a.transfer_learners,a.transfer_n,100*a.transfer_accuracy),
        'baseline',private.educational_quality_measure(formal.baseline_n,formal.baseline_n,100*formal.baseline_score),
        'endline',private.educational_quality_measure(formal.endline_n,formal.endline_n,100*formal.endline_score),
        'retention',private.educational_quality_measure(retention.learners,retention.n,100*retention.pass_rate),
        'remediation',private.educational_quality_measure(mastery.n,mastery.n,100*mastery.needs_support)
      ),
      'misconceptions',coalesce((select jsonb_agg(jsonb_build_object('code',code,'name',name,'learners',learners)
        order by learners desc,code) from misconception_counts repeated where repeated.skill_id=s.id),'[]'::jsonb)
    ) order by s.topic_name,s.display_order,s.skill_code)
    from skills s
    left join public.learning_skill_content lesson on lesson.curriculum_skill_id=s.id
    left join bank_counts b on b.skill_id=s.id
    left join drafts d on d.skill_id=s.id
    left join stage_counts stage on stage.target_skill_id=s.id
    left join prereq_gaps p on p.skill_id=s.id
    left join skill_forms forms on forms.skill_id=s.id
    left join skill_attempts a on a.skill_id=s.id
    left join exposures x on x.skill_id=s.id and x.version_id is null
    left join activity_followthrough activity on activity.skill_id=s.id
    left join changes on changes.skill_id=s.id
    left join formal_counts formal on formal.skill_id=s.id
    left join retention_counts retention on retention.skill_id=s.id
    left join mastery_counts mastery on mastery.skill_id=s.id),'[]'::jsonb),
    'questions',coalesce((select jsonb_agg(jsonb_build_object(
      'versionId',q.version_id,'itemCode',q.item_code,'version',q.version_number,'skillCode',q.skill_code,
      'prompt',q.prompt,'signals',q.signals,
      'first',private.educational_quality_measure(q.first_learners,q.first_n,100*q.accuracy),
      'hints',private.educational_quality_measure(q.learners,q.n,100*q.hint_rate),
      'unanswered',private.educational_quality_measure(q.exposure_learners,q.exposure_n,100*q.inactive_rate)
    ) order by q.invalid_memo desc,cardinality(q.signals) desc,coalesce(q.first_n,0) desc,q.item_code) from question_queue q),'[]'::jsonb)
  ) into report;
  return report;
end;
$$;
revoke all on function public.get_admin_grade9_educational_quality(integer,integer) from public, anon;
grant execute on function public.get_admin_grade9_educational_quality(integer,integer) to authenticated;
