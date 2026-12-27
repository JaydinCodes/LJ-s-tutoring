-- Worksheet prompts use canonical question versions with a distinct,
-- ungraded delivery marker. Source release evidence stays in the database.
alter table public.question_versions drop constraint question_versions_marks_check;
alter table public.question_versions add constraint question_versions_marks_check check (
  (marks > 0 and answer_config->>'type' is distinct from 'question_only')
  or (marks = 0 and activity_type = 'independent_practice' and solution is null
    and answer_config = '{"type":"question_only"}'::jsonb)
);

create table public.grade9_worksheet_question_sources (
  question_version_id uuid primary key references public.question_versions(id) on delete restrict,
  curriculum_topic_id uuid references public.curriculum_topics(id) on delete restrict,
  prompt_sha256 text not null unique check (prompt_sha256 ~ '^[0-9a-f]{64}$'),
  source_sha256 text not null check (source_sha256 ~ '^[0-9a-f]{64}$'),
  source_record_id text not null unique check (source_record_id like 'Q.INGEST.%'),
  permission_reference text not null check (length(btrim(permission_reference)) > 0),
  created_at timestamptz not null default now()
);

create index grade9_worksheet_question_sources_topic_idx
on public.grade9_worksheet_question_sources(curriculum_topic_id, question_version_id);
alter table public.grade9_worksheet_question_sources enable row level security;
revoke all on public.grade9_worksheet_question_sources from public, anon, authenticated;

create function private.enforce_scored_learning_attempt_question() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists (
    select 1 from public.question_versions version
    where version.id = new.question_version_id and version.marks = 0
  ) then
    raise exception 'worksheet_question_is_ungraded' using errcode='23514';
  end if;
  return new;
end;
$$;

revoke all on function private.enforce_scored_learning_attempt_question() from public, anon, authenticated;
create trigger enforce_scored_learning_attempt_question
before insert or update of question_version_id on public.learning_attempts
for each row execute function private.enforce_scored_learning_attempt_question();

create function public.get_my_grade9_worksheet_questions(p_topic text default null, p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  current_page integer := greatest(1, least(coalesce(p_page, 1), 100));
  catalogue jsonb;
begin
  perform public.independent_practice_student();
  with eligible as materialized (
    select item.item_code, version.id, version.prompt, topic.code, topic.term, topic.name
    from public.grade9_worksheet_question_sources source
    join public.question_versions version on version.id = source.question_version_id
      and version.review_status = 'approved' and version.marks = 0
    join public.question_items item on item.id = version.question_item_id and item.retired_at is null
    join public.curriculum_versions cv on cv.id = item.curriculum_version_id and cv.is_active
      and cv.code = 'CAPS-MATH-G9-2026'
      and current_date between cv.valid_from and coalesce(cv.valid_until, 'infinity'::date)
    left join public.curriculum_topics topic on topic.id = source.curriculum_topic_id and topic.is_active
  ), topics as (
    select code, term, name, count(*) as total from eligible where code is not null group by code, term, name
  ), filtered as (
    select * from eligible where p_topic is null or code = p_topic
  ), page as (
    select * from filtered order by item_code limit 24 offset ((current_page - 1) * 24)
  )
  select jsonb_build_object(
    'total', (select count(*) from filtered),
    'topics', coalesce((select jsonb_agg(jsonb_build_object('code', code, 'term', term, 'name', name, 'total', total)
                                      order by term, name, code) from topics), '[]'::jsonb),
    'questions', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'prompt', prompt, 'topic', name)
                                         order by item_code) from page), '[]'::jsonb)
  ) into catalogue;
  return catalogue;
end;
$$;

revoke all on function public.get_my_grade9_worksheet_questions(text, integer) from public, anon;
grant execute on function public.get_my_grade9_worksheet_questions(text, integer) to authenticated;

-- Only the database release process can call this function. The vetted prompts
-- arrive from the protected deployment environment and never enter Git.
create function private.publish_grade9_worksheet_questions(p_snapshot text, p_questions jsonb) returns jsonb
language plpgsql set search_path='' as $$
declare
  curriculum_id uuid;
  publisher uuid;
  question_count integer;
  visible_count integer;
  permission_note text;
