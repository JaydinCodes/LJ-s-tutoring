-- New checks use the worksheet cadence. Existing checks keep their rule row.
insert into public.learning_retention_rule_sets(code,version,short_delay_days,medium_delay_days,long_delay_days,is_active)
values ('grade9_default',2,4,14,28,false)
on conflict (code,version) do nothing;
update public.learning_retention_rule_sets set is_active=false
where (code,version)<>('grade9_default',2) and is_active;
update public.learning_retention_rule_sets set is_active=true
where code='grade9_default' and version=2 and not is_active;

-- A single failed check is partial evidence. Weakness requires the preceding
-- completed check to have failed on a different item as well.
create or replace function private.grade9_revision_signal(p_check public.learning_retention_checks)
returns text language sql stable set search_path='' as $$
  select case
    when p_check.outcome='passed' then 'strong'
    when p_check.outcome='failed' and exists (
      select 1
      from lateral (
        select previous.outcome, previous.learning_attempt_id
        from public.learning_retention_checks previous
        where previous.student_id=p_check.student_id and previous.skill_id=p_check.skill_id
          and previous.status='completed' and (previous.completed_at,previous.id)<(p_check.completed_at,p_check.id)
        order by previous.completed_at desc,previous.id desc limit 1
      ) last
      join public.learning_attempts previous_attempt on previous_attempt.id=last.learning_attempt_id
      join public.question_versions previous_question on previous_question.id=previous_attempt.question_version_id
      join public.learning_attempts current_attempt on current_attempt.id=p_check.learning_attempt_id
      join public.question_versions current_question on current_question.id=current_attempt.question_version_id
      where last.outcome='failed' and previous_question.question_item_id<>current_question.question_item_id
        and lower(btrim(regexp_replace(previous_question.prompt,'[[:space:]]+',' ','g')))
          <> lower(btrim(regexp_replace(current_question.prompt,'[[:space:]]+',' ','g')))
    ) then 'weak'
    when p_check.outcome in ('assisted','failed') then 'partial'
  end;
$$;

create or replace function private.grade9_revision_bank_pick(p_check public.learning_retention_checks)
returns uuid language sql stable set search_path='' as $$
  with candidates as materialized (
    select pool.* from public.independent_practice_pool() pool where pool.skill_id=p_check.skill_id
  ), seen as (
    select v.question_item_id, lower(btrim(regexp_replace(v.prompt,'[[:space:]]+',' ','g'))) as prompt,
      coalesce(q.completed_at, a.occurred_at) as exposed_at, q.id as review_id
    from public.learning_attempts a join public.question_versions v on v.id=a.question_version_id
    left join public.learning_retention_checks q on q.learning_attempt_id=a.id and q.status='completed'
    where a.student_id=p_check.student_id and a.status<>'voided'
  ), last_review as (
    select v.representation,v.answer_config->>'type' as answer_type,q.outcome
    from public.learning_retention_checks q
    join public.learning_attempts a on a.id=q.learning_attempt_id
    join public.question_versions v on v.id=a.question_version_id
    where q.student_id=p_check.student_id and q.skill_id=p_check.skill_id and q.status='completed'
    order by q.completed_at desc,q.id desc limit 1
  )
  select pool.version_id
  from candidates pool
  join public.question_versions v on v.id=pool.version_id
  left join last_review last on true
  left join lateral (
    select count(*) as seen_count,max(s.exposed_at) as last_exposure,
      count(s.review_id) as review_count
    from seen s where s.question_item_id=pool.item_id or s.prompt=lower(pool.signature)
  ) exposure on true
  -- An immediately repeated item is unavailable unless it is the only
    -- approved item for this skill.
  where (not exists (
      select 1 from public.learning_retention_checks q
      join public.learning_attempts a on a.id=q.learning_attempt_id
      join public.question_versions previous on previous.id=a.question_version_id
      where q.id=(
        select latest.id from public.learning_retention_checks latest
        where latest.student_id=p_check.student_id and latest.skill_id=p_check.skill_id and latest.status='completed'
        order by latest.completed_at desc,latest.id desc limit 1
      )
      and (previous.question_item_id=pool.item_id
        or lower(btrim(regexp_replace(previous.prompt,'[[:space:]]+',' ','g')))=lower(pool.signature))
    ) or not exists (
      select 1 from candidates other
      where other.skill_id=pool.skill_id and other.item_id<>pool.item_id and lower(other.signature)<>lower(pool.signature)
    ))
  order by (exposure.seen_count>0),exposure.review_count,exposure.last_exposure nulls first,
    (v.representation is not distinct from last.representation),
    (v.answer_config->>'type' is not distinct from last.answer_type),
    case when last.outcome='passed' then abs(pool.difficulty-3) else abs(pool.difficulty-2) end,
    pool.item_id
  limit 1;
