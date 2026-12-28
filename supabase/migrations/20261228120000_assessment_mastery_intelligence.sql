-- Packet 07. Rules are additive, and historical results keep the original rule ids.
insert into public.mastery_rule_sets (code, version, name, configuration, is_active)
values ('GRADE9-EVIDENCE-MASTERY-V2', 2, 'Distinct independent Grade 9 evidence',
  '{"minimumIndependentQuestions":4,"minimumIndependentAccuracy":0.8,"minimumDistinctOccasions":2,
    "minimumFormats":2,"minimumComplexSuccesses":1,"minimumDevelopingSuccesses":2,
    "recentWindow":3,"maximumRecentErrors":1,"maximumScoreQuestions":12,
    "misconceptionLookbackDays":30}'::jsonb, true)
on conflict (code, version) do nothing;

insert into public.recommendation_rule_sets (code, version, name, configuration, is_active)
values ('GRADE9-EVIDENCE-RECOMMENDATIONS-V2', 2, 'Grade 9 next actions from evidence',
  '{"complexAccuracyThreshold":0.6,"hintDependencyThreshold":0.5}'::jsonb, true)
on conflict (code, version) do nothing;

-- The existing service consumer selects the active set. Old rows remain usable for audit.
update public.mastery_rule_sets set is_active = false
where code = 'PILOT-MASTERY' and version = 1 and is_active;
update public.recommendation_rule_sets set is_active = false
where code = 'PILOT-RECOMMENDATIONS' and version = 1 and is_active;

