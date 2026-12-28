-- Batch receipts and source evidence attached to the canonical question bank.
create table public.learning_question_import_batches (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references public.profiles(id),
  request_key uuid not null,
  label text not null check (char_length(label) between 1 and 120),
  fingerprint text not null,
  version_ids uuid[] not null,
  created_at timestamptz not null default now(),
  unique (requested_by, request_key),
  unique (requested_by, fingerprint)
);

create table public.learning_question_sources (
  question_item_id uuid primary key references public.question_items(id),
  batch_id uuid not null references public.learning_question_import_batches(id),
  source_path text not null,
  source_sha256 text not null check (source_sha256 ~ '^[a-f0-9]{64}$'),
  locator jsonb not null default '[]',
  confidence text not null check (confidence in ('low', 'medium', 'high', 'unknown')),
  warnings jsonb not null default '[]',
  source_answer text,
  evidence_note text
);

create table public.learning_question_clearances (
  question_version_id uuid primary key references public.question_versions(id),
  recorded_by uuid not null references public.profiles(id),
  publication_reference text not null check (char_length(btrim(publication_reference)) between 1 and 400),
  resolution_note text not null check (char_length(btrim(resolution_note)) between 1 and 4000),
  recorded_at timestamptz not null default now()
);

-- Memoranda are reviewer-only metadata. Keep them outside the canonical
-- question row and its learner-facing projections.
create table private.academic_question_memos (
  question_version_id uuid primary key references public.question_versions(id) on delete cascade,
  memo text not null check (char_length(memo) between 1 and 16000)
);
alter table private.academic_question_memos enable row level security;
revoke all on private.academic_question_memos from public, anon, authenticated;
-- CREATE OR REPLACE preserves the owner of the canonical revision RPC.
grant select, insert on private.academic_question_memos to postgres;

alter table public.learning_question_import_batches enable row level security;
alter table public.learning_question_sources enable row level security;
alter table public.learning_question_clearances enable row level security;
revoke all on public.learning_question_import_batches, public.learning_question_sources,
  public.learning_question_clearances from public, anon, authenticated;

create function public.academic_question_requires_clearance(p_item uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.question_items i where i.id = p_item and (
      i.item_code like 'Q.INGEST.%'
      or exists (select 1 from public.learning_question_sources s where s.question_item_id = i.id)
    )
  );
$$;
revoke all on function public.academic_question_requires_clearance(uuid) from public, anon, authenticated;