$$;
revoke all on function private.grade9_revision_signal(public.learning_retention_checks),
  private.grade9_revision_bank_pick(public.learning_retention_checks) from public, anon, authenticated;

create or replace function public.materialize_learning_retention_checks(p_as_of timestamptz default now())
returns integer language plpgsql security definer set search_path='' as $$
declare
  rule public.learning_retention_rule_sets;
  created integer;
begin
  if auth.role() is distinct from 'service_role' then raise exception 'not_authorized' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('grade9.retention.schedule',0));
  select * into strict rule from public.learning_retention_rule_sets where is_active;

  -- A baseline is a scheduling anchor only. Skills with an existing evaluation
  -- reuse it. An unanswered baseline item cannot schedule a review.
  with available_skills as materialized (select distinct skill_id from public.independent_practice_pool()),
  first_baseline as (
    select distinct on (session.student_id,result.skill_id)
      session.student_id,result.skill_id,session.id,session.submitted_at
    from public.learning_assessment_sessions session
    join public.learning_assessment_session_question_results result on result.learning_assessment_session_id=session.id
      and result.selected_option is not null
    join public.curriculum_versions curriculum on curriculum.id=session.curriculum_version_id
      and curriculum.code='CAPS-MATH-G9-2026'
    join public.students student on student.id=session.student_id and student.status='active' and student.archived_at is null
    join public.profiles profile on profile.id=student.profile_id and profile.account_status='active'
    where profile.role='student' and regexp_replace(lower(btrim(student.grade)), '^grade[[:space:]]*', '')='9'
      and session.assessment_type in ('entry_baseline','topic_baseline')
      and session.status in ('submitted','timed_out') and session.submitted_at<=p_as_of
    order by session.student_id,result.skill_id,session.submitted_at,session.id
  )
  insert into public.skill_mastery_evaluations(student_id,skill_id,rule_set_id,state,reason,reason_codes,
    automatic_evidence_fingerprint,determined_at)
  select baseline.student_id,baseline.skill_id,mastery_rule.id,'unassessed',
    'Baseline response schedules a later revision check.',array['BASELINE_REVISION_ANCHOR'],
    'baseline-revision:' || baseline.id,baseline.submitted_at
  from first_baseline baseline
  cross join public.mastery_rule_sets mastery_rule
  where mastery_rule.code='GRADE9-EVIDENCE-MASTERY-V2'
    and not exists (
      select 1 from public.skill_mastery_evaluations existing
      where existing.student_id=baseline.student_id and existing.skill_id=baseline.skill_id
    )
    and exists (select 1 from available_skills pool where pool.skill_id=baseline.skill_id)
  on conflict (student_id,skill_id,rule_set_id,automatic_evidence_fingerprint)
    where automatic_evidence_fingerprint is not null do nothing;

  with available_skills as materialized (select distinct skill_id from public.independent_practice_pool()),
  latest_evaluation as (
    select distinct on (evaluation.student_id,evaluation.skill_id)
      evaluation.id,evaluation.student_id,evaluation.skill_id,evaluation.determined_at
    from public.skill_mastery_evaluations evaluation
    join public.students student on student.id=evaluation.student_id and student.status='active' and student.archived_at is null
      and regexp_replace(lower(btrim(student.grade)), '^grade[[:space:]]*', '')='9'
    join public.profiles profile on profile.id=student.profile_id and profile.account_status='active'
      and profile.role='student'
    where evaluation.determined_at<=p_as_of and exists (
      select 1 from available_skills pool where pool.skill_id=evaluation.skill_id
    )
    order by evaluation.student_id,evaluation.skill_id,evaluation.determined_at desc,evaluation.id desc
  ), candidates as (
    select evaluation.*,first_mastery.determined_at as initial_mastery_at,baseline.at as baseline_at,
      previous.completed_at,previous.stage,previous.outcome,previous.version,
      earlier.outcome as earlier_outcome
    from latest_evaluation evaluation
    left join lateral (
      select min(e.determined_at) as determined_at from public.skill_mastery_evaluations e
      where e.student_id=evaluation.student_id and e.skill_id=evaluation.skill_id and e.determined_at<=p_as_of
        and e.state in ('developing','secure','retained')
    ) first_mastery on true
    left join lateral (
      select min(s.submitted_at) as at
      from public.learning_assessment_sessions s join public.learning_assessment_session_question_results r
        on r.learning_assessment_session_id=s.id and r.skill_id=evaluation.skill_id and r.selected_option is not null
      where s.student_id=evaluation.student_id and s.status in ('submitted','timed_out') and s.submitted_at<=p_as_of
        and s.assessment_type in ('entry_baseline','topic_baseline')
    ) baseline on true
    left join lateral (
      select q.id,q.completed_at,q.stage,q.outcome,r.version
      from public.learning_retention_checks q join public.learning_retention_rule_sets r on r.id=q.rule_set_id
      where q.student_id=evaluation.student_id and q.skill_id=evaluation.skill_id and q.status='completed'
      order by q.completed_at desc,q.id desc limit 1
    ) previous on true
    left join lateral (
      select q.outcome from public.learning_retention_checks q
      where q.student_id=evaluation.student_id and q.skill_id=evaluation.skill_id and q.status='completed'
        and (q.completed_at,q.id)<(previous.completed_at,previous.id)
      order by q.completed_at desc,q.id desc limit 1
    ) earlier on true
    where not exists (
      select 1 from public.learning_retention_checks pending
      where pending.student_id=evaluation.student_id and pending.skill_id=evaluation.skill_id
        and pending.status in ('scheduled','due')
    )
  ), queued as (
    insert into public.learning_retention_checks(student_id,skill_id,source_mastery_evaluation_id,rule_set_id,stage,due_at,created_at)
    select candidate.student_id,candidate.skill_id,candidate.id,rule.id,
      case when candidate.version>=2 then case when candidate.stage='short_delay' then 'medium_delay' else 'long_delay' end
        else 'short_delay' end,
      case
        when candidate.version>=2 then candidate.completed_at+make_interval(days=>case
          when candidate.outcome<>'passed' then rule.short_delay_days
          when candidate.stage='short_delay' then rule.medium_delay_days
          when candidate.stage='long_delay' and candidate.earlier_outcome='passed' then 2*rule.long_delay_days
          else rule.long_delay_days end)
        else coalesce(candidate.completed_at,least(candidate.baseline_at,candidate.initial_mastery_at))
          + make_interval(days=>rule.short_delay_days)
      end,p_as_of
    from candidates candidate
    where ((candidate.version is null or candidate.version=1)
        and coalesce(candidate.completed_at,candidate.baseline_at,candidate.initial_mastery_at) is not null)
      or (candidate.version>=2 and candidate.determined_at>=candidate.completed_at)
    on conflict (student_id,skill_id,source_mastery_evaluation_id,stage) do nothing
    returning id
  )
  insert into public.learning_retention_check_events(retention_check_id,event_type,occurred_at)
  select id,'scheduled',p_as_of from queued;
  get diagnostics created=row_count;

  update public.learning_retention_checks set status='due' where status='scheduled' and due_at<=p_as_of;
  insert into public.learning_retention_check_events(retention_check_id,event_type,occurred_at)
  select check_row.id,'due',p_as_of from public.learning_retention_checks check_row
  where check_row.status='due' and check_row.due_at<=p_as_of and not exists (
    select 1 from public.learning_retention_check_events e where e.retention_check_id=check_row.id and e.event_type='due'
  );
  return created;