create or replace function public.get_skill_mastery_evidence_input(
  p_student_id uuid, p_skill_id uuid, p_misconception_lookback_days integer
) returns jsonb
language sql stable set search_path = '' as $$
  with attempts as (
    select evidence.id, evidence.is_target_skill, evidence.cognitive_level, evidence.correct,
      (evidence.independence = 'independent' and not exists (
        select 1 from public.learning_attempt_hint_events hint where hint.learning_attempt_id = attempt.id
      )) as independent,
      attempt.id as attempt_id, attempt.occurred_at, evidence.recorded_at, version.question_item_id,
      lower(btrim(regexp_replace(version.prompt, '[[:space:]]+', ' ', 'g'))) as prompt_key,
      coalesce(nullif(version.answer_config->>'type', ''),
        case when version.answer_config ? 'correct_option' then 'multiple_choice' else 'response' end)
        || ':' || version.representation::text as format,
      case
        when version.activity_type = 'diagnostic' or exists (
          select 1 from public.diagnostic_blueprint_questions d where d.question_version_id = version.id
        ) then 'diagnostic'
        when attempt.evidence_context = 'formal_caps_assessment' or version.activity_type = 'caps_assessment'
          then 'topic'
        when exists (select 1 from public.independent_practice_questions q where q.attempt_id = attempt.id)
          then case when evidence.cognitive_level = 'problem_solving' then 'transfer' else 'independent' end
        when (version.activity_type in ('independent_practice','interleaved_review','investigation')
          or exists (
            select 1 from public.learning_activity_stage_questions q
            join public.learning_activity_stages stage on stage.id = q.learning_activity_stage_id
            where q.question_version_id = version.id
              and stage.stage_type in ('independent_practice','interleaved_review','exit_check')
          )) and not exists (
            select 1 from public.learning_activity_stage_questions q
            join public.learning_activity_stages stage on stage.id = q.learning_activity_stage_id
            where q.question_version_id = version.id
              and stage.stage_type not in ('independent_practice','interleaved_review','exit_check')
          ) then case when evidence.cognitive_level = 'problem_solving' then 'transfer' else 'independent' end
        else 'formative'
      end as purpose
    from public.learning_attempt_skill_evidence evidence
    join public.learning_attempts attempt on attempt.id = evidence.learning_attempt_id
    join public.question_versions version on version.id = attempt.question_version_id
    where evidence.skill_id = p_skill_id and attempt.student_id = p_student_id
      and attempt.status = 'evaluated' and attempt.source_submission_id is null
  ), retention as (
    select a.id as evidence_id, check_row.id, check_row.outcome, check_row.completed_at
    from public.learning_retention_checks check_row
    join attempts a on a.attempt_id = check_row.learning_attempt_id and a.is_target_skill
      and a.occurred_at >= greatest(check_row.due_at, check_row.created_at)
    where check_row.student_id = p_student_id and check_row.skill_id = p_skill_id
      and check_row.status = 'completed'
    order by check_row.completed_at desc, check_row.id desc limit 1
  ), active_signals as (
    select observed.id, observed.state, observed.determined_at, tag.code, observed.misconception_id
    from public.misconceptions tag
    join lateral (
      select history.id, history.state, history.determined_at, history.misconception_id
      from public.learner_misconceptions history
      where history.student_id = p_student_id and history.misconception_id = tag.id
      order by history.determined_at desc, history.id desc limit 1
    ) observed on true
    where tag.skill_id = p_skill_id and tag.is_active
  ), current_signals as (
    select observed.*, count(distinct a.question_item_id)::integer as evidence_count
    from active_signals latest
    join public.learner_misconceptions observed on observed.id = latest.id
    left join public.learner_misconceptions previous on previous.student_id = p_student_id
      and previous.misconception_id = observed.misconception_id and previous.state <> 'resolved'
      and previous.determined_at >= now() - make_interval(days => p_misconception_lookback_days)
      and not exists (
        select 1 from public.learner_misconceptions resolution
        where resolution.student_id = p_student_id and resolution.misconception_id = observed.misconception_id
          and resolution.state = 'resolved' and resolution.determined_at >= previous.determined_at
      )
    left join public.learner_misconception_evidence match on match.learner_misconception_id = previous.id
    left join attempts a on a.attempt_id = match.learning_attempt_id and a.independent and not a.correct and a.is_target_skill
    where latest.state <> 'resolved' and latest.determined_at >= now() - make_interval(days => p_misconception_lookback_days)
    group by observed.id
  )
  select jsonb_build_object(
    'asOf', now(),
    'evidence', coalesce((select jsonb_agg(jsonb_build_object(
      'id', a.id, 'itemId', a.question_item_id, 'promptKey', a.prompt_key, 'format', a.format,
      'occurredAt', a.occurred_at, 'isTargetSkill', a.is_target_skill, 'independent', a.independent,
      'cognitiveLevel', a.cognitive_level, 'correct', a.correct,
      'purpose', case when exists (
        select 1 from public.learning_retention_checks completed
        where completed.student_id = p_student_id and completed.skill_id = p_skill_id
          and completed.learning_attempt_id = a.attempt_id and completed.status = 'completed'
          and a.occurred_at >= greatest(completed.due_at, completed.created_at)
      ) then 'retention' else a.purpose end
    ) order by a.occurred_at,a.id) from attempts a where a.purpose <> 'topic'), '[]'::jsonb),
    'misconceptions', coalesce((select jsonb_agg(jsonb_build_object(
      'id', signal.id, 'code', tag.code, 'state', signal.state, 'evidenceCount', signal.evidence_count,
      'critical', signal.state = 'confirmed' or signal.evidence_count >= 2
    ) order by tag.code)
    from current_signals signal join public.misconceptions tag on tag.id = signal.misconception_id), '[]'::jsonb),
    'retention', (select jsonb_build_object('evidenceId', evidence_id, 'outcome', outcome, 'id', id) from retention),
    'prerequisites', coalesce((select jsonb_agg(jsonb_build_object(
      'id', skill.id, 'code', skill.skill_code, 'state', coalesce(latest.state::text, 'unassessed')
    ) order by skill.skill_code)
    from public.skill_prerequisites edge
    join public.curriculum_skills skill on skill.id = edge.prerequisite_skill_id and skill.is_active
    left join lateral (
      select evaluation.state from public.skill_mastery_evaluations evaluation
      where evaluation.student_id = p_student_id and evaluation.skill_id = skill.id
      order by evaluation.determined_at desc, evaluation.id desc limit 1
    ) latest on true where edge.skill_id = p_skill_id), '[]'::jsonb)
  );