begin
  if p_snapshot is null or p_snapshot !~ '^[0-9a-f]{64}$' or jsonb_typeof(p_questions) is distinct from 'array' then
    raise exception 'invalid_worksheet_release' using errcode='22023';
  end if;
  question_count := jsonb_array_length(p_questions);
  if question_count not between 1 and 2000 then raise exception 'invalid_worksheet_release_size' using errcode='22023'; end if;

  perform pg_advisory_xact_lock(hashtext('grade9_worksheet_release'));
  if exists (
    select 1 from jsonb_array_elements(p_questions) entry
    where jsonb_typeof(entry) <> 'object'
      or entry - array['digest','sourceHash','recordId','topicCode','prompt'] <> '{}'::jsonb
      or coalesce(entry->>'digest','') !~ '^[0-9a-f]{64}$'
      or coalesce(entry->>'sourceHash','') !~ '^[0-9a-f]{64}$'
      or coalesce(entry->>'recordId','') !~ '^Q\.INGEST\.[A-Za-z0-9.:_#-]{1,160}$'
      or length(btrim(coalesce(entry->>'prompt',''))) not between 3 and 2500
      or coalesce(entry->>'prompt','') like '%�%'
  ) or question_count <> (select count(distinct e->>'digest') from jsonb_array_elements(p_questions) e)
    or question_count <> (select count(distinct e->>'recordId') from jsonb_array_elements(p_questions) e) then
    raise exception 'invalid_or_duplicate_worksheet_prompt' using errcode='22023';
  end if;

  select id into strict curriculum_id from public.curriculum_versions where code = 'CAPS-MATH-G9-2026' and is_active;
  select profile.id into publisher
  from public.profiles profile
  where profile.role = 'admin' and profile.account_status = 'active' and profile.auth_user_id is not null
  order by exists (
    select 1 from public.question_versions version
    join public.question_items item on item.id = version.question_item_id
    where version.reviewed_by = profile.id and version.review_status = 'approved'
      and item.curriculum_version_id = curriculum_id and item.item_code like 'Q.G9.PRACTICE.%'
  ) desc, profile.created_at, profile.id
  limit 1;
  if publisher is null then raise exception 'active_worksheet_publisher_required' using errcode='42501'; end if;

  if exists (
    select 1 from jsonb_array_elements(p_questions) entry
    join public.grade9_worksheet_question_sources source on source.source_record_id = entry->>'recordId'
    where source.prompt_sha256 <> entry->>'digest' or source.source_sha256 <> entry->>'sourceHash'
  ) then raise exception 'worksheet_source_revision_conflict' using errcode='23505'; end if;

  permission_note := 'Grade 9 worksheet owner confirmed permission for signed-in learners. Inventory SHA-256: ' || p_snapshot;
  with batch as (
    select entry->>'digest' as digest, entry->>'sourceHash' as source_hash, entry->>'recordId' as record_id,
      entry->>'topicCode' as topic_code, entry->>'prompt' as prompt,
      'Q.G9.WORKSHEET.' || upper(entry->>'digest') as item_code
    from jsonb_array_elements(p_questions) entry
  ), items as (
    insert into public.question_items(curriculum_version_id, item_code, source_tier)
    select curriculum_id, batch.item_code, 'approved_external' from batch
    on conflict (curriculum_version_id, item_code) do nothing
    returning id, item_code
  ), versions as (
    insert into public.question_versions(question_item_id, version_number, activity_type, cognitive_level,
      representation, prompt, answer_config, marks, material_change_note)
    select item.id, 1, 'independent_practice', 'routine', 'verbal', batch.prompt, '{"type":"question_only"}'::jsonb, 0,
      'Unmarked worksheet release. Thinking level has not been classified.'
    from items item join batch on batch.item_code = item.item_code
    returning id, question_item_id
  )
  insert into public.grade9_worksheet_question_sources(question_version_id, curriculum_topic_id, prompt_sha256,
    source_sha256, source_record_id, permission_reference)
  select version.id, topic.id, batch.digest, batch.source_hash, batch.record_id, permission_note
  from versions version join items item on item.id = version.question_item_id
  join batch on batch.item_code = item.item_code
  left join lateral (
    select candidate.id from public.curriculum_topics candidate
    join public.curriculum_areas area on area.id = candidate.curriculum_area_id
    where candidate.code = batch.topic_code and candidate.is_active and area.curriculum_version_id = curriculum_id
    order by candidate.display_order, candidate.id limit 1
  ) topic on true;

  with approved as (
    update public.question_versions version set review_status = 'approved', reviewed_by = publisher,
      reviewed_at = now(), review_notes = 'Owner-authorised question-only release. Source SHA-256 recorded separately.'
    from public.grade9_worksheet_question_sources source, public.question_items item
    where source.question_version_id = version.id and item.id = version.question_item_id
      and item.retired_at is null and item.curriculum_version_id = curriculum_id
      and source.permission_reference = permission_note and version.review_status = 'draft' and version.marks = 0
      and exists (select 1 from jsonb_array_elements(p_questions) entry where entry->>'digest' = source.prompt_sha256)
    returning version.id, version.review_notes
  )
  insert into public.question_review_events(question_version_id, action, from_status, to_status, reviewer_id, review_notes)
  select id, 'approved', 'draft', 'approved', publisher, review_notes from approved;

  select count(*) into visible_count
  from public.grade9_worksheet_question_sources source
  join public.question_versions version on version.id = source.question_version_id and version.review_status = 'approved'
  join public.question_items item on item.id = version.question_item_id and item.retired_at is null
  where exists (select 1 from jsonb_array_elements(p_questions) entry where entry->>'digest' = source.prompt_sha256);
  return jsonb_build_object('submitted', question_count, 'available', visible_count);
end;
$$;

revoke all on function private.publish_grade9_worksheet_questions(text, jsonb) from public, anon, authenticated, service_role;
