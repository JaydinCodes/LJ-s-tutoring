-- Independent practice schedules existing versions and records ordinary formative attempts.
create table public.independent_practice_sessions (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete cascade,
  topic_id uuid not null references public.curriculum_topics(id) on delete restrict,
  skill_id uuid references public.curriculum_skills(id) on delete restrict,
  cognitive_level public.caps_cognitive_level,
  initial_difficulty smallint not null check (initial_difficulty between 1 and 5),
  question_limit smallint not null check (question_limit between 1 and 10),
  request_id uuid not null,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique(student_id, request_id)
);

create table public.independent_practice_questions (
  session_id uuid not null references public.independent_practice_sessions(id) on delete cascade,
  position smallint not null check (position between 1 and 10),
  item_id uuid not null references public.question_items(id) on delete restrict,
  version_id uuid not null references public.question_versions(id) on delete restrict,
  skill_id uuid not null references public.curriculum_skills(id) on delete restrict,
  reason text not null check (reason in ('focus', 'weakness', 'prerequisite', 'variation')),
  assigned_at timestamptz not null default now(),
  attempt_key uuid not null unique default gen_random_uuid(),
  hint_ids uuid[] not null default '{}',
  attempt_id uuid unique references public.learning_attempts(id) on delete restrict,
  primary key(session_id, position),
  unique(session_id, item_id)
);

alter table public.independent_practice_sessions enable row level security;
alter table public.independent_practice_questions enable row level security;
revoke all on public.independent_practice_sessions, public.independent_practice_questions from public, anon, authenticated;
create index independent_practice_exposure_idx on public.independent_practice_questions(item_id, session_id);

-- These helpers are callable only by the trusted database functions below.
create function public.independent_practice_student() returns uuid
language plpgsql stable set search_path='' as $$
declare
  learner uuid := public.current_student_id();
begin
  if public.current_profile_role() is distinct from 'student' or learner is null
    or not exists (
      select 1 from public.students s where s.id = learner and s.status = 'active' and s.archived_at is null
        and regexp_replace(lower(btrim(s.grade)), '^grade[[:space:]]*', '') = '9'
    ) then
    raise exception 'not_authorized' using errcode='42501';
  end if;
  return learner;
end;
$$;

create function public.independent_practice_pool()
returns table(
  item_id uuid, version_id uuid, version_number integer, skill_id uuid, topic_id uuid,
  difficulty smallint, cognitive public.caps_cognitive_level, representation public.math_representation,
  signature text
)
language sql stable set search_path='' as $$
  select distinct on (item.id)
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
    and (item.item_code like 'Q.G9.PRACTICE.%' or item.item_code in (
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
    )
  order by item.id, v.version_number desc;
$$;

create function public.select_independent_practice_question(p_session uuid, p_position smallint)
returns void language plpgsql set search_path='' as $$
declare
  practice public.independent_practice_sessions;
  picked record;
begin
  select * into strict practice from public.independent_practice_sessions where id = p_session;

  with prior as (
    select q.*, v.difficulty, v.representation, a.is_correct,
      btrim(regexp_replace(v.prompt, '[[:space:]]+', ' ', 'g')) as signature
    from public.independent_practice_questions q
    join public.question_versions v on v.id = q.version_id
    left join public.learning_attempts a on a.id = q.attempt_id and a.status = 'evaluated'
    where q.session_id = practice.id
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
    (exposure.exposed_at is not null or exists (
      select 1 from public.learning_attempts a
      join public.question_versions v on v.id = a.question_version_id
      where a.student_id = practice.student_id and v.question_item_id = pool.item_id
    )),
    (select count(*) from prior where prior.representation = pool.representation),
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

create function public.get_my_independent_practice_catalogue() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  perform public.independent_practice_student();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'topicCode', t.code, 'topicName', t.name, 'term', t.term, 'skills', choices.skills
    ) order by t.term, t.display_order, t.code)
    from public.curriculum_topics t
    join (
      select eligible.topic_id, jsonb_agg(jsonb_build_object(
        'skillCode', s.skill_code, 'skillName', s.title, 'levels', eligible.levels
      ) order by s.title, s.skill_code) as skills
      from (
        select topic_id, skill_id, jsonb_agg(distinct cognitive order by cognitive) as levels
        from public.independent_practice_pool()
        group by topic_id, skill_id
      ) eligible
      join public.curriculum_skills s on s.id = eligible.skill_id
      group by eligible.topic_id
    ) choices on choices.topic_id = t.id
  ), '[]'::jsonb);