$$;
revoke all on function public.get_skill_mastery_evidence_input(uuid,uuid,integer) from public, anon, authenticated;
grant execute on function public.get_skill_mastery_evidence_input(uuid,uuid,integer) to service_role;


-- Completion requires an eligible attempt made after the scheduled delay.
create or replace function public.complete_my_learning_retention_check(p_retention_check_id uuid, p_activity_code text)
returns text language plpgsql security definer set search_path='' as $$
declare v_check public.learning_retention_checks; v_attempt uuid; v_independent boolean; v_correct boolean; v_outcome text; v_next_stage text; v_next_days integer; v_rule public.learning_retention_rule_sets;
begin
  if public.current_profile_role() is distinct from 'student' then raise exception 'not_authorized' using errcode='42501'; end if;
  select * into v_check from public.learning_retention_checks where id=p_retention_check_id and student_id=public.current_student_id() for update;
  if not found then raise exception 'retention_check_not_available' using errcode='P0002'; end if;
  if v_check.status = 'completed' then
    if exists (
      select 1 from public.learning_activity_templates template
      join public.learning_activity_stages stage on stage.learning_activity_template_id = template.id
      join public.learning_activity_stage_questions link on link.learning_activity_stage_id = stage.id
      join public.learning_attempts attempt on attempt.question_version_id = link.question_version_id
      where template.code = p_activity_code and template.target_skill_id = v_check.skill_id
        and stage.stage_type = 'delayed_retrieval' and attempt.id = v_check.learning_attempt_id
    ) then return v_check.outcome; end if;
    raise exception 'retention_check_not_available' using errcode='P0002';
  end if;
  if v_check.status not in ('scheduled','due') or v_check.due_at > now() then
    raise exception 'retention_check_not_available' using errcode='P0002';
  end if;
  select rule.* into v_rule from public.learning_retention_rule_sets rule where rule.id=v_check.rule_set_id;
  select evidence.learning_attempt_id, (evidence.independence='independent' and not exists (
    select 1 from public.learning_attempt_hint_events hint where hint.learning_attempt_id = attempt.id
  )), evidence.correct into v_attempt,v_independent,v_correct
  from public.learning_attempt_skill_evidence evidence join public.learning_attempts attempt on attempt.id=evidence.learning_attempt_id
  join public.learning_activity_stages stage on true join public.learning_activity_templates template on template.id=stage.learning_activity_template_id
  join public.learning_activity_stage_questions link on link.learning_activity_stage_id=stage.id and link.question_version_id=attempt.question_version_id
  where attempt.student_id=v_check.student_id and evidence.skill_id=v_check.skill_id and template.code=p_activity_code and template.review_status='approved'
    and template.target_skill_id = v_check.skill_id and stage.stage_type='delayed_retrieval'
    and attempt.status = 'evaluated' and attempt.source_submission_id is null and evidence.is_target_skill
    and attempt.occurred_at >= greatest(v_check.due_at,v_check.created_at)
    and attempt.id = v_check.learning_attempt_id
    and not exists (
      select 1 from public.learning_retention_checks used
      where used.id <> v_check.id and used.learning_attempt_id = attempt.id
    )
  order by attempt.occurred_at desc, attempt.id desc limit 1;
  if v_attempt is null then raise exception 'retention_evidence_not_available' using errcode='23514'; end if;
  v_outcome:=case when v_correct and v_independent then 'passed' when v_correct then 'assisted' else 'failed' end;
  update public.learning_retention_checks set status='completed',outcome=v_outcome,learning_attempt_id=v_attempt,completed_at=now() where id=v_check.id;
  insert into public.learning_retention_check_events(retention_check_id,event_type,metadata) values(v_check.id,'completed',jsonb_build_object('outcome',v_outcome));
  if v_outcome='passed' then
    v_next_stage:=case v_check.stage when 'short_delay' then 'medium_delay' when 'medium_delay' then 'long_delay' else null end;
    v_next_days:=case v_check.stage when 'short_delay' then v_rule.medium_delay_days when 'medium_delay' then v_rule.long_delay_days else null end;
    if v_next_stage is not null then
      insert into public.learning_retention_checks(student_id,skill_id,source_mastery_evaluation_id,rule_set_id,stage,due_at)
      values(v_check.student_id,v_check.skill_id,v_check.source_mastery_evaluation_id,v_check.rule_set_id,v_next_stage,now()+make_interval(days=>v_next_days))
      on conflict(student_id,skill_id,source_mastery_evaluation_id,stage) do nothing;
    end if;
  elsif v_outcome='failed' then
    update public.learning_retention_checks set status='superseded' where student_id=v_check.student_id and skill_id=v_check.skill_id and status in ('scheduled','due');
  end if;
  perform public.log_audit_event('learning_retention.completed','learning_retention_check',v_check.id::text,jsonb_build_object('outcome',v_outcome));
  return v_outcome;
