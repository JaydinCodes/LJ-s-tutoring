-- Packet 06C. Keep eligible version pins stable across newer approved releases.
-- Only new slots use the latest eligible version. Retired, reserved and unapproved
-- content stays outside the learner RPCs.

create or replace function private.eligible_independent_practice_versions()
returns table(
  item_id uuid, version_id uuid, version_number integer, skill_id uuid, topic_id uuid,
  difficulty smallint, cognitive public.caps_cognitive_level, representation public.math_representation,
  signature text
)
language sql stable set search_path='' as $$
  select
    item.id, v.id, v.version_number, skill.id, topic.id, v.difficulty, v.cognitive_level,
    v.representation, btrim(regexp_replace(v.prompt, '[[:space:]]+', ' ', 'g'))
  from public.question_items item
  join public.question_versions v on v.question_item_id = item.id
  join public.curriculum_versions cv on cv.id = item.curriculum_version_id
  join public.question_version_skill_links link on link.question_version_id = v.id and link.relationship_type = 'primary'
  join public.curriculum_skills skill on skill.id = link.skill_id and skill.is_active
    and skill.grade = cv.grade and skill.subject_id = cv.subject_id
  join public.grade9_skill_metadata m on m.curriculum_skill_id = skill.id and m.curriculum_version_id = cv.id
    and current_date between m.valid_from and coalesce(m.valid_until, 'infinity'::date)
  join public.curriculum_topics topic on topic.id = m.curriculum_topic_id and topic.is_active
  join public.curriculum_areas area on area.id = topic.curriculum_area_id and area.is_active
    and area.curriculum_version_id = cv.id
  where item.retired_at is null
    and cv.code = 'CAPS-MATH-G9-2026' and cv.is_active
    and current_date between cv.valid_from and coalesce(cv.valid_until, 'infinity'::date)
    and v.review_status = 'approved'
    and v.activity_type in ('retrieval','guided_practice','independent_practice','interleaved_review','representation_translation','error_analysis')
    and nullif(btrim(v.solution), '') is not null and v.difficulty is not null
    and v.answer_config->>'type' in ('numeric','fraction','multiple_choice','coordinate','linear_equation_solution','algebraic_expression','factorised_expression')
    and cardinality(public.validate_learning_answer_config(v.answer_config)) = 0
    and item.source_tier = 'Odysseus_authored'
    and (item.item_code like 'Q.G9.PRACTICE.%' or item.item_code like 'Q.G9.FOLLOWUP.%' or item.item_code in (
      'Q.G9.DEMO.DOTS.01', 'Q.G9.DEMO.DOTS.03', 'Q.G9.DEMO.DOTS.04'
    ))
    and not exists (
      select 1 from public.learning_assessment_definition_questions link
      join public.question_versions reserved on reserved.id = link.question_version_id
      where reserved.question_item_id = item.id
        or btrim(regexp_replace(reserved.prompt, '[[:space:]]+', ' ', 'g')) = btrim(regexp_replace(v.prompt, '[[:space:]]+', ' ', 'g'))
    )
    and not exists (
      select 1 from public.diagnostic_blueprint_questions link
      join public.question_versions reserved on reserved.id = link.question_version_id
      where reserved.question_item_id = item.id
        or btrim(regexp_replace(reserved.prompt, '[[:space:]]+', ' ', 'g')) = btrim(regexp_replace(v.prompt, '[[:space:]]+', ' ', 'g'))
    )
    and not exists (
      select 1 from public.learning_activity_stage_questions link
      join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id
      where link.question_version_id = v.id and stage.stage_type = 'delayed_retrieval'
    );
$$;

create or replace function public.independent_practice_pool()
returns table(
  item_id uuid, version_id uuid, version_number integer, skill_id uuid, topic_id uuid,
  difficulty smallint, cognitive public.caps_cognitive_level, representation public.math_representation,
  signature text
)
language sql stable set search_path='' as $$
  select distinct on (v.item_id) v.*
  from private.eligible_independent_practice_versions() v
  order by v.item_id, v.version_number desc;
$$;

create or replace function public.select_independent_practice_question(p_session uuid, p_position smallint)
returns void language plpgsql set search_path='' as $$
declare
  practice public.independent_practice_sessions;
  picked record;