end;
$$;

-- Shared learner queue for Learning Studio, the dashboard and the revision area.
create or replace function private.grade9_revision_queue(p_learner uuid)
returns table(skill_id uuid, topic_code text, check_id uuid, due_at timestamptz, sort_rank bigint, payload jsonb)
language sql stable set search_path='' as $$
  with available_skills as materialized (select distinct skill_id from public.independent_practice_pool()),
  ready as (
    select distinct on (q.skill_id) q.*,skill.skill_code,skill.title,topic.id as topic_id,topic.code as topic_code,
      rule.version,legacy.code as legacy_code,legacy.title as legacy_title,legacy.description as legacy_description
    from public.learning_retention_checks q
    join public.learning_retention_rule_sets rule on rule.id=q.rule_set_id
    join public.curriculum_skills skill on skill.id=q.skill_id and skill.is_active
    left join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id=skill.id and metadata.valid_until is null
    left join public.curriculum_topics topic on topic.id=metadata.curriculum_topic_id and topic.is_active
    left join lateral (
      select template.code,template.title,template.description
      from public.learning_activity_templates template
      where rule.version=1 and template.target_skill_id=q.skill_id and template.review_status='approved'
        and exists (
          select 1 from public.learning_activity_stages stage
          join public.learning_activity_stage_questions link on link.learning_activity_stage_id=stage.id
          where stage.learning_activity_template_id=template.id and stage.stage_type='delayed_retrieval'
        )
        and not exists (
          select 1 from public.learning_activity_stages stage
          join public.learning_activity_stage_questions link on link.learning_activity_stage_id=stage.id
          join public.question_versions version on version.id=link.question_version_id
          join public.question_items item on item.id=version.question_item_id
          where stage.learning_activity_template_id=template.id and (version.review_status<>'approved' or item.retired_at is not null)
        )
      order by template.code limit 1
    ) legacy on true
    where q.student_id=p_learner and q.status in ('due','scheduled') and q.due_at<=now()
      and (legacy.code is not null or (rule.version>=2 and exists (
        select 1 from available_skills pool where pool.skill_id=q.skill_id
      )))
    order by q.skill_id,(q.learning_attempt_id is not null) desc,q.due_at,q.id
  ), shared as (
    select ready.*,
      row_number() over(partition by coalesce(ready.topic_id,ready.skill_id) order by ready.due_at,ready.id) as topic_rank
    from ready
  ), last_topic as (
    select metadata.curriculum_topic_id as topic_id
    from public.learning_retention_checks q left join public.grade9_skill_metadata metadata
      on metadata.curriculum_skill_id=q.skill_id and metadata.valid_until is null
    where q.student_id=p_learner and q.status='completed'
    order by q.completed_at desc,q.id desc limit 1
  )
  select ready.skill_id,ready.topic_code,ready.id,ready.due_at,
    row_number() over(order by ready.topic_rank,coalesce(ready.topic_id=last.topic_id,false),ready.due_at,ready.id),
    jsonb_build_object(
      'retentionCheckId',ready.id,'activityCode',coalesce(ready.legacy_code,'REVISION-G9'),
      'name',coalesce(ready.legacy_title,ready.title),'description',coalesce(ready.legacy_description,'Retrieve what you learnt.'),
      'targetSkillCode',ready.skill_code,'targetSkillName',ready.title,'topicCode',ready.topic_code,
      'dueAt',ready.due_at,'estimatedMinutes',case when ready.version>=2 then 3 else 5 end,
      'learnerReason','Try a short question to see what you remember.'
    )
  from shared ready left join last_topic last on true;