end; $$;

-- Serialize automatic writes and preserve their contextual evidence for audit.
create or replace function public.persist_automatic_learning_decision(
  p_student_id uuid, p_skill_id uuid, p_mastery_rule_set_id uuid, p_state public.mastery_state,
  p_reason text, p_reason_codes text[], p_evidence_ids uuid[], p_fingerprint text,
  p_recommendation_rule_set_id uuid default null, p_recommendation_type public.intervention_type default null,
  p_recommended_sequence text[] default '{}', p_recommendation_reason text default null, p_recommendation_reason_codes text[] default '{}',
  p_recommendation_skill_id uuid default null
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_mastery_id uuid;
  v_recommendation_id uuid;
  v_context jsonb;
  v_as_of timestamptz;
  v_v2 boolean;
begin
  if auth.role() <> 'service_role' then raise exception 'not_authorized' using errcode = '42501'; end if;
  select exists (select 1 from public.mastery_rule_sets where id = p_mastery_rule_set_id
    and code = 'GRADE9-EVIDENCE-MASTERY-V2') into v_v2;
  if v_v2 then
    v_context := p_fingerprint::jsonb;
    v_as_of := (v_context->>'asOf')::timestamptz;
    if v_as_of is null or v_context->>'assessmentMasteryV2' is distinct from 'true' then
      raise exception 'mastery_evidence_context_required' using errcode = '22023';
    end if;
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_student_id::text || ':' || p_skill_id::text, 0));
    if exists (
      select 1 from public.learning_attempt_skill_evidence evidence
      join public.learning_attempts attempt on attempt.id = evidence.learning_attempt_id
      where evidence.skill_id = p_skill_id and attempt.student_id = p_student_id
        and attempt.source_submission_id is null and evidence.recorded_at > v_as_of
    ) or exists (
      select 1 from public.learner_misconceptions observed
      join public.misconceptions tag on tag.id = observed.misconception_id
      where observed.student_id = p_student_id and tag.skill_id = p_skill_id and observed.determined_at > v_as_of
    ) or exists (
      select 1 from public.learning_retention_checks check_row
      where check_row.student_id = p_student_id and check_row.skill_id = p_skill_id and check_row.completed_at > v_as_of
    ) then return null; end if;

    -- Compact identity for deterministic retries. The unabridged inputs are audited below.
    p_fingerprint := 'v2:' || md5(((v_context - 'asOf') ||
      jsonb_build_object('evidenceIds',coalesce(p_evidence_ids,'{}')))::text);
    select id into v_mastery_id from public.skill_mastery_evaluations
    where student_id = p_student_id and skill_id = p_skill_id and rule_set_id = p_mastery_rule_set_id
      and automatic_evidence_fingerprint = p_fingerprint;
    if found then return v_mastery_id; end if;
  end if;
  insert into public.skill_mastery_evaluations (student_id, skill_id, rule_set_id, state, reason, reason_codes, automatic_evidence_fingerprint, determined_at)
  values (p_student_id, p_skill_id, p_mastery_rule_set_id, p_state, p_reason, coalesce(p_reason_codes, '{}'), p_fingerprint,
    case when v_v2 then clock_timestamp() else now() end)
  on conflict (student_id, skill_id, rule_set_id, automatic_evidence_fingerprint) where automatic_evidence_fingerprint is not null
  do update set id = public.skill_mastery_evaluations.id returning id into v_mastery_id;
  insert into public.skill_mastery_evaluation_evidence (mastery_evaluation_id, learning_attempt_skill_evidence_id)
  select v_mastery_id, id from unnest(coalesce(p_evidence_ids, '{}')) id on conflict do nothing;
  if v_v2 then
    insert into public.skill_mastery_evaluation_evidence (mastery_evaluation_id, learner_misconception_id)
    select v_mastery_id, observed.id
    from jsonb_array_elements_text(coalesce(v_context->'misconceptionIds', '[]'::jsonb)) input(id)
    join public.learner_misconceptions observed on observed.id = input.id::uuid and observed.student_id = p_student_id
    join public.misconceptions tag on tag.id = observed.misconception_id and tag.skill_id = p_skill_id
    on conflict do nothing;
  end if;
  if p_recommendation_rule_set_id is not null and p_recommendation_type is not null then
    select id into v_recommendation_id from public.grade9_learning_recommendations r
    where r.student_id=p_student_id and r.skill_id=coalesce(p_recommendation_skill_id,p_skill_id) and r.status='open' and r.rule_set_id=p_recommendation_rule_set_id
      and r.recommendation_type=p_recommendation_type and r.reason=p_recommendation_reason
      and (not v_v2 or r.mastery_evaluation_id = v_mastery_id) limit 1;
    if v_recommendation_id is null then
      insert into public.grade9_learning_recommendations (student_id,skill_id,mastery_evaluation_id,rule_set_id,recommendation_type,recommended_sequence,reason)
      values (p_student_id,coalesce(p_recommendation_skill_id,p_skill_id),v_mastery_id,p_recommendation_rule_set_id,p_recommendation_type,coalesce(p_recommended_sequence,'{}'),p_recommendation_reason) returning id into v_recommendation_id;
      insert into public.learning_recommendation_reasons(recommendation_id,reason_code)
      select v_recommendation_id, code from unnest(coalesce(p_recommendation_reason_codes,'{}')) code on conflict do nothing;
    end if;
  end if;
  perform public.log_audit_event('learning_decision.automatic', 'skill_mastery_evaluation', v_mastery_id::text, jsonb_build_object('student_id',p_student_id,'skill_id',p_skill_id,'evidenceContext',v_context));
  return v_mastery_id;