begin
  select * into strict practice from public.independent_practice_sessions where id = p_session;

  with prior as (
    select q.*, v.difficulty, v.representation, v.answer_config->>'type' as answer_type, a.is_correct,
      btrim(regexp_replace(v.prompt, '[[:space:]]+', ' ', 'g')) as signature
    from public.independent_practice_questions q
    join public.question_versions v on v.id = q.version_id
    left join public.learning_attempts a on a.id = q.attempt_id and a.status = 'evaluated'
    where q.session_id = practice.id
  ), latest as (
    select skill_id, is_correct from prior order by position desc limit 1
  ), misconception_states as (
    select distinct on (m.misconception_id) m.misconception_id, m.state
    from public.learner_misconceptions m
    where m.student_id = practice.student_id
    order by m.misconception_id, m.determined_at desc, m.id desc
  ), focus as (
    select metadata.curriculum_skill_id as skill_id
    from public.grade9_skill_metadata metadata
    where metadata.curriculum_topic_id = practice.topic_id
      and current_date between metadata.valid_from and coalesce(metadata.valid_until, 'infinity'::date)
      and (practice.skill_id is null or metadata.curriculum_skill_id = practice.skill_id)
  ), prerequisites as (
    select distinct edge.prerequisite_skill_id as skill_id
    from public.skill_prerequisites edge
    join focus on focus.skill_id = edge.skill_id
    left join lateral (
      select m.state from public.skill_mastery_evaluations m
      where m.student_id = practice.student_id and m.skill_id = edge.prerequisite_skill_id
      order by m.determined_at desc, m.id desc limit 1
    ) mastery on true
    where not exists (select 1 from focus where focus.skill_id = edge.prerequisite_skill_id)
      and (mastery.state in ('emerging', 'developing') or (
        coalesce(mastery.state::text, 'unassessed') = 'unassessed'
        and exists (select 1 from prior where prior.skill_id = edge.skill_id and prior.is_correct = false)
      ))
      and not exists (select 1 from prior where prior.skill_id = edge.prerequisite_skill_id)
  )
  select pool.*, case
    when prerequisite.skill_id is not null then 'prerequisite'
    when previous.is_correct = false or mastery.state = 'emerging' then 'weakness'
    when practice.skill_id is not null then 'focus'
    else 'variation' end as reason
  into picked
  from public.independent_practice_pool() pool
  join public.question_versions version on version.id = pool.version_id
  left join latest on latest.skill_id = pool.skill_id
  left join focus on focus.skill_id = pool.skill_id
  left join prerequisites prerequisite on prerequisite.skill_id = pool.skill_id
  left join lateral (
    select prior.difficulty, prior.is_correct, prior.hint_ids
    from prior where prior.skill_id = pool.skill_id
    order by prior.position desc limit 1
  ) previous on true
  left join lateral (
    select m.state from public.skill_mastery_evaluations m
    where m.student_id = practice.student_id and m.skill_id = pool.skill_id
    order by m.determined_at desc, m.id desc limit 1
  ) mastery on true
  left join lateral (
    select max(q.assigned_at) as exposed_at, count(*) as exposure_count
    from public.independent_practice_questions q
    join public.independent_practice_sessions history on history.id = q.session_id
    where history.student_id = practice.student_id and q.item_id = pool.item_id
  ) exposure on true
  left join lateral (
    select a.is_correct
    from public.learning_attempt_skill_evidence evidence
    join public.learning_attempts a on a.id = evidence.learning_attempt_id
    where a.student_id = practice.student_id and evidence.skill_id = pool.skill_id
      and evidence.is_target_skill and a.status = 'evaluated' and a.occurred_at < practice.created_at
    order by a.occurred_at desc, a.id desc limit 1
  ) history on true
  where (focus.skill_id is not null or prerequisite.skill_id is not null)
    and (practice.cognitive_level is null or practice.cognitive_level = pool.cognitive)
    and (previous.difficulty is null or pool.difficulty <= previous.difficulty +
      case when previous.is_correct and cardinality(previous.hint_ids) = 0 then 1 else 0 end)
    and not exists (select 1 from prior where prior.item_id = pool.item_id or prior.signature = pool.signature)
  order by
    (prerequisite.skill_id is null),
    (latest.is_correct is not false),
    (select count(*) from prior where prior.skill_id = pool.skill_id),
    case when previous.is_correct = false then 0 when mastery.state = 'emerging' then 1
      when mastery.state = 'developing' then 2 when mastery.state in ('secure','retained') then 4 else 3 end,
    -- Independent success permits a step up. Help or an unmarked response holds the level.
    abs(pool.difficulty - case
      when previous.is_correct and cardinality(previous.hint_ids) = 0 then least(previous.difficulty + 1, 5)
      when previous.is_correct = false then greatest(previous.difficulty - 1, 1)
      when previous.difficulty is not null then previous.difficulty
      when prerequisite.skill_id is not null or history.is_correct = false then greatest(practice.initial_difficulty - 1, 1)
      else practice.initial_difficulty end),
    not exists (
      select 1 from public.question_version_misconceptions tagged
      join misconception_states state on state.misconception_id = tagged.misconception_id
      where tagged.question_version_id = pool.version_id and state.state in ('suspected', 'confirmed')
    ),
    (exposure.exposed_at is not null or exists (
      select 1 from public.learning_attempts a
      join public.question_versions v on v.id = a.question_version_id
      where a.student_id = practice.student_id and v.question_item_id = pool.item_id
    )),
    (select count(*) from prior where prior.representation = pool.representation),
    (select count(*) from prior where prior.answer_type = version.answer_config->>'type'),
    exposure.exposure_count,
    exposure.exposed_at nulls first,
    pool.item_id
  limit 1;

  if found then
    insert into public.independent_practice_questions(session_id, position, item_id, version_id, skill_id, reason)
    values(practice.id, p_position, picked.item_id, picked.version_id, picked.skill_id, picked.reason);
  else
    update public.independent_practice_sessions set completed_at = now() where id = practice.id;
  end if;