$$;
revoke all on function private.grade9_revision_queue(uuid) from public, anon, authenticated;

create or replace function public.get_my_due_learning_retention_step()
returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((
    select q.payload from private.grade9_revision_queue(public.current_student_id()) q
    where public.current_profile_role()='student' order by q.sort_rank limit 1
  ),'null'::jsonb);
$$;

create or replace function public.get_my_revision_overview()
returns jsonb language sql stable security definer set search_path='' as $$
  with learner as (
    select public.current_student_id() as id where public.current_profile_role()='student'
  ), ready as (
    select q.* from learner cross join lateral private.grade9_revision_queue(learner.id) q
  ), history as (
    select distinct on (q.skill_id) q.*,skill.skill_code,skill.title,topic.code as topic_code,
      private.grade9_revision_signal(q) as signal,
      case when v.review_status='approved' and i.retired_at is null and a.status='evaluated' then v.solution end as solution
    from learner join public.learning_retention_checks q on q.student_id=learner.id and q.status='completed'
    join public.curriculum_skills skill on skill.id=q.skill_id
    left join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id=skill.id and metadata.valid_until is null
    left join public.curriculum_topics topic on topic.id=metadata.curriculum_topic_id
    left join public.learning_attempts a on a.id=q.learning_attempt_id and a.student_id=learner.id
    left join public.question_versions v on v.id=a.question_version_id
    left join public.question_items i on i.id=v.question_item_id
    order by q.skill_id,q.completed_at desc,q.id desc
  ), recent as (
    select * from history order by completed_at desc,id desc limit 5
  ), focus as (
    select history.*,prerequisite.link as prerequisite
    from history
    left join lateral (
      select jsonb_build_object('skillCode',skill.skill_code,'skillName',skill.title,
        'topicCode',topic.code,'bridge',skill.grade='Grade 8') as link
      from public.skill_prerequisites edge
      join public.curriculum_skills skill on skill.id=edge.prerequisite_skill_id and skill.is_active
      left join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id=skill.id and metadata.valid_until is null
      left join public.curriculum_topics topic on topic.id=metadata.curriculum_topic_id and topic.is_active
      left join lateral (
        select evaluation.state from public.skill_mastery_evaluations evaluation
        where evaluation.student_id=history.student_id and evaluation.skill_id=skill.id
        order by evaluation.determined_at desc,evaluation.id desc limit 1
      ) latest on true
      where history.signal='weak' and edge.skill_id=history.skill_id and (skill.grade='Grade 8' or topic.id is not null)
        and latest.state in ('emerging','developing')
        and exists (
          select 1 from public.learning_skill_content content
          where content.curriculum_skill_id=skill.id and content.review_status='approved'
        )
      order by edge.strength desc,skill.skill_code limit 1
    ) prerequisite on true
    where history.signal in ('partial','weak')
    order by (history.signal='weak') desc,history.completed_at desc,history.id desc limit 3
  )
  select jsonb_build_object(
    'dueCount',(select count(*) from ready),
    'recommended',coalesce((select jsonb_agg(payload order by sort_rank)
      from (select * from ready order by sort_rank limit 3) short_session),'[]'::jsonb),
    'recent',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'skillCode',skill_code,'skillName',title,'topicCode',topic_code,
      'completedAt',completed_at,'signal',signal,'solution',solution) order by completed_at desc,id desc) from recent),'[]'::jsonb),
    'focus',coalesce((select jsonb_agg(jsonb_build_object(
      'id',id,'skillCode',skill_code,'skillName',title,'topicCode',topic_code,'signal',signal,'prerequisite',prerequisite)
      order by (signal='weak') desc,completed_at desc,id desc) from focus),'[]'::jsonb)
  );