create function public.academic_question_visible(p_item uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or not public.academic_question_requires_clearance(p_item);
$$;

create function public.academic_version_visible(p_version uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_platform_admin() or exists (
    select 1 from public.question_versions v
    where v.id = p_version and not public.academic_question_requires_clearance(v.question_item_id)
  );
$$;

revoke all on function public.academic_question_visible(uuid), public.academic_version_visible(uuid) from public, anon;
grant execute on function public.academic_question_visible(uuid), public.academic_version_visible(uuid) to authenticated;

create function public.academic_question_unmanaged(p_item uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select not public.academic_question_requires_clearance(p_item);
$$;
create function public.academic_version_unmanaged(p_version uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.question_versions v
    where v.id=p_version and public.academic_question_unmanaged(v.question_item_id));
$$;
revoke all on function public.academic_question_unmanaged(uuid),public.academic_version_unmanaged(uuid) from public,anon;
grant execute on function public.academic_question_unmanaged(uuid),public.academic_version_unmanaged(uuid) to authenticated;

-- Imported material is an admin catalogue. The existing learner-delivery RPCs
-- and the policies for questions authored through existing workflows stay in place.
create policy "academic_question_items_admin_read" on public.question_items as restrictive
  for select to authenticated using (public.academic_question_visible(id));
create policy "academic_question_versions_admin_read" on public.question_versions as restrictive
  for select to authenticated using (public.academic_question_visible(question_item_id));
create policy "academic_question_links_admin_boundary" on public.question_version_skill_links as restrictive
  for all to authenticated using (public.academic_version_visible(question_version_id))
  with check (public.academic_version_visible(question_version_id));
create policy "academic_question_misconceptions_admin_boundary" on public.question_version_misconceptions as restrictive
  for all to authenticated using (public.academic_version_visible(question_version_id))
  with check (public.academic_version_visible(question_version_id));
create policy "academic_question_hints_admin_boundary" on public.question_hints as restrictive
  for all to authenticated using (public.academic_version_visible(question_version_id))
  with check (public.academic_version_visible(question_version_id));
create policy "academic_question_items_rpc_update" on public.question_items as restrictive
  for update to authenticated using (public.academic_question_unmanaged(id))
  with check (public.academic_question_unmanaged(id) and item_code not like 'Q.INGEST.%');
create policy "academic_question_items_rpc_insert" on public.question_items as restrictive
  for insert to authenticated with check (item_code not like 'Q.INGEST.%');
create policy "academic_question_versions_rpc_insert" on public.question_versions as restrictive
  for insert to authenticated with check (public.academic_question_unmanaged(question_item_id));
create policy "academic_question_versions_rpc_update" on public.question_versions as restrictive
  for update to authenticated using (public.academic_question_unmanaged(question_item_id))
  with check (public.academic_question_unmanaged(question_item_id));
create policy "academic_question_versions_rpc_delete" on public.question_versions as restrictive
  for delete to authenticated using (public.academic_question_unmanaged(question_item_id));
create policy "academic_question_hints_rpc_update" on public.question_hints as restrictive
  for update to authenticated using (public.academic_version_unmanaged(question_version_id))
  with check (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_hints_rpc_delete" on public.question_hints as restrictive
  for delete to authenticated using (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_hints_rpc_insert" on public.question_hints as restrictive
  for insert to authenticated with check (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_skills_rpc_insert" on public.question_version_skill_links as restrictive
  for insert to authenticated with check (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_skills_rpc_update" on public.question_version_skill_links as restrictive
  for update to authenticated using (public.academic_version_unmanaged(question_version_id))
  with check (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_skills_rpc_delete" on public.question_version_skill_links as restrictive
  for delete to authenticated using (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_misconceptions_rpc_insert" on public.question_version_misconceptions as restrictive
  for insert to authenticated with check (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_misconceptions_rpc_update" on public.question_version_misconceptions as restrictive
  for update to authenticated using (public.academic_version_unmanaged(question_version_id))
  with check (public.academic_version_unmanaged(question_version_id));
create policy "academic_question_misconceptions_rpc_delete" on public.question_version_misconceptions as restrictive
  for delete to authenticated using (public.academic_version_unmanaged(question_version_id));

create function public.validate_academic_answer(p_answer jsonb)
returns text[] language plpgsql immutable set search_path = '' as $$
declare
  v_errors text[] := public.validate_learning_answer_config(p_answer);
  v_values jsonb := coalesce(p_answer->'accepted', p_answer->'accepted_answers');
  v_type text := p_answer->>'type';
  v_value jsonb;
  v_text text;
begin
  if v_type is null then return v_errors || array['EXPLICIT_ANSWER_TYPE_REQUIRED']; end if;
  if v_type = 'multiple_choice' then
    if jsonb_typeof(p_answer->'options') = 'object' and exists (
      select 1 from jsonb_each(p_answer->'options') option where jsonb_typeof(option.value) <> 'string'
    ) then v_errors := v_errors || array['INVALID_OPTION_TEXT']; end if;
    if jsonb_typeof(p_answer->'distractor_explanations') = 'object' and exists (
      select 1 from jsonb_each(p_answer->'distractor_explanations') explanation where jsonb_typeof(explanation.value) <> 'string'
    ) then v_errors := v_errors || array['INVALID_DISTRACTOR_TEXT']; end if;
    return v_errors;
  end if;
  if jsonb_typeof(v_values) is distinct from 'array' then return v_errors || array['ACCEPTED_ANSWER_ARRAY_REQUIRED']; end if;
  if jsonb_array_length(v_values) > 20 then return v_errors || array['TOO_MANY_ACCEPTED_ANSWERS']; end if;
  for v_value in select value from jsonb_array_elements(v_values) loop
    v_text := btrim(v_value #>> '{}');
    if jsonb_typeof(v_value) not in ('string', 'number') or coalesce(char_length(v_text), 0) not between 1 and 500
       or (v_type = 'numeric' and v_text !~ '^[+-]?(\d+([.,]\d+)?|[.,]\d+)$')
       or (v_type = 'fraction' and v_text !~ '^[+-]?\d+\s*/\s*[+-]?0*[1-9]\d*$')
       or (v_type = 'coordinate' and v_text !~ '^\(?\s*[+-]?\d+(\.\d+)?\s*[,;]\s*[+-]?\d+(\.\d+)?\s*\)?$')
       or (v_type = 'linear_equation_solution' and v_text !~ '^([A-Za-z]\s*=\s*)?[+-]?\d+(\.\d+|\s*/\s*[+-]?0*[1-9]\d*)?$')
       or (v_type in ('algebraic_expression', 'factorised_expression') and (
         v_text !~ '^[a-zA-Z0-9⁰¹²³⁴⁵⁶⁷⁸⁹+−*×÷·^/().,{}\s-]+$'
         or v_text !~ '[a-zA-Z0-9]' or v_text ~ '[a-zA-Z]{4,}'
         or v_text ~ '[+*/^−-]\s*$' or v_text ~ '/\s*0(\D|$)'
         or char_length(v_text) - char_length(replace(v_text, '(', ''))
            <> char_length(v_text) - char_length(replace(v_text, ')', ''))
       )) then
      return v_errors || array['INVALID_ACCEPTED_ANSWER'];
    end if;
  end loop;
  return v_errors;
end;
$$;

create function public.validate_academic_import_row(p_row jsonb)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare
  v_errors text[] := '{}';
  v_source jsonb := p_row->'source';
  v_skill public.curriculum_skills;
  v_hint record;
  v_reference text;
begin
  if jsonb_typeof(p_row) is distinct from 'object' then return array['INVALID_RECORD']; end if;
  -- Keep imported questions outside the first-party guided/practice pools.
  if coalesce(p_row->>'itemCode', '') !~ '^Q[.]INGEST[.][A-Z0-9._-]{1,119}$' then
    v_errors := v_errors || array['INVALID_ITEM_CODE'];
  end if;
  if jsonb_typeof(p_row->'prompt') is distinct from 'string' or char_length(btrim(p_row->>'prompt')) not between 1 and 16000
    or jsonb_typeof(p_row->'solution') is distinct from 'string' or char_length(btrim(p_row->>'solution')) not between 1 and 16000 then
    v_errors := v_errors || array['PROMPT_AND_SOLUTION_REQUIRED'];
  end if;
  if coalesce(p_row->>'marks','') !~ '^\d{1,4}(\.\d{1,2})?$' then
    v_errors := v_errors || array['INVALID_MARKS'];
  elsif (p_row->>'marks')::numeric <= 0 then
    v_errors := v_errors || array['INVALID_MARKS'];
  end if;
  if (p_row->>'difficulty' is not null and p_row->>'difficulty' !~ '^[1-5]$')
     or not exists (select 1 from unnest(enum_range(null::public.caps_cognitive_level)) val where val::text = p_row->>'cognitiveLevel')
     or not exists (select 1 from unnest(enum_range(null::public.question_activity_type)) val where val::text = p_row->>'activityType')
     or not exists (select 1 from unnest(enum_range(null::public.math_representation)) val where val::text = p_row->>'representation')
     or not exists (select 1 from unnest(enum_range(null::public.calculator_policy)) val where val::text = p_row->>'calculatorPolicy')
     or coalesce(p_row->>'reasoningClassification', 'not_classified') not in ('not_classified','procedural','mathematical_reasoning')
     or coalesce(p_row->>'sourceTier', '') not in ('DBE', 'approved_external', 'Odysseus_authored', 'AI_draft') then
    v_errors := v_errors || array['INVALID_QUESTION_METADATA'];
  end if;
  if p_row->'answerConfig'->>'type' = 'multiple_choice' and
     coalesce(p_row->>'reasoningClassification', 'not_classified') = 'not_classified' then
    v_errors := v_errors || array['MISSING_REASONING_CLASSIFICATION'];
  end if;
  v_errors := v_errors || public.validate_academic_answer(p_row->'answerConfig');

  select k.* into v_skill from public.curriculum_skills k where k.skill_code = p_row->>'skillCode' and k.is_active;
  if not found or not exists (
    select 1 from public.curriculum_versions c where c.subject_id = v_skill.subject_id and c.grade = v_skill.grade
    and c.is_active and current_date between c.valid_from and coalesce(c.valid_until, 'infinity'::date)
  ) then
    v_errors := v_errors || array['UNKNOWN_OR_INACTIVE_SKILL'];
  end if;
  if p_row ? 'supportingSkillCodes' then
    if jsonb_typeof(p_row->'supportingSkillCodes') <> 'array' then
      v_errors := v_errors || array['INVALID_SUPPORTING_SKILLS'];
    elsif jsonb_array_length(p_row->'supportingSkillCodes') > 20 then
      v_errors := v_errors || array['INVALID_SUPPORTING_SKILLS'];
    else
      for v_reference in select value from jsonb_array_elements_text(p_row->'supportingSkillCodes') loop
        if v_reference is not distinct from v_skill.skill_code or not exists (
          select 1 from public.curriculum_skills k where k.skill_code = v_reference and k.is_active
            and k.subject_id = v_skill.subject_id and k.grade = v_skill.grade
        ) then v_errors := v_errors || array['INVALID_SUPPORTING_SKILLS']; exit; end if;
      end loop;
    end if;
  end if;
  if p_row ? 'hints' then
    if jsonb_typeof(p_row->'hints') <> 'array' then
      v_errors := v_errors || array['INVALID_HINT_LADDER'];
    elsif jsonb_array_length(p_row->'hints') > 5 then
      v_errors := v_errors || array['INVALID_HINT_LADDER'];
    else
      for v_hint in select value, ordinality from jsonb_array_elements(p_row->'hints') with ordinality loop
        if v_hint.value->>'level' is distinct from v_hint.ordinality::text
           or jsonb_typeof(v_hint.value->'prompt') is distinct from 'string'
           or char_length(btrim(v_hint.value->>'prompt')) not between 1 and 4000 then
          v_errors := v_errors || array['INVALID_HINT_LADDER']; exit;
        end if;
      end loop;
    end if;
  end if;
  if p_row ? 'blockingIssues' and p_row->'blockingIssues' is distinct from '[]'::jsonb then
    v_errors := v_errors || array['UNRESOLVED_EXTRACTION_CONFLICT'];
  end if;
  if not p_row ? 'source' then
    v_errors := v_errors || array['SOURCE_PROVENANCE_REQUIRED'];
  else
    if jsonb_typeof(v_source) is distinct from 'object'
       or coalesce(v_source->>'sha256', '') !~ '^[a-f0-9]{64}$'
       or char_length(btrim(coalesce(v_source->>'path', ''))) not between 1 and 600
       or v_source->>'path' ~ '(^/|:|\\|(^|/)\.\.(/|$)|[[:cntrl:]])'
       or jsonb_typeof(coalesce(v_source->'locations', '[]')) <> 'array'
       or jsonb_typeof(coalesce(v_source->'warnings', '[]')) <> 'array'
       or coalesce(v_source->>'confidence','unknown') not in ('low','medium','high','unknown')
       or p_row->>'sourceTier' = 'AI_draft' then
      v_errors := v_errors || array['INVALID_SOURCE_PROVENANCE'];
    elsif exists (
      select 1 from jsonb_array_elements(v_source->'warnings') warning
      where jsonb_typeof(warning.value) <> 'string'
         or (warning.value #>> '{}') in ('source_answer_conflict','ambiguous_answer_label','missing_source_answer',
         'ambiguous_memorandum','missing_prompt_text','conflicting_marks','unmapped_pdf_glyph','math_layout_review')
    ) then
      v_errors := v_errors || array['UNRESOLVED_EXTRACTION_CONFLICT'];
    end if;
  end if;
  return v_errors;
end;
$$;

-- Source-backed imports retain provenance and an idempotent batch receipt.
-- The established two-argument draft import remains available to its callers.
create function public.import_academic_question_drafts(
  p_records jsonb, p_dry_run boolean, p_request_key uuid, p_label text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_actor uuid;
  v_fingerprint text;
  v_prior public.learning_question_import_batches;
  v_batch_id uuid;
  v_row jsonb;
  v_index integer := 0;
  v_errors jsonb := '[]';
  v_preview jsonb := '[]';
  v_created uuid[] := '{}';
  v_codes text[] := '{}';
  v_error text;
  v_row_errors text[];
  v_primary uuid;
  v_supporting jsonb;
  v_version uuid;
  v_item uuid;
  v_source jsonb;
begin
  perform public.content_admin_required();
  v_actor := public.current_profile_id();
  if p_dry_run is null or p_request_key is null or char_length(btrim(coalesce(p_label,''))) not between 1 and 120
    or jsonb_typeof(p_records) is distinct from 'array' or octet_length(p_records::text) > 1500000 then
    raise exception 'invalid_import_batch' using errcode = '23514';
  end if;
  if jsonb_array_length(p_records) not between 1 and 100 then
    return jsonb_build_object('dryRun',p_dry_run,'valid',false,'errors',
      jsonb_build_array(jsonb_build_object('index',0,'code','BATCH_REQUIRES_1_TO_100_RECORDS')),
      'created','[]'::jsonb,'preview','[]'::jsonb,'batchId',null,'replayed',false);
  end if;
  -- Serialize tracked imports across editors so duplicate checks and creation
  -- share one transaction boundary. Preview performs no writes or locking.
  if not p_dry_run then perform pg_advisory_xact_lock(270311, 4812); end if;
  v_fingerprint := encode(sha256(convert_to(p_records::text, 'UTF8')), 'hex');
  select * into v_prior from public.learning_question_import_batches b
  where b.requested_by = v_actor and b.request_key = p_request_key;
  if found and v_prior.fingerprint <> v_fingerprint then
    raise exception 'import_request_key_reused_with_different_payload' using errcode = '23505';
  end if;
  if v_prior.id is null then
    select * into v_prior from public.learning_question_import_batches b
    where b.requested_by = v_actor and b.fingerprint = v_fingerprint;
  end if;
  if v_prior.id is not null then
    return jsonb_build_object('dryRun',p_dry_run,'valid',true,'errors','[]'::jsonb,'preview','[]'::jsonb,
      'created',v_prior.version_ids,'batchId',v_prior.id,'replayed',true);
  end if;

  for v_row in select value from jsonb_array_elements(p_records) loop
    v_index := v_index + 1;
    -- Packet 01 provenance IDs contain scope and occurrence separators. The
    -- question bank uses uppercase item codes with a narrower character set.
    if jsonb_typeof(v_row) = 'object' and v_row->>'itemCode' like 'Q.INGEST.%' then
      v_row := jsonb_set(v_row,'{itemCode}',to_jsonb(upper(replace(replace(v_row->>'itemCode',':','-'),'#','_D'))));
    end if;
    v_row_errors := public.validate_academic_import_row(v_row);
    if v_row->>'itemCode' = any(v_codes) or exists (
      select 1 from public.question_items i where i.item_code = v_row->>'itemCode'
    ) then v_row_errors := v_row_errors || array['DUPLICATE_ITEM_CODE']; end if;
    v_codes := array_append(v_codes,v_row->>'itemCode');
    foreach v_error in array v_row_errors loop
      v_errors := v_errors || jsonb_build_array(jsonb_build_object('index',v_index,'code',v_error));
    end loop;
    v_preview := v_preview || jsonb_build_array(jsonb_build_object('index',v_index,'itemCode',v_row->>'itemCode',
      'prompt',left(v_row->>'prompt',500),'skillCode',v_row->>'skillCode','warnings',
      case when jsonb_typeof(v_row->'source'->'warnings') = 'array' then
        (select coalesce(jsonb_agg(warning.value),'[]') from jsonb_array_elements(v_row->'source'->'warnings') warning
          where jsonb_typeof(warning.value) = 'string')
      else '[]'::jsonb end));
  end loop;
  if jsonb_array_length(v_errors) > 0 or p_dry_run then
    return jsonb_build_object('dryRun',p_dry_run,'valid',jsonb_array_length(v_errors)=0,'errors',v_errors,
      'preview',v_preview,'created','[]'::jsonb,'batchId',null,'replayed',false);
  end if;
  insert into public.learning_question_import_batches(requested_by,request_key,label,fingerprint,version_ids)
  values (v_actor,p_request_key,btrim(p_label),v_fingerprint,'{}') returning id into v_batch_id;
  v_index := 0;
  for v_row in select value from jsonb_array_elements(p_records) loop
    v_index := v_index + 1;
    select k.id into strict v_primary from public.curriculum_skills k where k.skill_code = v_row->>'skillCode';
    select coalesce(jsonb_agg(k.id order by k.skill_code),'[]') into v_supporting from public.curriculum_skills k
    where k.skill_code in (select value from jsonb_array_elements_text(coalesce(v_row->'supportingSkillCodes','[]')));
    v_version := public.save_learning_question_draft(
      v_row || jsonb_build_object('itemCode',v_codes[v_index],'primarySkillId',v_primary,'supportingSkillIds',v_supporting,
        'misconceptionIds','[]'::jsonb), null);
    v_created := array_append(v_created,v_version);
    if v_row ? 'source' then
      select question_item_id into strict v_item from public.question_versions where id = v_version;
      v_source := v_row->'source';
      insert into public.learning_question_sources(question_item_id,batch_id,source_path,source_sha256,
        locator,confidence,warnings,source_answer,evidence_note)
      values (v_item,v_batch_id,v_source->>'path',v_source->>'sha256',coalesce(v_source->'locations','[]'),
        coalesce(v_source->>'confidence','unknown'),coalesce(v_source->'warnings','[]'),
        left(v_source->>'sourceAnswer',16000),left(v_source->>'note',4000));
    end if;
  end loop;
  update public.learning_question_import_batches set version_ids = v_created where id = v_batch_id;
  perform public.log_audit_event('learning_content.bulk_imported','learning_content_import',v_batch_id::text,
    jsonb_build_object('count',cardinality(v_created)));
  return jsonb_build_object('dryRun',false,'valid',true,'errors','[]'::jsonb,'preview',v_preview,
    'created',v_created,'batchId',v_batch_id,'replayed',false);
end;
$$;

create function public.get_learning_question_import_batches()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return coalesce((select jsonb_agg(row_to_json(b) order by b.created_at desc) from (
    select batch.id,batch.label,batch.created_at,batch.requested_by,cardinality(batch.version_ids) as item_count
    from public.learning_question_import_batches batch order by batch.created_at desc,batch.id limit 30
  ) b),'[]');
end;
$$;

create function public.get_academic_question_catalog(p_filters jsonb default '{}', p_page integer default 1)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_offset bigint := (greatest(coalesce(p_page,1),1)::bigint-1)*25;
  v_search text := lower(btrim(coalesce(p_filters->>'search','')));
begin
  perform public.content_admin_required();
  return (
    with filtered as materialized (
      select v.id,v.version_number,v.review_status,v.prompt,v.difficulty,v.cognitive_level,i.item_code,
        c.grade,s.name as subject_name,k.topic,k.skill_code as primary_skill_code,src.confidence,v.created_at
      from public.question_versions v
      join public.question_items i on i.id=v.question_item_id
      join public.curriculum_versions c on c.id=i.curriculum_version_id
      join public.subjects s on s.id=c.subject_id
      left join public.question_version_skill_links l on l.question_version_id=v.id and l.relationship_type='primary'
      left join public.curriculum_skills k on k.id=l.skill_id
      left join public.learning_question_sources src on src.question_item_id=i.id
      where (v_search='' or strpos(lower(i.item_code),v_search)>0 or strpos(lower(v.prompt),v_search)>0
        or strpos(lower(k.skill_code),v_search)>0)
        and (nullif(p_filters->>'grade','') is null or c.grade=p_filters->>'grade')
        and (nullif(p_filters->>'subject','') is null or s.name=p_filters->>'subject')
        and (nullif(p_filters->>'topic','') is null or k.topic=p_filters->>'topic')
        and (nullif(p_filters->>'skill','') is null or k.skill_code=p_filters->>'skill')
        and (nullif(p_filters->>'difficulty','') is null or v.difficulty::text=p_filters->>'difficulty')
        and (nullif(p_filters->>'cognitiveLevel','') is null or v.cognitive_level::text=p_filters->>'cognitiveLevel')
        and (nullif(p_filters->>'status','') is null or v.review_status::text=p_filters->>'status')
    )
    select jsonb_build_object('items',coalesce((select jsonb_agg(row_to_json(q) order by q.created_at desc,q.id)
      from (select * from filtered order by created_at desc,id limit 25 offset v_offset) q),'[]'),
      'total',(select count(*) from filtered))
  );
end;
$$;

create function public.get_academic_question_filters()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return coalesce((select jsonb_agg(jsonb_build_object('code',k.skill_code,'name',k.title,'grade',k.grade,
    'topic',k.topic,'subject',s.name) order by k.skill_code)
    from public.curriculum_skills k join public.subjects s on s.id=k.subject_id
    where k.is_active),'[]');
end;
$$;

create function public.clear_academic_question_for_approval(p_version uuid,p_reference text,p_resolution text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_question public.question_versions;
begin
  perform public.content_admin_required();
  select * into v_question from public.question_versions where id=p_version for update;
  if not found or v_question.review_status <> 'in_review' or not exists (
    select 1 from public.learning_question_sources where question_item_id=v_question.question_item_id
  ) then raise exception 'active_source_review_required' using errcode='23514'; end if;
  if char_length(btrim(coalesce(p_reference,''))) not between 1 and 400
    or char_length(btrim(coalesce(p_resolution,''))) not between 1 and 4000 then
    raise exception 'publication_reference_and_resolution_required' using errcode='23514';
  end if;
  insert into public.learning_question_clearances(question_version_id,recorded_by,publication_reference,resolution_note)
  values (p_version,public.current_profile_id(),btrim(p_reference),btrim(p_resolution))
  on conflict(question_version_id) do update set recorded_by=excluded.recorded_by,
    publication_reference=excluded.publication_reference,resolution_note=excluded.resolution_note,recorded_at=now();
  perform public.log_audit_event('learning_content.academic_clearance','question_version',p_version::text,
    jsonb_build_object('publication_reference',btrim(p_reference),'resolution_note',btrim(p_resolution)));
end;
$$;

create function public.save_academic_question_edits(p_version uuid,p_payload jsonb,p_memo text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_version uuid;
  v_errors text[];
begin
  perform public.content_admin_required();
  if p_version is null or char_length(coalesce(p_memo, '')) > 16000 then
    raise exception 'invalid_academic_question_edit' using errcode='23514';
  end if;
  perform 1 from public.question_versions
    where id = p_version and review_status = 'draft' for update;
  if not found then
    raise exception 'draft_not_editable_create_revision' using errcode='55000';
  end if;
  v_errors := public.validate_academic_answer(p_payload->'answerConfig');
  if cardinality(v_errors)>0 then
    raise exception 'academic_answer_validation_failed:%',array_to_string(v_errors,',') using errcode='23514';
  end if;
  v_version := public.save_learning_question_draft(p_payload,p_version);
  if nullif(btrim(p_memo),'') is null then
    delete from private.academic_question_memos where question_version_id = v_version;
  else
    insert into private.academic_question_memos(question_version_id,memo)
    values (v_version,btrim(p_memo))
    on conflict (question_version_id) do update set memo = excluded.memo;
  end if;
  return v_version;
end;
$$;

create or replace function public.create_learning_question_revision(
  p_question_version_id uuid, p_material_change_note text default null
)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_old public.question_versions; v_new uuid; v_next integer;
begin
  perform public.content_admin_required();
  select * into v_old from public.question_versions where id=p_question_version_id;
  if not found then raise exception 'question_version_not_found' using errcode='P0002'; end if;
  perform 1 from public.question_items where id=v_old.question_item_id for update;
  select max(version_number)+1 into v_next from public.question_versions where question_item_id=v_old.question_item_id;
  insert into public.question_versions(question_item_id,version_number,review_status,activity_type,cognitive_level,
    representation,difficulty,reasoning_classification,calculator_policy,prompt,answer_config,solution,marks,
    created_by,material_change_note)
  values(v_old.question_item_id,v_next,'draft',v_old.activity_type,v_old.cognitive_level,v_old.representation,
    v_old.difficulty,v_old.reasoning_classification,v_old.calculator_policy,v_old.prompt,v_old.answer_config,
    v_old.solution,v_old.marks,public.current_profile_id(),coalesce(p_material_change_note,'Revision of approved version'))
    returning id into v_new;
  insert into private.academic_question_memos(question_version_id,memo)
    select v_new,memo from private.academic_question_memos where question_version_id=v_old.id;
  insert into public.question_version_skill_links select v_new,skill_id,relationship_type
    from public.question_version_skill_links where question_version_id=v_old.id;
  insert into public.question_version_misconceptions select v_new,misconception_id
    from public.question_version_misconceptions where question_version_id=v_old.id;
  insert into public.question_hints(question_version_id,hint_level,prompt)
    select v_new,hint_level,prompt from public.question_hints where question_version_id=v_old.id;
  perform public.log_audit_event('learning_content.question_revision_created','question_version',v_new::text,
    jsonb_build_object('previous_version_id',p_question_version_id));
  return v_new;
end;
$$;

create function public.enforce_academic_question_approval()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_errors text[];
begin
  if not public.academic_question_requires_clearance(new.question_item_id) then return new; end if;
  if tg_op = 'UPDATE' and new.review_status in ('draft','rejected') then
    delete from public.learning_question_clearances where question_version_id=new.id;
  end if;
  if new.review_status = 'approved' and (tg_op = 'INSERT' or old.review_status <> 'approved') then
    if tg_op <> 'UPDATE' or old.review_status <> 'in_review' or not exists (
      select 1 from public.learning_question_clearances approved where approved.question_version_id=new.id
    ) or not exists (
      select 1 from public.learning_question_sources source where source.question_item_id=new.question_item_id
    ) then raise exception 'publication_permission_and_extraction_resolution_required' using errcode='23514'; end if;
    v_errors := public.validate_academic_answer(new.answer_config);
    if cardinality(v_errors)>0 then
      raise exception 'academic_answer_validation_failed:%',array_to_string(v_errors,',') using errcode='23514';
    end if;
  end if;
  return new;
end;
$$;
create trigger trg_academic_question_approval
before insert or update on public.question_versions for each row execute function public.enforce_academic_question_approval();

create function public.get_academic_question_review(p_version uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.content_admin_required();
  return (
    select public.get_question_version_review_bundle(v.id) || jsonb_build_object(
      'versionNumber',v.version_number,'itemId',i.id,'reasoningClassification',v.reasoning_classification,
      'sourceNotes',i.source_notes,
      'academicMemo',(select memo from private.academic_question_memos where question_version_id=v.id),
      'materialChangeNote',v.material_change_note,'approvalErrors',public.validate_question_version_for_approval(v.id),
      'primarySkillId',(select skill_id from public.question_version_skill_links where question_version_id=v.id and relationship_type='primary'),
      'supportingSkillIds',coalesce((select jsonb_agg(skill_id order by skill_id) from public.question_version_skill_links
        where question_version_id=v.id and relationship_type='supporting'),'[]'),
      'misconceptionIds',coalesce((select jsonb_agg(misconception_id order by misconception_id)
        from public.question_version_misconceptions where question_version_id=v.id),'[]'),
      'source',(select to_jsonb(src) from public.learning_question_sources src where src.question_item_id=i.id),
      'clearance',(select to_jsonb(cl) from public.learning_question_clearances cl where cl.question_version_id=v.id),
      'revisions',(select jsonb_agg(jsonb_build_object('id',rev.id,'number',rev.version_number,
        'status',rev.review_status,'note',rev.material_change_note) order by rev.version_number desc)
        from public.question_versions rev where rev.question_item_id=i.id))
    from public.question_versions v join public.question_items i on i.id=v.question_item_id where v.id=p_version
  );
end;
$$;

-- Private artifacts use the item UUID as their owner. A version link is
-- resolved inside the admin review RPC. Originals remain in the local library.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('academic-question-evidence','academic-question-evidence',false,12582912,
  array['application/pdf','image/png','image/jpeg','image/webp']);

create policy "academic_question_evidence_admin_guard" on storage.objects as restrictive
  for all to authenticated using (bucket_id <> 'academic-question-evidence' or public.is_platform_admin())
  with check (bucket_id <> 'academic-question-evidence' or public.is_platform_admin());
create policy "academic_question_evidence_anon_guard" on storage.objects as restrictive
  for all to anon using (bucket_id <> 'academic-question-evidence') with check (bucket_id <> 'academic-question-evidence');
create policy "academic_question_evidence_admin_read" on storage.objects for select to authenticated
  using (bucket_id='academic-question-evidence' and public.is_platform_admin());
create policy "academic_question_evidence_admin_insert" on storage.objects for insert to authenticated
  with check (bucket_id='academic-question-evidence' and public.is_platform_admin()
    and (storage.foldername(name))[2] is null
    and exists (select 1 from public.question_items i
      where i.id::text=(storage.foldername(name))[1])
    and storage.filename(name) ~ '^[A-Za-z0-9_-]+\.(pdf|png|jpg|jpeg|webp)$');

revoke all on function public.validate_academic_answer(jsonb), public.validate_academic_import_row(jsonb),
  public.enforce_academic_question_approval() from public, anon, authenticated;
revoke all on function public.import_academic_question_drafts(jsonb,boolean,uuid,text),
  public.get_learning_question_import_batches(), public.get_academic_question_catalog(jsonb,integer),
  public.get_academic_question_filters(), public.clear_academic_question_for_approval(uuid,text,text),
  public.get_academic_question_review(uuid),public.save_academic_question_edits(uuid,jsonb,text) from public, anon, authenticated;
grant execute on function public.import_academic_question_drafts(jsonb,boolean,uuid,text),
  public.get_learning_question_import_batches(), public.get_academic_question_catalog(jsonb,integer),
  public.get_academic_question_filters(), public.clear_academic_question_for_approval(uuid,text,text),
  public.get_academic_question_review(uuid),public.save_academic_question_edits(uuid,jsonb,text) to authenticated;