end;
$$;

revoke all on function public.get_my_independent_practice_catalogue() from public, anon;
grant execute on function public.get_my_independent_practice_catalogue() to authenticated;

create function public.get_my_independent_practice(p_session uuid)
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
begin
  select * into practice from public.independent_practice_sessions s where s.id = p_session and s.student_id = learner;
  if not found then raise exception 'practice_session_unavailable' using errcode='42501'; end if;
  select code, name into topic_code, topic_name from public.curriculum_topics where id = practice.topic_id;
  select * into slot from public.independent_practice_questions q where q.session_id = practice.id order by q.position desc limit 1;
  select * into answer from public.learning_attempts where id = slot.attempt_id and student_id = learner;

  if practice.completed_at is null and answer.status is distinct from 'voided' then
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
      'hasNextHint', answer.id is null and exists (
        select 1 from public.question_hints h where h.question_version_id = slot.version_id and not h.id = any(slot.hint_ids)
      )
    ) into question
    from public.independent_practice_pool() pool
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

create function public.advance_my_independent_practice(p_session uuid, p_position smallint)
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
    if exists (select 1 from public.independent_practice_pool() pool where pool.version_id = slot.version_id)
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

create function public.open_my_independent_practice_hint(p_session uuid, p_position smallint, p_opened smallint)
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
    and exists (select 1 from public.independent_practice_pool() pool where pool.version_id = slot.version_id) then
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