$$;
revoke all on function public.get_my_revision_overview() from public, anon;
grant execute on function public.get_my_revision_overview() to authenticated;

create or replace function public.get_my_retention_activity_state(p_activity_code text, p_retention_check_id uuid)
returns table(question_version_id uuid, stage_id uuid, stage_sequence smallint, stage_type public.learning_activity_stage_type,
  stage_instruction text, question_sequence smallint, attempt_id uuid, attempt_status public.attempt_status)
language plpgsql security definer set search_path = '' as $$
declare
  review public.learning_retention_checks;
  pinned uuid;
  due_event uuid;
begin
  if p_activity_code='REVISION-G9' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('grade9.retention.schedule',0));
    select q.* into review
    from public.learning_retention_checks q
    join public.learning_retention_rule_sets rule on rule.id=q.rule_set_id and rule.version>=2
    where q.id=p_retention_check_id and q.student_id=public.independent_practice_student()
      and q.due_at<=now() and q.status in ('scheduled','due','completed') for update of q;
    if not found then return; end if;

    select event.id,(event.metadata->>'questionVersionId')::uuid into due_event,pinned
    from public.learning_retention_check_events event
    where event.retention_check_id=review.id and event.event_type='due'
    order by (event.metadata ? 'questionVersionId') desc,event.occurred_at,event.id limit 1;

    if review.learning_attempt_id is not null then
      select attempt.question_version_id into pinned from public.learning_attempts attempt
      where attempt.id=review.learning_attempt_id and attempt.student_id=review.student_id;
    elsif pinned is null or not exists (
      select 1 from private.eligible_independent_practice_versions() version
      where version.version_id=pinned and version.skill_id=review.skill_id
    ) then
      pinned:=private.grade9_revision_bank_pick(review);
      if pinned is null then return; end if;
      update public.learning_retention_checks set status='due' where id=review.id and status='scheduled';
      if due_event is null then
        insert into public.learning_retention_check_events(retention_check_id,event_type,metadata)
        values(review.id,'due',jsonb_build_object('questionVersionId',pinned,'pinnedAt',now()));
      else
        update public.learning_retention_check_events set metadata=metadata ||
          jsonb_build_object('questionVersionId',pinned,'pinnedAt',now())
        where id=due_event;
      end if;
    end if;

    return query select pinned,review.id,1::smallint,'delayed_retrieval'::public.learning_activity_stage_type,
      'Try this from memory first.'::text,1::smallint,attempt.id,attempt.status
    from (select 1) available left join public.learning_attempts attempt on attempt.id=review.learning_attempt_id
    where pinned is not null;
    return;
  end if;

  return query
    select state.question_version_id, state.stage_id, state.stage_sequence, state.stage_type,
      state.stage_instruction, state.question_sequence, attempt.id as attempt_id, attempt.status as attempt_status
    from public.learning_retention_checks check_row
    join public.learning_activity_templates activity on activity.code = p_activity_code
      and activity.target_skill_id = check_row.skill_id and activity.review_status = 'approved'
    cross join lateral public.get_my_learning_activity_state(p_activity_code) state
    join public.question_versions version on version.id = state.question_version_id
    left join public.learning_attempts attempt on attempt.id = check_row.learning_attempt_id
    where check_row.id = p_retention_check_id and check_row.student_id = public.current_student_id()
      and exists (select 1 from public.learning_retention_rule_sets rule where rule.id=check_row.rule_set_id and rule.version=1)
      and public.current_profile_role() = 'student' and check_row.due_at <= now()
      and check_row.status in ('scheduled','due','completed') and state.stage_type = 'delayed_retrieval'
      and (attempt.id is null or attempt.question_version_id = state.question_version_id)
    order by exists (
      select 1 from public.learning_attempts prior
      join public.question_versions seen on seen.id = prior.question_version_id
      where prior.student_id = check_row.student_id and seen.question_item_id = version.question_item_id
    ), state.stage_sequence, state.question_sequence, state.question_version_id
    limit 1;
