begin;

alter table public.assignments
  add column allow_resubmissions boolean not null default true,
  add column allow_late_submissions boolean not null default false;
alter table public.assignment_submission_attempts
  add column additional_files jsonb not null default '[]';
alter table public.assignment_submissions
  add column additional_files jsonb not null default '[]',
  add column is_late boolean;

-- New submissions persist the outcome against the deadline at commit time.
-- Older rows have no deadline snapshot and remain available to the client.
create index assignment_submissions_additional_files_idx
  on public.assignment_submissions using gin (additional_files jsonb_path_ops);

-- Treat a missing or mismatched extension as invalid, including on old clients.
create or replace function private.validate_assignment_submission_file_metadata(
  p_storage_key text, p_original_filename text, p_mime_type text, p_size_bytes bigint
)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_extension text := lower((regexp_match(p_storage_key, '[.]([A-Za-z0-9]+)$'))[1]);
  v_mime text := lower(split_part(btrim(coalesce(p_mime_type, '')), ';', 1));
begin
  if nullif(btrim(p_original_filename), '') is null or v_mime = ''
     or p_size_bytes is null or p_size_bytes not between 1 and 5242880 then
    raise exception 'invalid_submission_file_metadata' using errcode = '23514';
  end if;
  if v_extension is null or not (
    (v_mime = 'application/pdf' and v_extension = 'pdf')
    or (v_mime = 'image/jpeg' and v_extension in ('jpg', 'jpeg'))
    or (v_mime = 'image/png' and v_extension = 'png')
    or (v_mime = 'image/webp' and v_extension = 'webp')
    or (v_mime = 'text/plain' and v_extension = 'txt')
    or (v_mime = 'text/markdown' and v_extension in ('md', 'markdown'))
    or (v_mime = 'text/csv' and v_extension = 'csv')
    or (v_mime = 'application/json' and v_extension = 'json')
    or (v_mime in ('application/xml', 'text/xml') and v_extension = 'xml')
  ) then
    raise exception 'submission_file_type_not_allowed' using errcode = '23514';
  end if;
end;
$$;

create function private.student_assignment_access(
  p_assignment_id uuid,
  p_student_id uuid,
  p_submission_id uuid,
  p_enforce_deadline boolean
)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_is_service boolean := coalesce(auth.jwt() ->> 'role', '') = 'service_role';
  v_student_id uuid := coalesce(p_student_id, public.current_active_student_id());
  v_submission public.assignment_submissions%rowtype;
  v_assignment public.assignments%rowtype;
  v_checked_at timestamptz := now();
  v_has_targets boolean;
begin
  if p_assignment_id is null or v_student_id is null then
    return false;
  end if;

  if p_student_id is not null and not v_is_service then
    return false;
  end if;
  if p_submission_id is not null and not v_is_service then
    return false;
  end if;

  if not v_is_service and (
    public.current_profile_role() <> 'student'
    or v_student_id is distinct from public.current_active_student_id()
  ) then
    return false;
  end if;

  if p_submission_id is not null then
    select s.* into v_submission
    from public.assignment_submissions s
    where s.id = p_submission_id
      and s.assignment_id = p_assignment_id
      and s.student_id = v_student_id;

    if not found then
      return false;
    end if;
    v_checked_at := v_submission.submitted_at;
  end if;

  select a.* into v_assignment
  from public.assignments a
  where a.id = p_assignment_id;

  if not found
     or v_assignment.organization_id is distinct from (
       select s.organization_id from public.students s where s.id = v_student_id and s.status = 'active'::public.record_status
     )
     or (v_assignment.grade is not null and v_assignment.grade is distinct from (
       select s.grade from public.students s where s.id = v_student_id
     ))
  then
    return false;
  end if;

  -- A service-role grader may only use this exception when it proved it is
  -- grading the immutable, already accepted submission above. Browser calls
  -- always require the live assignment to be published and inside its window.
  if p_submission_id is null and v_assignment.status <> 'published' then
    return false;
  end if;
  if v_assignment.available_from is not null and v_checked_at < v_assignment.available_from then
    return false;
  end if;
  if p_enforce_deadline and p_submission_id is null and not v_assignment.allow_late_submissions
     and v_assignment.due_date is not null and v_checked_at > v_assignment.due_date then
    return false;
  end if;

  select exists (
    select 1 from public.assignment_class_targets act where act.assignment_id = p_assignment_id
    union all
    select 1 from public.assignment_student_targets ast where ast.assignment_id = p_assignment_id
  ) into v_has_targets;

  if not v_has_targets then
    return not v_assignment.targeted_distribution;
  end if;

  return exists (
    select 1
    from public.assignment_student_targets ast
    where ast.assignment_id = p_assignment_id
      and ast.student_id = v_student_id
  ) or exists (
    select 1
    from public.assignment_class_targets act
    join public.class_enrollments ce
      on ce.class_id = act.class_id
     and ce.student_id = v_student_id
     and ce.status = 'active'::public.record_status
    where act.assignment_id = p_assignment_id
  );