end; $$;

-- V2 suggestions are optional additions to the learner journey.
create or replace function public.get_my_next_learning_step()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_student_id uuid;
  v_optional jsonb;
  v_activity jsonb;
begin
  if public.current_profile_role() <> 'student' then raise exception 'not_authorized' using errcode='42501'; end if;
  v_student_id := public.current_student_id();
  select jsonb_build_object(
    'recommendationId', r.id, 'targetSkillCode', focus.skill_code, 'targetSkillName', focus.title,
    'topicCode', origin_topic.code, 'term', origin.term, 'learnerReason', r.reason,
    'action', case
      when r.recommendation_type = 'prerequisite_remediation' then 'prerequisite'
      when reasons.codes && array['REPEATED_MISCONCEPTION','UNRESOLVED_CRITICAL_MISCONCEPTION'] then 'discover'
      when 'READY_FOR_APPLICATION' = any(reasons.codes) then 'apply'
      when 'MORE_INDEPENDENT_EVIDENCE' = any(reasons.codes)
        and exists (select 1 from public.independent_practice_pool() q where q.skill_id = focus.id) then 'practice'
      else 'guided'
    end,
    'targetTopicCode', coalesce(focus_topic.code, origin_topic.code)
  ) into v_optional
  from public.grade9_learning_recommendations r
  join public.recommendation_rule_sets rule on rule.id = r.rule_set_id and rule.code = 'GRADE9-EVIDENCE-RECOMMENDATIONS-V2'
  join public.skill_mastery_evaluations evaluation on evaluation.id = r.mastery_evaluation_id
  join public.curriculum_skills focus on focus.id = r.skill_id and focus.is_active
  join public.grade9_skill_metadata origin on origin.curriculum_skill_id = evaluation.skill_id and origin.valid_until is null
  join public.curriculum_topics origin_topic on origin_topic.id = origin.curriculum_topic_id and origin_topic.is_active
  left join public.grade9_skill_metadata focus_metadata on focus_metadata.curriculum_skill_id = focus.id and focus_metadata.valid_until is null
  left join public.curriculum_topics focus_topic on focus_topic.id = focus_metadata.curriculum_topic_id and focus_topic.is_active
  cross join lateral (
    select coalesce(array_agg(reason_code), '{}') as codes
    from public.learning_recommendation_reasons where recommendation_id = r.id
  ) reasons
  where r.student_id = v_student_id and r.status = 'open'
    and not exists (
      select 1 from public.skill_mastery_evaluations newer
      where newer.student_id = v_student_id and newer.skill_id = evaluation.skill_id
        and (newer.determined_at, newer.id) > (evaluation.determined_at, evaluation.id)
    )
    and (exists (
      select 1 from public.learning_skill_content content
      where content.curriculum_skill_id = focus.id and content.review_status = 'approved'
    ) or ('MORE_INDEPENDENT_EVIDENCE' = any(reasons.codes) and exists (
      select 1 from public.independent_practice_pool() q where q.skill_id = focus.id
    )))
  order by r.created_at desc, r.id desc limit 1;

  v_activity := (
    select jsonb_build_object(
      'activityCode', activity.code, 'name', activity.title, 'description', activity.description,
      'targetSkillCode', skill.skill_code, 'targetSkillName', skill.title,
      'estimatedMinutes', greatest(5, least(30, count(distinct link.question_version_id) * 3)),
      'learnerReason', case
        when 'REPEATED_MISCONCEPTION'=any(recommendation.reason_codes) then 'Let''s compare two similar ideas and practise choosing the right one.'
        when 'PREREQUISITE_NOT_SECURE'=any(recommendation.reason_codes) then 'We''re strengthening an earlier skill that will make the next topic easier.'
        when 'HINT_DEPENDENCY'=any(recommendation.reason_codes) then 'Let''s gradually reduce support as you practise.'
        else 'We noticed this skill would benefit from more focused practice.' end
    )
    from (
      select r.*, coalesce(array_agg(reason.reason_code) filter(where reason.reason_code is not null),'{}') reason_codes
      from public.grade9_learning_recommendations r
      left join public.learning_recommendation_reasons reason on reason.recommendation_id=r.id
      where r.student_id=v_student_id and r.status='open'
        -- Explicit activity recommendations, including demo fixtures, are
        -- available through the established approved-activity lookup.
        and not exists (
          select 1 from public.recommendation_rule_sets rule
          join public.skill_mastery_evaluations evaluation on evaluation.id = r.mastery_evaluation_id
          where rule.id = r.rule_set_id and rule.code = 'GRADE9-EVIDENCE-RECOMMENDATIONS-V2'
            and evaluation.automatic_evidence_fingerprint like 'v2:%'
        )
      group by r.id order by r.created_at desc limit 1
    ) recommendation
    join public.curriculum_skills skill on skill.id=recommendation.skill_id
    join public.learning_activity_templates activity on activity.target_skill_id=skill.id and activity.review_status='approved'
    join public.learning_activity_stages stage on stage.learning_activity_template_id=activity.id
    join public.learning_activity_stage_questions link on link.learning_activity_stage_id=stage.id
    where not exists (
      select 1 from public.learning_activity_stage_questions broken
      join public.learning_activity_stages broken_stage on broken_stage.id=broken.learning_activity_stage_id
      join public.question_versions version on version.id=broken.question_version_id
      join public.question_items item on item.id=version.question_item_id
      where broken_stage.learning_activity_template_id=activity.id and (version.review_status<>'approved' or item.retired_at is not null)
    )
    group by activity.id,skill.id,recommendation.reason_codes order by activity.code limit 1
  );
  if v_optional is null then return v_activity; end if;
  return coalesce(v_activity, '{}'::jsonb) || jsonb_build_object('evidenceRecommendation', v_optional);