create function public.submit_my_independent_practice_attempt(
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
    select 1 from public.independent_practice_pool() pool where pool.version_id = slot.version_id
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

create function public.start_my_independent_practice(
  p_topic text, p_difficulty smallint, p_count smallint, p_request uuid,
  p_skill text default null, p_cognitive public.caps_cognitive_level default null
) returns uuid language plpgsql security definer set search_path='' as $$
declare
  learner uuid := public.independent_practice_student();
  topic_id uuid;
  skill_id uuid;
  existing public.independent_practice_sessions;
begin
  if p_difficulty is null or p_difficulty not between 1 and 5 or p_count is null
    or p_count not between 1 and 10 or p_request is null then
    raise exception 'invalid_practice_settings' using errcode='22023';
  end if;
  select topic.id into topic_id
  from public.curriculum_topics topic
  join public.curriculum_areas area on area.id = topic.curriculum_area_id and area.is_active
  join public.curriculum_versions cv on cv.id = area.curriculum_version_id and cv.is_active
  where topic.code = p_topic and topic.is_active and cv.code = 'CAPS-MATH-G9-2026'
    and current_date between cv.valid_from and coalesce(cv.valid_until, 'infinity'::date);
  if topic_id is null then raise exception 'practice_topic_unavailable' using errcode='22023'; end if;

  if p_skill is not null then
    select skill.id into skill_id from public.curriculum_skills skill
    join public.grade9_skill_metadata metadata on metadata.curriculum_skill_id = skill.id
    where skill.skill_code = p_skill and skill.is_active and metadata.curriculum_topic_id = topic_id
      and current_date between metadata.valid_from and coalesce(metadata.valid_until, 'infinity'::date);
    if skill_id is null then raise exception 'practice_skill_unavailable' using errcode='22023'; end if;
  end if;

  insert into public.independent_practice_sessions(student_id, topic_id, skill_id, cognitive_level, initial_difficulty, question_limit, request_id)
  values(learner, topic_id, skill_id, p_cognitive, p_difficulty, p_count, p_request)
  on conflict (student_id, request_id) do nothing returning * into existing;
  if found then
    perform public.select_independent_practice_question(existing.id, 1::smallint);
  else
    select s.* into strict existing from public.independent_practice_sessions s
    where s.student_id = learner and s.request_id = p_request;
    if (existing.topic_id, existing.skill_id, existing.cognitive_level, existing.initial_difficulty, existing.question_limit)
       is distinct from (topic_id, skill_id, p_cognitive, p_difficulty, p_count) then
      raise exception 'practice_request_reused_with_different_settings' using errcode='22023';
    end if;
  end if;
  return existing.id;
end;
$$;

revoke all on function public.independent_practice_student(), public.independent_practice_pool(),
  public.select_independent_practice_question(uuid,smallint) from public, anon, authenticated;
revoke all on function public.start_my_independent_practice(text,smallint,smallint,uuid,text,public.caps_cognitive_level),
  public.get_my_independent_practice(uuid), public.advance_my_independent_practice(uuid,smallint),
  public.open_my_independent_practice_hint(uuid,smallint,smallint),
  public.submit_my_independent_practice_attempt(uuid,smallint,uuid,jsonb,integer,uuid) from public, anon;
grant execute on function public.start_my_independent_practice(text,smallint,smallint,uuid,text,public.caps_cognitive_level),
  public.get_my_independent_practice(uuid), public.advance_my_independent_practice(uuid,smallint),
  public.open_my_independent_practice_hint(uuid,smallint,smallint),
  public.submit_my_independent_practice_attempt(uuid,smallint,uuid,jsonb,integer,uuid) to authenticated;

-- Keep fixed Studio checkpoint completion scoped to the existing activity path.
create or replace function public.complete_my_learning_activity(p_activity_code text)
returns void language plpgsql security definer set search_path='' as $$
declare v_student uuid; v_template uuid;
begin
  if public.current_profile_role() <> 'student' then raise exception 'not_authorized' using errcode='42501'; end if;
  v_student := public.current_student_id();
  select id into v_template from public.learning_activity_templates
  where code = p_activity_code and review_status = 'approved';
  if v_template is null then raise exception 'activity_not_available' using errcode='23514'; end if;
  if exists (
    select 1
    from public.learning_activity_stage_questions link
    join public.learning_activity_stages stage on stage.id = link.learning_activity_stage_id
    where stage.learning_activity_template_id = v_template
      and not exists (
        select 1 from public.learning_attempts attempt
        where attempt.student_id = v_student
          and attempt.question_version_id = link.question_version_id
          and attempt.status = 'evaluated'
          and attempt.is_correct
          and not exists (select 1 from public.independent_practice_questions practice where practice.attempt_id = attempt.id)
      )
  ) then raise exception 'activity_not_complete' using errcode='23514'; end if;
  update public.learner_activity_progress
  set status = 'completed', completed_at = coalesce(completed_at, now())
  where student_id = v_student and learning_activity_template_id = v_template;
  perform public.log_audit_event('learning_activity.completed', 'learning_activity_template', v_template::text,
    jsonb_build_object('student_id', v_student));
end;
$$;

create or replace function public.get_my_learning_activity_state(p_activity_code text)
returns table(question_version_id uuid, stage_id uuid, stage_sequence smallint,
  stage_type public.learning_activity_stage_type, stage_instruction text,
  question_sequence smallint, attempt_id uuid, attempt_status public.attempt_status)
language plpgsql security definer set search_path='' as $$
declare v_student_id uuid;
begin
  if public.current_profile_role() <> 'student' then raise exception 'not_authorized' using errcode='42501'; end if;
  v_student_id := public.current_student_id();
  return query
  select link.question_version_id, stage.id, stage.sequence_number, stage.stage_type,
    stage.learner_instruction, link.display_order, latest.id, latest.status
  from public.learning_activity_templates activity
  join public.learning_activity_stages stage on stage.learning_activity_template_id = activity.id
  join public.learning_activity_stage_questions link on link.learning_activity_stage_id = stage.id
  left join lateral (
    select attempt.id, attempt.status
    from public.learning_attempts attempt
    where attempt.student_id = v_student_id
      and attempt.question_version_id = link.question_version_id
      and attempt.status = 'evaluated'
      and attempt.is_correct
      and not exists (select 1 from public.independent_practice_questions practice where practice.attempt_id = attempt.id)
    order by attempt.attempt_number desc
    limit 1
  ) latest on true
  where activity.code = p_activity_code and activity.review_status = 'approved'
    and not exists (
      select 1 from public.learning_activity_stage_questions bad_link
      join public.learning_activity_stages bad_stage on bad_stage.id = bad_link.learning_activity_stage_id
      join public.question_versions bad_version on bad_version.id = bad_link.question_version_id
      join public.question_items bad_item on bad_item.id = bad_version.question_item_id
      where bad_stage.learning_activity_template_id = activity.id
        and (bad_version.review_status <> 'approved' or bad_item.retired_at is not null)
    )
  order by stage.sequence_number, link.display_order;
end;
$$;