end;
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
  new_attempt uuid;
begin
  if p_activity_code='REVISION-G9' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('grade9.retention.schedule',0));
    perform public.independent_practice_student();
  end if;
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
  if p_activity_code='REVISION-G9' then
    if jsonb_typeof(p_response->'answer') is distinct from 'string' or
      char_length(btrim(p_response->>'answer')) not between 1 and 1000 or
      p_time_spent_seconds is null or p_time_spent_seconds not between 0 and 86400 or
      cardinality(coalesce(p_hint_ids,'{}'))<>0 then
      raise exception 'invalid_revision_response' using errcode='22023';
    end if;
    new_attempt:=public.record_learning_attempt(check_row.student_id,picked,
      jsonb_build_object('answer',btrim(p_response->>'answer')),p_confidence,p_time_spent_seconds,
      null,null,'formative',check_row.id);
    if not exists (
      select 1 from public.learning_attempts attempt where attempt.id=new_attempt
        and attempt.occurred_at>=greatest(check_row.created_at,check_row.due_at)
    ) then raise exception 'retention_attempt_predates_schedule' using errcode='23514'; end if;
    update public.learning_retention_checks set learning_attempt_id=new_attempt where id=check_row.id;
    return query select attempt.id,attempt.status from public.learning_attempts attempt where attempt.id=new_attempt;
    return;
  end if;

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
create or replace function public.complete_my_learning_retention_check(p_retention_check_id uuid, p_activity_code text)
returns text language plpgsql security definer set search_path='' as $$
declare v_check public.learning_retention_checks; v_attempt uuid; v_independent boolean; v_correct boolean; v_outcome text; v_next_stage text; v_next_days integer; v_rule public.learning_retention_rule_sets;
  review_strength text;