end;
$$;

revoke execute on function private.student_assignment_access(uuid, uuid, uuid, boolean) from public, anon, authenticated;

create or replace function public.can_student_access_assignment(
  p_assignment_id uuid, p_student_id uuid default null, p_submission_id uuid default null
)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.student_assignment_access(p_assignment_id, p_student_id, p_submission_id, true);
$$;

create or replace function public.can_student_read_assignment_paper(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.assignments a
    where a.id = case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid end
      and a.attachment_url = p_name
      and private.student_assignment_access(a.id, null, null, false)
  );
$$;

drop function public.get_student_accessible_assignments();

create or replace function public.get_student_accessible_assignments()
returns table (
  id uuid,
  title text,
  description text,
  subject_id uuid,
  grade text,
  due_date timestamptz,
  status public.assignment_status,
  attachment_url text,
  created_at timestamptz,
  total_marks integer,
  allow_resubmissions boolean,
  allow_late_submissions boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, a.description, a.subject_id, a.grade, a.due_date,
         a.status, a.attachment_url, a.created_at, a.total_marks, a.allow_resubmissions, a.allow_late_submissions
  from public.assignments a
  where private.student_assignment_access(a.id, null, null, false)
  order by a.due_date asc nulls last, a.created_at desc;
$$;

revoke all on function public.get_student_accessible_assignments() from public, anon, authenticated, service_role;
grant execute on function public.get_student_accessible_assignments() to authenticated;

drop function public.get_student_assignment_submissions();
create or replace function public.get_student_assignment_submissions()
returns table (
  id uuid,
  assignment_id uuid,
  student_id uuid,
  storage_key text,
  file_url text,
  original_filename text,
  mime_type text,
  size_bytes bigint,
  text_answer text,
  submitted_at timestamptz,
  status public.submission_status,
  version_number integer,
  is_latest boolean,
  marks_awarded numeric,
  feedback text,
  rubric_scores_json jsonb,
  marks_released boolean,
  feedback_released boolean,
  released_at timestamptz,
  additional_files jsonb,
  is_late boolean
)
language sql
security definer
set search_path = ''
as $$
  select
    sub.id,
    sub.assignment_id,
    sub.student_id,
    sub.storage_key,
    sub.file_url,
    sub.original_filename,
    sub.mime_type,
    sub.size_bytes,
    sub.text_answer,
    sub.submitted_at,
    sub.status,
    sub.version_number,
    sub.is_latest,
    case when sub.marks_released then sub.marks_awarded else null end as marks_awarded,
    case when sub.feedback_released then sub.feedback else null end as feedback,
    case when sub.feedback_released then sub.rubric_scores_json else '{}'::jsonb end as rubric_scores_json,
    sub.marks_released,
    sub.feedback_released,
    sub.released_at,
    sub.additional_files,
    sub.is_late
  from public.assignment_submissions sub
  where sub.student_id = public.current_active_student_id() and public.current_profile_role() = 'student'
    order by sub.submitted_at desc;
$$;

revoke execute on function public.get_student_assignment_submissions() from public, anon;
grant execute on function public.get_student_assignment_submissions() to authenticated;

create or replace function public.can_write_uncommitted_assignment_submission_storage(p_storage_key text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := public.current_active_student_id();
  v_path_parts text[] := string_to_array(p_storage_key, '/');
  v_assignment_id uuid;
  v_submission_id uuid;
  v_content_sha256 text;
begin
  if public.current_profile_role() <> 'student' or v_student_id is null then
    return false;
  end if;
  if array_length(v_path_parts, 1) <> 5
     or v_path_parts[1] <> v_student_id::text
     or v_path_parts[4] !~ '^[0-9a-f]{64}$'
     or v_path_parts[5] !~ '^submission[.][A-Za-z0-9]+$'
  then
    return false;
  end if;
  begin
    v_assignment_id := v_path_parts[2]::uuid;
    v_submission_id := v_path_parts[3]::uuid;
    v_content_sha256 := v_path_parts[4];
  exception when invalid_text_representation then
    return false;
  end;

  perform pg_advisory_xact_lock(hashtextextended('assignment-submission-id:' || v_submission_id::text, 0));
  return exists (
    select 1
    from public.assignment_submission_attempts a
    where a.id = v_submission_id
      and a.assignment_id = v_assignment_id
      and a.student_id = v_student_id
      and ((a.storage_key = p_storage_key and a.content_sha256 = v_content_sha256)
        or a.additional_files @> jsonb_build_array(jsonb_build_object('storage_key', p_storage_key)))
      and a.created_at > now() - interval '24 hours'
      and public.can_student_access_assignment(a.assignment_id)
      and a.committed_at is null
  );
end;
$$;

create or replace function public.submit_assignment_submission(
  p_assignment_id uuid,
  p_submission_id uuid,
  p_storage_key text,
  p_file_url text,
  p_original_filename text,
  p_mime_type text,
  p_size_bytes bigint,
  p_text_answer text
)
returns table (submission_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_student_id uuid := public.current_active_student_id();
  v_existing_submission public.assignment_submissions%rowtype;
  v_attempt public.assignment_submission_attempts%rowtype;
  v_submission_id uuid := p_submission_id;
  v_next_version integer;
  v_assignment public.assignments%rowtype;
  v_submitted_at timestamptz;
  v_is_late boolean;
  v_page jsonb;
  v_storage_key text := nullif(btrim(coalesce(p_storage_key, '')), '');
  v_file_url text := nullif(btrim(coalesce(p_file_url, '')), '');
  v_original_filename text := nullif(btrim(coalesce(p_original_filename, '')), '');
  v_mime_type text := nullif(btrim(coalesce(p_mime_type, '')), '');
  v_text_answer text := nullif(btrim(coalesce(p_text_answer, '')), '');
  v_content_sha256 text := case when v_storage_key is null then null else split_part(v_storage_key, '/', 4) end;
  v_text_answer_sha256 text := case when v_text_answer is null then null else encode(extensions.digest(convert_to(v_text_answer, 'UTF8'), 'sha256'), 'hex') end;
begin
  if public.current_profile_role() <> 'student' or v_student_id is null then raise exception 'only_students_can_submit' using errcode = '42501'; end if;
  if v_submission_id is null then raise exception 'submission_id_required' using errcode = '23502'; end if;
  if v_text_answer is null and v_storage_key is null then raise exception 'submission_content_required' using errcode = '23514'; end if;
  if v_storage_key is distinct from v_file_url then raise exception 'invalid_submission_file_reference' using errcode = '23514'; end if;
  if v_storage_key is null and (v_original_filename is not null or v_mime_type is not null or p_size_bytes is not null) then raise exception 'invalid_submission_file_metadata' using errcode = '23514'; end if;
  if v_storage_key is not null and v_storage_key !~ ('^' || v_student_id::text || '/' || p_assignment_id::text || '/' || v_submission_id::text || '/' || v_content_sha256 || '/submission[.][A-Za-z0-9]+$') then raise exception 'invalid_submission_storage_path' using errcode = '42501'; end if;

  perform pg_advisory_xact_lock(hashtextextended('assignment-submission-id:' || v_submission_id::text, 0));
  perform pg_advisory_xact_lock(hashtextextended('assignment-submission-version:' || p_assignment_id::text || ':' || v_student_id::text, 0));
  select s.* into v_existing_submission from public.assignment_submissions s where s.id = v_submission_id;
  if found then
    if v_existing_submission.assignment_id <> p_assignment_id or v_existing_submission.student_id <> v_student_id then raise exception 'submission_id_conflict' using errcode = '23505'; end if;
    if v_existing_submission.storage_key is distinct from v_storage_key or v_existing_submission.file_url is distinct from v_file_url or v_existing_submission.original_filename is distinct from v_original_filename or v_existing_submission.mime_type is distinct from v_mime_type or v_existing_submission.size_bytes is distinct from p_size_bytes or v_existing_submission.text_answer is distinct from v_text_answer or v_existing_submission.content_sha256 is distinct from v_content_sha256 or v_existing_submission.text_answer_sha256 is distinct from v_text_answer_sha256 then raise exception 'submission_retry_payload_mismatch' using errcode = '23505'; end if;
    return query select v_existing_submission.id;
    return;
  end if;

  select a.* into v_attempt from public.assignment_submission_attempts a where a.id = v_submission_id;
  if not found then raise exception 'submission_attempt_not_reserved' using errcode = '55000'; end if;
  if v_attempt.assignment_id <> p_assignment_id or v_attempt.student_id <> v_student_id then raise exception 'submission_id_conflict' using errcode = '23505'; end if;
  if v_attempt.storage_key is distinct from v_storage_key or v_attempt.original_filename is distinct from v_original_filename or v_attempt.mime_type is distinct from v_mime_type or v_attempt.size_bytes is distinct from p_size_bytes or v_attempt.content_sha256 is distinct from v_content_sha256 or v_attempt.text_answer_sha256 is distinct from v_text_answer_sha256 then raise exception 'submission_retry_payload_mismatch' using errcode = '23505'; end if;
  if char_length(v_text_answer) > 20000 then raise exception 'submission_answer_too_long' using errcode = '23514'; end if;
  if v_attempt.created_at <= now() - interval '24 hours' then raise exception 'submission_attempt_expired' using errcode = '22023'; end if;
  if v_storage_key is not null then perform private.verify_assignment_submission_storage_object(v_storage_key, v_original_filename, v_mime_type, p_size_bytes); end if;
  for v_page in select value from jsonb_array_elements(v_attempt.additional_files) loop
    perform private.verify_assignment_submission_storage_object(v_page->>'storage_key',
      v_page->>'original_filename', v_page->>'mime_type', (v_page->>'size_bytes')::bigint);
  end loop;
  select a.* into v_assignment from public.assignments a where a.id = p_assignment_id for share;
  if not public.can_student_access_assignment(p_assignment_id) then
    raise exception 'assignment_not_open_for_submission' using errcode = '42501';
  end if;
  v_submitted_at := clock_timestamp();
  v_is_late := coalesce(v_submitted_at > v_assignment.due_date, false);
  if v_is_late and not v_assignment.allow_late_submissions then
    raise exception 'assignment_not_open_for_submission' using errcode = '42501';
  end if;
  if not v_assignment.allow_resubmissions and exists (
    select 1 from public.assignment_submissions s where s.assignment_id = p_assignment_id and s.student_id = v_student_id
  ) then
    raise exception 'assignment_resubmissions_disabled' using errcode = '42501';
  end if;

  select coalesce(max(s.version_number), 0) + 1 into v_next_version from public.assignment_submissions s where s.assignment_id = p_assignment_id and s.student_id = v_student_id;
  update public.assignment_submissions set is_latest = false where assignment_id = p_assignment_id and student_id = v_student_id and is_latest = true;
  insert into public.assignment_submissions (id, assignment_id, student_id, storage_key, file_url, original_filename, mime_type, size_bytes, content_sha256, text_answer, text_answer_sha256, submitted_at, status, version_number, is_latest, marks_awarded, feedback, additional_files, is_late)
  values (v_submission_id, p_assignment_id, v_student_id, v_storage_key, v_file_url, v_original_filename, v_mime_type, p_size_bytes, v_content_sha256, v_text_answer, v_text_answer_sha256, v_submitted_at, 'submitted', v_next_version, true, null, null, v_attempt.additional_files, v_is_late);
  update public.assignment_submission_attempts set committed_at = now() where id = v_submission_id;
  perform public.log_audit_event('assignment_submission.created', 'assignment_submission', v_submission_id::text, jsonb_build_object('assignment_id', p_assignment_id, 'student_id', v_student_id, 'version_number', v_next_version, 'file_uploaded', v_storage_key is not null, 'content_sha256', v_content_sha256, 'text_answer_provided', v_text_answer is not null));
  return query select v_submission_id;
end;
$$;

create or replace function public.get_orphaned_assignment_submission_objects(p_limit integer default 500)
returns table (bucket_id text, object_name text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  return query
  select o.bucket_id, o.name
  from storage.objects o
  where o.bucket_id = 'assignment-submissions'
    and o.created_at < now() - interval '24 hours'
    and (
      o.name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/submission[.][A-Za-z0-9]+$'
      or o.name ~ '^[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-fA-F-]{36}/[0-9a-f]{64}/submission[.][A-Za-z0-9]+$'
    )
    and not exists (
      select 1 from public.assignment_submissions s
      where s.storage_key = o.name or s.file_url = o.name
        or s.additional_files @> jsonb_build_array(jsonb_build_object('storage_key', o.name))
    )
  order by o.created_at asc
  limit greatest(1, least(coalesce(p_limit, 500), 1000));
end;
$$;

create function public.begin_assignment_submission_pages(
  p_assignment_id uuid, p_submission_id uuid, p_storage_key text,
  p_original_filename text, p_mime_type text, p_size_bytes bigint, p_content_sha256 text,
  p_text_answer text, p_text_answer_sha256 text, p_additional_files jsonb default '[]'
)
returns table (submission_id uuid)
language plpgsql security definer set search_path = ''
as $$
declare
  v_student_id uuid := public.current_active_student_id();
  v_attempt public.assignment_submission_attempts%rowtype;
  v_page jsonb;
  v_path text;
  v_paths text[] := array_remove(array[p_storage_key], null);
  v_bytes bigint := coalesce(p_size_bytes, 0);
begin
  if public.current_profile_role() is distinct from 'student'::public.user_role or v_student_id is null then
    raise exception 'only_students_can_begin_submission' using errcode = '42501';
  end if;
  if char_length(p_text_answer) > 20000 then raise exception 'submission_answer_too_long' using errcode = '23514'; end if;
  if p_additional_files is null or jsonb_typeof(p_additional_files) <> 'array' then
    raise exception 'invalid_submission_pages' using errcode = '23514';
  end if;
  if jsonb_array_length(p_additional_files) > 7 or (p_storage_key is null and p_additional_files <> '[]') then
    raise exception 'invalid_submission_pages' using errcode = '23514';
  end if;
  for v_page in select value from jsonb_array_elements(p_additional_files) loop
    if jsonb_typeof(v_page) <> 'object'
       or v_page - array['storage_key', 'original_filename', 'mime_type', 'size_bytes'] <> '{}'::jsonb then
      raise exception 'invalid_submission_pages' using errcode = '23514';
    end if;
    v_path := v_page->>'storage_key';
    if v_path is null or v_path = any(v_paths) or v_path !~ (
      '^' || v_student_id::text || '/' || p_assignment_id::text || '/' || p_submission_id::text ||
      '/[0-9a-f]{64}/submission[.](pdf|jpe?g|png|webp)$'
    ) or coalesce(char_length(v_page->>'original_filename'), 0) not between 1 and 180 then
      raise exception 'invalid_submission_pages' using errcode = '23514';
    end if;
    perform private.validate_assignment_submission_file_metadata(
      v_path, v_page->>'original_filename', v_page->>'mime_type', (v_page->>'size_bytes')::bigint
    );
    v_paths := array_append(v_paths, v_path);
    v_bytes := v_bytes + (v_page->>'size_bytes')::bigint;
  end loop;
  if v_bytes > 8388608 then raise exception 'submission_files_too_large' using errcode = '23514'; end if;

  perform pg_advisory_xact_lock(hashtextextended('assignment-submission-id:' || p_submission_id::text, 0));
  select a.* into v_attempt from public.assignment_submission_attempts a where a.id = p_submission_id;
  if found and (v_attempt.assignment_id <> p_assignment_id or v_attempt.student_id <> v_student_id
    or v_attempt.additional_files is distinct from p_additional_files) then
    raise exception 'submission_retry_payload_mismatch' using errcode = '23505';
  end if;
  if not found and exists (
    select 1 from public.assignments a join public.assignment_submissions s on s.assignment_id = a.id
    where a.id = p_assignment_id and not a.allow_resubmissions and s.student_id = v_student_id
  ) then
    raise exception 'assignment_resubmissions_disabled' using errcode = '42501';
  end if;
  perform public.begin_assignment_submission_attempt(p_assignment_id, p_submission_id, p_storage_key,
    p_original_filename, p_mime_type, p_size_bytes, p_content_sha256, p_text_answer, p_text_answer_sha256);
  if v_attempt.id is null then
    update public.assignment_submission_attempts set additional_files = p_additional_files where id = p_submission_id;
  end if;
  return query select p_submission_id;
end;
$$;
revoke execute on function public.begin_assignment_submission_pages(uuid,uuid,text,text,text,bigint,text,text,text,jsonb)
  from public, anon;
grant execute on function public.begin_assignment_submission_pages(uuid,uuid,text,text,text,bigint,text,text,text,jsonb)
  to authenticated;

create function public.can_read_assignment_submission_file(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.assignment_submissions s join public.assignments a on a.id = s.assignment_id
    where (s.storage_key = p_name or s.file_url = p_name
      or s.additional_files @> jsonb_build_array(jsonb_build_object('storage_key', p_name)))
      and (
        (public.current_profile_role() = 'student' and s.student_id = public.current_active_student_id())
        or (public.current_profile_role() = 'tutor' and public.current_approved_active_tutor_id() is not null
          and a.created_by = public.current_profile_id() and exists (
            select 1 from public.organization_members m where m.organization_id = a.organization_id
              and m.profile_id = a.created_by and m.org_role = 'tutor' and m.status in ('active','approved')
          ))
      )
  );
$$;
revoke execute on function public.can_read_assignment_submission_file(text) from public, anon;
grant execute on function public.can_read_assignment_submission_file(text) to authenticated;
drop policy "students_read_own_submission_files_or_admin" on storage.objects;
create policy "students_read_own_submission_files_or_admin"
on storage.objects for select to authenticated
using (bucket_id = 'assignment-submissions'
  and (public.is_platform_admin() or public.can_read_assignment_submission_file(name)));

-- Keep settings changes in the same transaction as the existing revision-checked save.
create function public.save_assignment_distribution(
  p_assignment_id uuid, p_title text, p_description text, p_subject_id uuid, p_grade text,
  p_due_date timestamptz, p_status public.assignment_status, p_attachment_url text, p_memo_url text,
  p_rubric_json jsonb default '[]', p_expected_revision integer default null,
  p_student_ids uuid[] default null, p_total_marks integer default null,
  p_allow_resubmissions boolean default null, p_allow_late_submissions boolean default null
)
returns public.assignments
language plpgsql security definer set search_path = ''
as $$
declare
  v_assignment public.assignments%rowtype;
begin
  v_assignment := public.finalize_assignment_publication(p_assignment_id, p_title, p_description, p_subject_id,
    p_grade, p_due_date, p_status, p_attachment_url, p_memo_url, p_rubric_json, p_expected_revision, p_student_ids, p_total_marks);
  if p_allow_resubmissions is not null or p_allow_late_submissions is not null then
    update public.assignments set allow_resubmissions = coalesce(p_allow_resubmissions, allow_resubmissions),
      allow_late_submissions = coalesce(p_allow_late_submissions, allow_late_submissions)
    where id = v_assignment.id returning * into v_assignment;
  end if;
  return v_assignment;
end;
$$;
revoke execute on function public.save_assignment_distribution(uuid,text,text,uuid,text,timestamptz,public.assignment_status,text,text,jsonb,integer,uuid[],integer,boolean,boolean)
  from public, anon;
grant execute on function public.save_assignment_distribution(uuid,text,text,uuid,text,timestamptz,public.assignment_status,text,text,jsonb,integer,uuid[],integer,boolean,boolean)
  to authenticated;

commit;