end;
$$;

-- Latest same-skill evidence controls help. A doubtful, assisted or incorrect
-- attempt restores the authored hints. This limit is enforced on hint reads.
create or replace function private.independent_practice_hint_limit(p_slot public.independent_practice_questions)
returns integer language sql stable set search_path='' as $$
  select case
    when count(*) filter (where independent_success) = 2 then 0
    when coalesce((array_agg(independent_success order by position desc))[1], false) then 1
    else 32767
  end
  from (
    select previous.position, coalesce(a.status = 'evaluated' and a.is_correct
      and cardinality(previous.hint_ids) = 0, false) as independent_success
    from public.independent_practice_questions previous
    left join public.learning_attempts a on a.id = previous.attempt_id
    where previous.session_id = p_slot.session_id and previous.skill_id = p_slot.skill_id
      and previous.position < p_slot.position
    order by previous.position desc limit 2
  ) recent;
$$;

create or replace function public.get_my_independent_practice(p_session uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  learner uuid := public.independent_practice_student();
  practice public.independent_practice_sessions;
  slot public.independent_practice_questions;
  answer public.learning_attempts;
  question jsonb;
  counts jsonb;
  topic_code text;
  topic_name text;
  hint_limit integer;
begin
  select * into practice from public.independent_practice_sessions s where s.id = p_session and s.student_id = learner;
  if not found then raise exception 'practice_session_unavailable' using errcode='42501'; end if;
  select code, name into topic_code, topic_name from public.curriculum_topics where id = practice.topic_id;
  select * into slot from public.independent_practice_questions q where q.session_id = practice.id order by q.position desc limit 1;
  select * into answer from public.learning_attempts where id = slot.attempt_id and student_id = learner;

  if practice.completed_at is null and answer.status is distinct from 'voided' then
    hint_limit := private.independent_practice_hint_limit(slot);
    select jsonb_build_object(
      'id', display.question_version_id, 'prompt', display.prompt, 'marks', display.marks,
      'type', display.question_type, 'options', display.options, 'difficulty', pool.difficulty,
      'cognitive', pool.cognitive, 'skillCode', skill.skill_code, 'skillName', skill.title, 'topicCode', topic.code,
      'figure', case when v.answer_config#>>'{practice_figure,kind}' = 'line_segment' then jsonb_build_object(
        'kind', 'line_segment', 'x1', v.answer_config#>'{practice_figure,x1}', 'y1', v.answer_config#>'{practice_figure,y1}',
        'x2', v.answer_config#>'{practice_figure,x2}', 'y2', v.answer_config#>'{practice_figure,y2}'
      ) end,
      'reason', slot.reason,
      'hints', coalesce((select jsonb_agg(jsonb_build_object('id', h.id, 'level', h.hint_level, 'prompt', h.prompt)
                 order by h.hint_level, h.id)
         from public.question_hints h where h.id = any(slot.hint_ids) and h.question_version_id = slot.version_id), '[]'::jsonb),
      'answerInstruction', case when v.answer_config->>'required_form' = 'factorised'
        then 'Enter your answer as a product of factors.' end,
      'hintSupport', case hint_limit when 0 then 'independent' when 1 then 'limited' else 'full' end,
      'hasNextHint', answer.id is null and cardinality(slot.hint_ids) < hint_limit and exists (
        select 1 from public.question_hints h where h.question_version_id = slot.version_id and not h.id = any(slot.hint_ids)
      )
    ) into question
    from private.eligible_independent_practice_versions() pool
    join public.curriculum_skills skill on skill.id = pool.skill_id
    join public.curriculum_topics topic on topic.id = pool.topic_id
    join public.question_versions v on v.id = pool.version_id
    cross join lateral public.get_learning_question_display(pool.version_id) display
    where pool.version_id = slot.version_id and pool.skill_id = slot.skill_id;
  end if;

  select jsonb_build_object(
    'presented', count(*),
    'answered', count(a.id) filter (where a.status <> 'voided'),
    'correct', count(*) filter (where a.status = 'evaluated' and a.is_correct),
    'incorrect', count(*) filter (where a.status = 'evaluated' and a.is_correct = false),
    'needsReview', count(review.id) filter (where review.status = 'pending'),
    'checking', count(*) filter (where a.status = 'submitted' and review.id is null),
    'hinted', count(*) filter (where a.status <> 'voided' and cardinality(q.hint_ids) > 0)
  ) into counts
  from public.independent_practice_questions q
  left join public.learning_attempts a on a.id = q.attempt_id and a.student_id = learner
  left join public.learning_attempt_reviews review on review.learning_attempt_id = a.id
  where q.session_id = practice.id;

  return jsonb_build_object(
    'id', practice.id, 'topicCode', topic_code, 'topicName', topic_name, 'limit', practice.question_limit,
    'position', slot.position, 'complete', practice.completed_at is not null,
    'question', question, 'counts', counts,
    'feedback', case when question is not null and answer.id is not null then jsonb_build_object(
      'attemptId', answer.id, 'answer', answer.response->>'answer',
      'assisted', cardinality(slot.hint_ids) > 0,
      'misconceptionCode', case when answer.status = 'evaluated' and answer.is_correct = false then (
        select misconception.code
        from public.learner_misconception_evidence evidence
        join public.learner_misconceptions observed on observed.id = evidence.learner_misconception_id
        join public.misconceptions misconception on misconception.id = observed.misconception_id
        where evidence.learning_attempt_id = answer.id and observed.student_id = learner
          and observed.state in ('suspected', 'confirmed')
        order by observed.determined_at desc, misconception.code limit 1
      ) end,
      'distractorExplanation', case when answer.status = 'evaluated' and answer.is_correct = false then (
        select v.answer_config->'distractor_explanations'->>upper(btrim(answer.response->>'answer'))
        from public.question_versions v
        where v.id = slot.version_id and v.answer_config->>'type' = 'multiple_choice'
      ) end,
      'status', case
        when answer.status = 'evaluated' and answer.is_correct then 'correct'
        when answer.status = 'evaluated' then 'incorrect'
        when exists (select 1 from public.learning_attempt_reviews r where r.learning_attempt_id = answer.id and r.status = 'pending') then 'needs_review'
        else 'checking' end,
      'solution', case when answer.status = 'evaluated' then
        (select v.solution from public.question_versions v where v.id = slot.version_id) end
    ) end
  );
