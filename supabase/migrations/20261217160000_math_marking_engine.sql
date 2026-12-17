alter table public.assignment_submissions add column ai_math_result_json jsonb;

create index assignment_submissions_snapshot_paper_idx
  on public.assignment_submissions ((ai_assignment_snapshot_json->>'question_paper_path'))
  where (ai_assignment_snapshot_json->>'question_paper_path') is not null;

create or replace function private.capture_assignment_snapshot()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_assignment public.assignments%rowtype;
  v_math boolean;
begin
  if new.ai_assignment_snapshot_json is not null and new.ai_assignment_snapshot_json <> '{}'::jsonb then
    return new;
  end if;

  select * into v_assignment from public.assignments where id = new.assignment_id;
  if found then
    select lower(btrim(name)) in ('mathematics', 'maths', 'math') into v_math
    from public.subjects where id = v_assignment.subject_id;

    new.ai_assignment_snapshot_json := jsonb_build_object(
      'assignment_id', v_assignment.id,
      'title', v_assignment.title,
      'description', v_assignment.description,
      'grade', v_assignment.grade,
      'rubric_json', v_assignment.rubric_json,
      'total_marks', v_assignment.total_marks,
      'is_mathematics', coalesce(v_math, false),
      'question_paper_path', case when v_math and v_assignment.attachment_url ~
        ('^' || v_assignment.id::text || '/staging/[0-9a-fA-F-]{36}/[^/]+$') then v_assignment.attachment_url end,
      'marking_memo_path', case when v_assignment.memo_url ~
        ('^' || v_assignment.id::text || '/staging/[0-9a-f-]{36}/ai-memo-[^/]+$') then v_assignment.memo_url end,
      'captured_at', coalesce(new.submitted_at, now())
    );
  end if;
  return new;
end;
$$;

create function private.assignment_asset_is_snapshotted(p_bucket text, p_name text)
returns boolean language sql stable set search_path = ''
as $$
  select case p_bucket
    when 'assignment-files' then exists (
      select 1 from public.assignment_submissions s where s.ai_assignment_snapshot_json->>'question_paper_path' = p_name
    )
    when 'assignment-memos' then exists (
      select 1 from public.assignment_submissions s where s.ai_assignment_snapshot_json->>'marking_memo_path' = p_name
    )
    else false
  end;
$$;
revoke all on function private.assignment_asset_is_snapshotted(text, text) from public, anon, authenticated;

create or replace function public.discard_assignment_staged_assets(p_assignment_id uuid, p_attachment_url text default null, p_memo_url text default null)
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_assignment public.assignments;
  v_deleted integer;
begin
  select * into v_assignment from public.assignments where id = p_assignment_id for update;
  if not found then
    raise exception 'assignment_not_found' using errcode = 'P0002';
  end if;
  if not public.is_platform_admin() and (
    public.current_approved_active_tutor_id() is null or v_assignment.created_by <> public.current_profile_id()
  ) then
    raise exception 'assignment_organization_forbidden' using errcode = '42501';
  end if;

  delete from storage.objects o
  where ((o.bucket_id = 'assignment-files' and o.name = p_attachment_url and o.name is distinct from v_assignment.attachment_url)
      or (o.bucket_id = 'assignment-memos' and o.name = p_memo_url and o.name is distinct from v_assignment.memo_url))
    and o.name ~ ('^' || v_assignment.id::text || '/staging/[0-9a-fA-F-]{36}/[^/]+$')
    and not private.assignment_asset_is_snapshotted(o.bucket_id, o.name);
  get diagnostics v_deleted = row_count;

  if v_deleted > 0 then
    perform public.log_audit_event('assignment.staged_assets_discarded', 'assignment', v_assignment.id::text, jsonb_build_object('asset_count', v_deleted));
  end if;
  return v_deleted;
end;
$$;

create or replace function public.cleanup_orphaned_assignment_assets()
returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_deleted integer;
begin
  if auth.uid() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  delete from storage.objects o
  where o.bucket_id in ('assignment-files', 'assignment-memos')
    and o.created_at < now() - interval '24 hours'
    and o.name ~ '^[0-9a-fA-F-]{36}/(staging/)?'
    and not exists (
      select 1 from public.assignments a
      where (o.bucket_id = 'assignment-files' and a.attachment_url = o.name)
         or (o.bucket_id = 'assignment-memos' and a.memo_url = o.name)
    )
    and not private.assignment_asset_is_snapshotted(o.bucket_id, o.name);
  get diagnostics v_deleted = row_count;

  if v_deleted > 0 then
    perform public.log_audit_event('assignment.orphaned_assets_cleaned', 'system', null, jsonb_build_object('asset_count', v_deleted));
  end if;
  return v_deleted;
end;
$$;

create or replace function public.can_remove_assignment_stage(p_bucket text, p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_bucket in ('assignment-files', 'assignment-memos')
    and p_name ~ '^[0-9a-fA-F-]{36}/staging/[0-9a-fA-F-]{36}/[^/]+$'
    and exists (
      select 1 from public.assignments a where a.id::text = split_part(p_name, '/', 1)
        and (public.is_platform_admin() or (
          public.current_profile_role() = 'tutor' and public.current_approved_active_tutor_id() is not null
          and a.created_by = public.current_profile_id()
        ))
    )
    and not exists (
      select 1 from public.assignments a
      where (p_bucket = 'assignment-files' and a.attachment_url = p_name)
         or (p_bucket = 'assignment-memos' and a.memo_url = p_name)
    )
    and not private.assignment_asset_is_snapshotted(p_bucket, p_name);
$$;

create function public.finish_math_grading_job(p_submission_id uuid, p_claim_token uuid, p_result jsonb, p_error text)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  if p_result is null then
    if p_error is null or p_error !~ '^[a-z0-9_]{1,120}$' then
      raise exception 'invalid_math_grading_error' using errcode = '22023';
    end if;
    update public.assignment_submissions
    set ai_grading_status = 'dead_lettered', ai_job_last_error = p_error,
        ai_job_lease_expires_at = null, ai_job_claim_token = null, ai_job_claimed_at = null
    where id = p_submission_id and ai_grading_status = 'in_progress'
      and ai_job_claim_token = p_claim_token and ai_job_lease_expires_at > now();
    return found;
  end if;

  if p_error is not null or p_result->'provisional' is distinct from 'true'::jsonb
    or jsonb_typeof(p_result->'questions') is distinct from 'array'
    or jsonb_typeof(p_result->'percentage') is distinct from 'number'
    or jsonb_typeof(p_result->'confidence') is distinct from 'number'
    or jsonb_typeof(p_result->'feedback') is distinct from 'string' then
    raise exception 'invalid_math_grading_result' using errcode = '22023';
  end if;

  if not public.complete_ai_grading_job(p_submission_id, p_claim_token,
    (p_result->>'percentage')::numeric, p_result->>'feedback', '{}'::jsonb, (p_result->>'confidence')::numeric) then
    return false;
  end if;
  update public.assignment_submissions set ai_math_result_json = p_result where id = p_submission_id;
  return true;
end;
$$;

revoke all on function public.finish_math_grading_job(uuid, uuid, jsonb, text) from public, anon, authenticated;
grant execute on function public.finish_math_grading_job(uuid, uuid, jsonb, text) to service_role;