begin
  if public.current_profile_role() is distinct from 'student' then raise exception 'not_authorized' using errcode='42501'; end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('grade9.retention.schedule',0));
  select * into v_check from public.learning_retention_checks where id=p_retention_check_id and student_id=public.current_student_id() for update;
  if not found then raise exception 'retention_check_not_available' using errcode='P0002'; end if;
  select rule.* into strict v_rule from public.learning_retention_rule_sets rule where rule.id=v_check.rule_set_id;

  if v_rule.version>=2 then
    if p_activity_code is distinct from 'REVISION-G9' or v_check.student_id<>public.independent_practice_student() then
      raise exception 'retention_check_not_available' using errcode='P0002';
    end if;
    if v_check.status='completed' then return v_check.outcome; end if;
    if v_check.status not in ('scheduled','due') or v_check.due_at>now() then
      raise exception 'retention_check_not_available' using errcode='P0002';
    end if;
    select case when a.is_correct and evidence.independence='independent' and not exists (
        select 1 from public.learning_attempt_hint_events hint where hint.learning_attempt_id=a.id
      ) then 'passed'
      when a.is_correct or coalesce(a.marks_awarded,0)>0 then 'assisted' else 'failed' end
    into v_outcome
    from public.learning_attempts a join public.learning_attempt_skill_evidence evidence
      on evidence.learning_attempt_id=a.id and evidence.skill_id=v_check.skill_id and evidence.is_target_skill
    where a.id=v_check.learning_attempt_id and a.student_id=v_check.student_id and a.status='evaluated'
      and a.source_submission_id is null and a.occurred_at>=greatest(v_check.created_at,v_check.due_at);
    if not found then raise exception 'retention_evidence_not_available' using errcode='23514'; end if;

    update public.learning_retention_checks set status='completed',outcome=v_outcome,completed_at=now()
    where id=v_check.id returning * into v_check;
    review_strength:=private.grade9_revision_signal(v_check);
    insert into public.learning_retention_check_events(retention_check_id,event_type,metadata)
    values(v_check.id,'completed',jsonb_build_object('outcome',v_outcome,'signal',review_strength));

    v_next_stage:=case v_check.stage when 'short_delay' then 'medium_delay' when 'medium_delay' then 'long_delay' end;
    if v_next_stage is not null and not exists (
      select 1 from public.learning_retention_checks pending where pending.student_id=v_check.student_id
        and pending.skill_id=v_check.skill_id and pending.status in ('scheduled','due')
    ) then
      v_next_days:=case when v_outcome<>'passed' then v_rule.short_delay_days
        when v_next_stage='medium_delay' then v_rule.medium_delay_days else v_rule.long_delay_days end;
      with queued as (
        insert into public.learning_retention_checks(student_id,skill_id,source_mastery_evaluation_id,rule_set_id,stage,due_at)
        values(v_check.student_id,v_check.skill_id,v_check.source_mastery_evaluation_id,v_check.rule_set_id,
          v_next_stage,now()+make_interval(days=>v_next_days))
        on conflict (student_id,skill_id,source_mastery_evaluation_id,stage) do nothing returning id
      )
      insert into public.learning_retention_check_events(retention_check_id,event_type,metadata)
      select id,'scheduled',jsonb_build_object('intervalDays',v_next_days,'previousCheckId',v_check.id) from queued;
    end if;
    perform public.log_audit_event('learning_retention.completed','learning_retention_check',v_check.id::text,
      jsonb_build_object('outcome',v_outcome,'signal',review_strength));
    return v_outcome;
  end if;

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