end;
$$;

create or replace function public.advance_my_independent_practice(p_session uuid, p_position smallint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  learner uuid := public.independent_practice_student();
  practice public.independent_practice_sessions;
  slot public.independent_practice_questions;
begin
  select * into practice from public.independent_practice_sessions s
  where s.id = p_session and s.student_id = learner for update;
  if not found then raise exception 'practice_session_unavailable' using errcode='42501'; end if;
  select * into slot from public.independent_practice_questions q
  where q.session_id = p_session order by q.position desc limit 1;
  if practice.completed_at is null and slot.position = p_position then
    if exists (select 1 from private.eligible_independent_practice_versions() pool where pool.version_id = slot.version_id)
      and not exists (
        select 1 from public.learning_attempts a
        where a.id = slot.attempt_id and (a.status in ('evaluated', 'voided') or exists (
          select 1 from public.learning_attempt_reviews r where r.learning_attempt_id = a.id
        ))
      ) then raise exception 'practice_answer_required' using errcode='22023'; end if;
    if slot.position >= practice.question_limit then
      update public.independent_practice_sessions set completed_at = now() where id = p_session;
    else
      perform public.select_independent_practice_question(p_session, (slot.position + 1)::smallint);
    end if;
  end if;
  return public.get_my_independent_practice(p_session);
end;
$$;

create or replace function public.open_my_independent_practice_hint(p_session uuid, p_position smallint, p_opened smallint)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  learner uuid := public.independent_practice_student();
  slot public.independent_practice_questions;
  hint uuid;
begin
  perform 1 from public.independent_practice_sessions s
  where s.id = p_session and s.student_id = learner and s.completed_at is null for update;
  if not found then raise exception 'practice_session_unavailable' using errcode='42501'; end if;
  select * into slot from public.independent_practice_questions q
  where q.session_id = p_session order by q.position desc limit 1;
  if slot.position = p_position and slot.attempt_id is null and cardinality(slot.hint_ids) = p_opened
    and cardinality(slot.hint_ids) < private.independent_practice_hint_limit(slot)
    and exists (select 1 from private.eligible_independent_practice_versions() pool where pool.version_id = slot.version_id) then
    select h.id into hint from public.question_hints h
    where h.question_version_id = slot.version_id and not h.id = any(slot.hint_ids)
    order by h.hint_level, h.id limit 1;
    if hint is not null then
      update public.independent_practice_questions set hint_ids = array_append(hint_ids, hint)
      where session_id = p_session and position = p_position;
    end if;
  end if;
  return public.get_my_independent_practice(p_session);
end;
$$;

create or replace function public.submit_my_independent_practice_attempt(
  p_practice_session_id uuid, p_position smallint, p_question_version_id uuid,
  p_response jsonb, p_time_spent_seconds integer, p_idempotency_key uuid
) returns table(attempt_id uuid, attempt_status public.attempt_status)
language plpgsql security definer set search_path='' as $$
declare
  learner uuid := public.independent_practice_student();
  practice public.independent_practice_sessions;
  slot public.independent_practice_questions;
  saved_attempt uuid;
begin
  select * into practice from public.independent_practice_sessions s
  where s.id = p_practice_session_id and s.student_id = learner for update;
  if not found then raise exception 'practice_session_unavailable' using errcode='42501'; end if;
  if p_idempotency_key is null or jsonb_typeof(p_response->'answer') is distinct from 'string'
    or char_length(btrim(p_response->>'answer')) not between 1 and 1000
    or p_time_spent_seconds is null or p_time_spent_seconds not between 0 and 86400 then
    raise exception 'invalid_practice_response' using errcode='22023';
  end if;
  p_response := jsonb_build_object('answer', btrim(p_response->>'answer'));
  select * into slot from public.independent_practice_questions q
  where q.session_id = practice.id and q.position = p_position and q.version_id = p_question_version_id;
  if not found then raise exception 'practice_question_unavailable' using errcode='22023'; end if;
  if slot.attempt_id is not null then
    return query select a.id, a.status from public.learning_attempts a
    where a.id = slot.attempt_id and a.student_id = learner and a.response = p_response;
    if not found then raise exception 'practice_answer_already_submitted' using errcode='22023'; end if;
    return;
  end if;
  if practice.completed_at is not null or exists (
    select 1 from public.independent_practice_questions q where q.session_id = practice.id and q.position > p_position
  ) or not exists (
    select 1 from private.eligible_independent_practice_versions() pool where pool.version_id = slot.version_id
  ) then raise exception 'practice_question_unavailable' using errcode='22023'; end if;

  -- Use the server-pinned session and slot for the attempt key. Client retry keys
  -- cannot attach this slot to an unrelated activity or diagnostic attempt.
  saved_attempt := public.record_learning_attempt(
    learner, slot.version_id, p_response, null, p_time_spent_seconds, null, null,
    'formative', slot.attempt_key
  );
  insert into public.learning_attempt_hint_events(learning_attempt_id, question_hint_id, opened_order)
  select saved_attempt, h.id, h.ordinality::integer from unnest(slot.hint_ids) with ordinality h(id, ordinality)
  on conflict (learning_attempt_id, question_hint_id) do nothing;
  update public.independent_practice_questions q set attempt_id = saved_attempt
  where q.session_id = practice.id and q.position = slot.position;
  return query select a.id, a.status from public.learning_attempts a where a.id = saved_attempt;
end;
$$;

revoke all on function private.eligible_independent_practice_versions(),
  private.independent_practice_hint_limit(public.independent_practice_questions)
from public, anon, authenticated;