end; $$;

-- Report distribution by marks as an authoring advisory for formal topic forms.
create or replace function public.get_learning_assessment_publication_validation(p_assessment_definition_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_definition public.learning_assessment_definitions; v_errors text[] := '{}'; v_missing integer; v_reasoning integer; v_cognitive_profile jsonb;
begin
  perform public.content_admin_required();
  select * into v_definition from public.learning_assessment_definitions where id = p_assessment_definition_id;
  if not found then return jsonb_build_object('valid', false, 'errors', jsonb_build_array('ASSESSMENT_NOT_FOUND')); end if;
  if v_definition.review_status <> 'approved' then v_errors := array_append(v_errors, 'ASSESSMENT_DEFINITION_NOT_APPROVED'); end if;
  if not exists (select 1 from public.learning_assessment_definition_questions where learning_assessment_definition_id = v_definition.id) then v_errors := array_append(v_errors, 'NO_QUESTIONS'); end if;
  if exists (select 1 from public.learning_assessment_definition_questions q join public.question_versions v on v.id=q.question_version_id join public.question_items i on i.id=v.question_item_id where q.learning_assessment_definition_id=v_definition.id and (v.review_status <> 'approved' or i.retired_at is not null or v.answer_config->>'type' <> 'multiple_choice' or cardinality(public.validate_learning_answer_config(v.answer_config)) > 0)) then v_errors := array_append(v_errors, 'QUESTION_NOT_APPROVED_OR_INVALID'); end if;
  if v_definition.topic_mastery_policy_id is not null then
    if not exists (select 1 from public.topic_mastery_policies p where p.id=v_definition.topic_mastery_policy_id and p.review_status='approved') then v_errors := array_append(v_errors, 'POLICY_NOT_APPROVED'); end if;
    select count(*) into v_reasoning from public.learning_assessment_definition_questions q join public.question_versions v on v.id=q.question_version_id where q.learning_assessment_definition_id=v_definition.id and v.reasoning_classification='mathematical_reasoning';
    if v_reasoning < (select minimum_reasoning_evidence_count from public.topic_mastery_policies where id=v_definition.topic_mastery_policy_id) then v_errors := array_append(v_errors, 'INSUFFICIENT_REASONING_QUESTIONS'); end if;
    if v_definition.assessment_type in ('endline','mastery_challenge') then
      select count(*) into v_missing from public.topic_mastery_policy_skills ps where ps.topic_mastery_policy_id=v_definition.topic_mastery_policy_id and ps.is_critical and (select count(distinct q.question_version_id) from public.learning_assessment_definition_questions q join public.question_version_skill_links l on l.question_version_id=q.question_version_id and l.relationship_type='primary' where q.learning_assessment_definition_id=v_definition.id and l.skill_id=ps.skill_id) < (select minimum_questions_per_critical_skill from public.topic_mastery_policies where id=v_definition.topic_mastery_policy_id);
      if v_missing > 0 then v_errors := array_append(v_errors, 'INSUFFICIENT_CRITICAL_SKILL_SAMPLING'); end if;
    end if;
  end if;
  if v_definition.assessment_type in ('endline','mastery_challenge') then
    select jsonb_build_object(
      'totalMarks', coalesce(sum(v.marks),0),
      'knowledge', coalesce(sum(v.marks) filter (where v.cognitive_level = 'knowledge'),0),
      'routine', coalesce(sum(v.marks) filter (where v.cognitive_level = 'routine'),0),
      'complex', coalesce(sum(v.marks) filter (where v.cognitive_level = 'complex'),0),
      'problemSolving', coalesce(sum(v.marks) filter (where v.cognitive_level = 'problem_solving'),0)
    ) into v_cognitive_profile
    from public.learning_assessment_definition_questions q
    join public.question_versions v on v.id = q.question_version_id
    where q.learning_assessment_definition_id = v_definition.id;
  end if;
  return jsonb_build_object('valid', cardinality(v_errors)=0, 'errors', to_jsonb(v_errors),
    'cognitiveProfile', v_cognitive_profile);
end;
$$;
-- Scheduled checks use one delayed item and their own attempt pin. Ordinary
-- activity progress continues to use its existing history.
create or replace function public.get_my_retention_activity_state(p_activity_code text, p_retention_check_id uuid)
returns table(question_version_id uuid, stage_id uuid, stage_sequence smallint, stage_type public.learning_activity_stage_type,
  stage_instruction text, question_sequence smallint, attempt_id uuid, attempt_status public.attempt_status)
language sql stable security definer set search_path = '' as $$
    select state.question_version_id, state.stage_id, state.stage_sequence, state.stage_type,
      state.stage_instruction, state.question_sequence, attempt.id as attempt_id, attempt.status as attempt_status
    from public.learning_retention_checks check_row
    join public.learning_activity_templates activity on activity.code = p_activity_code
      and activity.target_skill_id = check_row.skill_id and activity.review_status = 'approved'
    cross join lateral public.get_my_learning_activity_state(p_activity_code) state
    join public.question_versions version on version.id = state.question_version_id
    left join public.learning_attempts attempt on attempt.id = check_row.learning_attempt_id
    where check_row.id = p_retention_check_id and check_row.student_id = public.current_student_id()
      and public.current_profile_role() = 'student' and check_row.due_at <= now()
      and check_row.status in ('scheduled','due','completed') and state.stage_type = 'delayed_retrieval'
      and (attempt.id is null or attempt.question_version_id = state.question_version_id)
    order by exists (
      select 1 from public.learning_attempts prior
      join public.question_versions seen on seen.id = prior.question_version_id
      where prior.student_id = check_row.student_id and seen.question_item_id = version.question_item_id
    ), state.stage_sequence, state.question_sequence, state.question_version_id
    limit 1;
$$;

create or replace function public.submit_my_retention_attempt(
  p_retention_check_id uuid, p_activity_code text, p_question_version_id uuid,
  p_response jsonb, p_confidence smallint default null, p_time_spent_seconds integer default null,
  p_idempotency_key uuid default null, p_hint_ids uuid[] default '{}'
) returns table(attempt_id uuid, attempt_status public.attempt_status)
language plpgsql security definer set search_path = '' as $$
declare
  check_row public.learning_retention_checks;
  picked uuid;
  recorded record;
begin
  select * into check_row from public.learning_retention_checks
  where id = p_retention_check_id and student_id = public.current_student_id()
    and public.current_profile_role() = 'student' and due_at <= now() and status in ('scheduled','due') for update;
  if not found then raise exception 'retention_check_not_available' using errcode = 'P0002'; end if;
  select state.question_version_id into picked from public.get_my_retention_activity_state(p_activity_code,p_retention_check_id) state;
  if picked is null or picked is distinct from p_question_version_id then
    raise exception 'retention_question_not_available' using errcode = '23514';
  end if;

  if check_row.learning_attempt_id is not null then
    return query select attempt.id, attempt.status from public.learning_attempts attempt
    where attempt.id = check_row.learning_attempt_id and attempt.response = p_response;
    if not found then raise exception 'retention_response_already_saved' using errcode = '23514'; end if;
    return;
  end if;

  if p_idempotency_key is null then raise exception 'idempotency_key_required' using errcode = '23514'; end if;
  select * into strict recorded from public.submit_my_activity_attempt(
    p_activity_code,p_question_version_id,p_response,p_confidence,p_time_spent_seconds,p_retention_check_id,p_hint_ids
  );
  if not exists (
    select 1 from public.learning_attempts attempt
    where attempt.id = recorded.attempt_id and attempt.occurred_at >= greatest(check_row.created_at,check_row.due_at)
  ) then raise exception 'retention_attempt_predates_schedule' using errcode = '23514'; end if;

  update public.learning_retention_checks set learning_attempt_id = recorded.attempt_id where id = check_row.id;
  return query select recorded.attempt_id, recorded.attempt_status;
end;
$$;
revoke all on function public.get_my_retention_activity_state(text,uuid),
  public.submit_my_retention_attempt(uuid,text,uuid,jsonb,smallint,integer,uuid,uuid[]) from public, anon;
grant execute on function public.get_my_retention_activity_state(text,uuid),
  public.submit_my_retention_attempt(uuid,text,uuid,jsonb,smallint,integer,uuid,uuid[]) to authenticated;