-- Preserve the ordinary mastery evaluation and attach the new retention signal.
create or replace function public.get_skill_mastery_evidence_input(
  p_student_id uuid, p_skill_id uuid, p_misconception_lookback_days integer
) returns jsonb
language sql stable security definer set search_path = '' as $$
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
  ), completed_retrieval as (
    select a.id as evidence_id, check_row.id, check_row.outcome, check_row.completed_at,
      case when rule.version>=2 then private.grade9_revision_signal(check_row) end as signal
    from public.learning_retention_checks check_row
    join public.learning_retention_rule_sets rule on rule.id=check_row.rule_set_id
    join attempts a on a.attempt_id = check_row.learning_attempt_id and a.is_target_skill
      and a.occurred_at >= greatest(check_row.due_at, check_row.created_at)
    where check_row.student_id = p_student_id and check_row.skill_id = p_skill_id
      and check_row.status = 'completed'
  ), retention as (
    select * from completed_retrieval order by completed_at desc, id desc limit 1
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
        select 1 from completed_retrieval review where review.evidence_id=a.id
      ) then 'retention' else a.purpose end,
      'retentionSignal', (select review.signal from completed_retrieval review
        where review.evidence_id=a.id order by review.completed_at desc,review.id desc limit 1)
    ) order by a.occurred_at,a.id) from attempts a where a.purpose <> 'topic'), '[]'::jsonb),
    'misconceptions', coalesce((select jsonb_agg(jsonb_build_object(
      'id', signal.id, 'code', tag.code, 'state', signal.state, 'evidenceCount', signal.evidence_count,
      'critical', signal.state = 'confirmed' or signal.evidence_count >= 2
    ) order by tag.code)
    from current_signals signal join public.misconceptions tag on tag.id = signal.misconception_id), '[]'::jsonb),
    'retention', (select jsonb_build_object('evidenceId', evidence_id, 'outcome', outcome, 'signal', signal, 'id', id) from retention),
    'passedRetentionEvidenceIds', coalesce((select jsonb_agg(evidence_id order by evidence_id)
      from completed_retrieval where outcome='passed'), '[]'::jsonb),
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
