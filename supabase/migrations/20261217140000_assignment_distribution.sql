begin;

alter table public.assignments
  add column total_marks integer check (total_marks between 1 and 1000),
  add column targeted_distribution boolean not null default false;

-- A recipient removed by a later roster change must never turn targeted work into grade-wide work.
update public.assignments a set targeted_distribution = true
where exists (select 1 from public.assignment_student_targets s where s.assignment_id = a.id)
   or exists (select 1 from public.assignment_class_targets c where c.assignment_id = a.id);

create function private.remember_assignment_targeting() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  update public.assignments set targeted_distribution = true
  where id = new.assignment_id and not targeted_distribution;
  return new;
end;
$$;
revoke execute on function private.remember_assignment_targeting() from public, anon, authenticated;
create trigger remember_student_targeting after insert on public.assignment_student_targets
for each row execute function private.remember_assignment_targeting();
create trigger remember_class_targeting after insert on public.assignment_class_targets
for each row execute function private.remember_assignment_targeting();

create or replace function public.can_student_access_assignment(
  p_assignment_id uuid,
  p_student_id uuid default null,
  p_submission_id uuid default null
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
  if v_assignment.due_date is not null and v_checked_at > v_assignment.due_date then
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
  total_marks integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, a.description, a.subject_id, a.grade, a.due_date,
         a.status, a.attachment_url, a.created_at, a.total_marks
  from public.assignments a
  where public.can_student_access_assignment(a.id)
  order by a.due_date asc nulls last, a.created_at desc;
$$;

revoke all on function public.get_student_accessible_assignments() from public, anon, authenticated, service_role;
grant execute on function public.get_student_accessible_assignments() to authenticated;

drop function public.finalize_assignment_publication(uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer);

create or replace function public.finalize_assignment_publication(
  p_assignment_id uuid,
  p_title text,
  p_description text,
  p_subject_id uuid,
  p_grade text,
  p_due_date timestamptz,
  p_status public.assignment_status,
  p_attachment_url text,
  p_memo_url text,
  p_rubric_json jsonb default '[]'::jsonb,
  p_expected_revision integer default null,
  p_student_ids uuid[] default null,
  p_total_marks integer default null
)
returns public.assignments
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile_id uuid := public.current_profile_id();
  v_assignment public.assignments%rowtype;
  v_previous_status public.assignment_status;
  v_previous_grade text;
  v_class_ids uuid[];
  v_new_memo boolean;
  v_previous_attachment_url text;
  v_is_new_attachment boolean;
  v_action text;
begin
  select * into v_assignment
  from public.assignments
  where id = p_assignment_id
  for update;
  if not found then
    raise exception 'assignment_not_found' using errcode = 'P0002';
  end if;
  if v_profile_id is null then
    raise exception 'assignment_actor_required' using errcode = '42501';
  end if;
  if p_expected_revision is null or p_expected_revision < 1 then
    raise exception 'assignment_revision_required'
      using errcode = '40001',
            hint = 'Reload the assignment and retry with its current revision.';
  end if;
  if v_assignment.revision <> p_expected_revision then
    raise exception 'assignment_revision_conflict'
      using errcode = '40001',
            detail = jsonb_build_object(
              'expected_revision', p_expected_revision,
              'current_revision', v_assignment.revision
            )::text,
            hint = 'Reload or compare the current assignment before saving again.';
  end if;
  if nullif(btrim(coalesce(p_title, '')), '') is null
     or nullif(btrim(coalesce(p_grade, '')), '') is null
  then
    raise exception 'assignment_title_and_grade_required' using errcode = '22023';
  end if;
  if not public.is_platform_admin() and (
    public.current_profile_role() is distinct from 'tutor'::public.user_role
    or public.current_approved_active_tutor_id() is null
    or v_assignment.created_by <> v_profile_id
    or not exists (
      select 1 from public.organization_members om
      where om.organization_id = v_assignment.organization_id
        and om.profile_id = v_profile_id
        and om.org_role = 'tutor'
        and om.status in ('active', 'approved')
    )
  ) then
    raise exception 'assignment_organization_forbidden' using errcode = '42501';
  end if;
  v_new_memo := p_memo_url is distinct from v_assignment.memo_url;
  if v_new_memo and p_memo_url is not null and (
    p_memo_url !~ ('^' || v_assignment.id::text || '/staging/[0-9a-f-]{36}/ai-memo-[^/]+$')
    or not exists (
      select 1 from storage.objects o where o.bucket_id = 'assignment-memos' and o.name = p_memo_url
    )
  ) then
    raise exception 'assignment_memo_staging_asset_invalid' using errcode = '22023';
  end if;

  if p_total_marks is not null and (p_total_marks < 1 or p_total_marks > 1000) then
    raise exception 'assignment_total_marks_invalid' using errcode = '22023';
  end if;
  if p_total_marks is not null and coalesce(p_rubric_json, '[]'::jsonb) <> '[]'::jsonb then
    if jsonb_typeof(p_rubric_json) <> 'array' or jsonb_array_length(p_rubric_json) > 20 then
      raise exception 'assignment_rubric_invalid' using errcode = '22023';
    end if;
    if exists (
      select 1 from jsonb_array_elements(p_rubric_json) item
      where jsonb_typeof(item->'maxMarks') is distinct from 'number'
        or nullif(btrim(item->>'id'), '') is null or nullif(btrim(item->>'label'), '') is null
    ) then
      raise exception 'assignment_rubric_invalid' using errcode = '22023';
    end if;
    if (select sum((item->>'maxMarks')::numeric) from jsonb_array_elements(p_rubric_json) item)
       is distinct from p_total_marks::numeric then
      raise exception 'assignment_rubric_total_mismatch' using errcode = '22023';
    end if;
  end if;

  if p_student_ids is not null then
    if cardinality(p_student_ids) > 250 or exists (
      select 1 from unnest(p_student_ids) recipient(id)
      left join public.students s on s.id = recipient.id and s.status = 'active'
      where s.id is null
    ) then
      raise exception 'assignment_recipients_invalid' using errcode = '22023';
    end if;
    select coalesce(array_agg(class_id), '{}'::uuid[]) into v_class_ids
    from public.assignment_class_targets where assignment_id = v_assignment.id;
  end if;

  if p_attachment_url is not null
     and p_attachment_url is distinct from v_assignment.attachment_url
     and (
       p_attachment_url !~ ('^' || v_assignment.id::text || '/staging/[0-9a-fA-F-]{36}/[^/]+$')
       or not exists (
         select 1 from storage.objects o
         where o.bucket_id = 'assignment-files'
           and o.name = p_attachment_url
       )
     )
  then
    raise exception 'assignment_attachment_staging_asset_invalid' using errcode = '22023';
  end if;

  v_previous_attachment_url := v_assignment.attachment_url;
  v_previous_status := v_assignment.status;
  v_previous_grade := v_assignment.grade;
  v_is_new_attachment := p_attachment_url is distinct from v_previous_attachment_url;

  update public.assignments
  set title = btrim(p_title),
      description = nullif(btrim(coalesce(p_description, '')), ''),
      subject_id = p_subject_id,
      grade = btrim(p_grade),
      due_date = p_due_date,
      status = p_status,
      attachment_url = p_attachment_url,
      memo_url = p_memo_url,
      rubric_json = coalesce(p_rubric_json, '[]'::jsonb),
      total_marks = coalesce(p_total_marks, total_marks),
      targeted_distribution = targeted_distribution or p_student_ids is not null,
      revision = revision + 1
  where id = v_assignment.id
    and revision = p_expected_revision
  returning * into v_assignment;
  if not found then
    raise exception 'assignment_revision_conflict' using errcode = '40001';
  end if;

  -- Recipient replacement runs inside the same transaction as publication and revision checking.
  if p_student_ids is not null then
    perform public.set_assignment_targets(v_assignment.id, v_class_ids, p_student_ids);
  elsif v_assignment.targeted_distribution and v_previous_grade is distinct from v_assignment.grade then
    raise exception 'assignment_recipients_required_for_grade_change' using errcode = '22023';
  end if;

  if v_assignment.targeted_distribution and v_assignment.status = 'published' then
    if not exists (select 1 from public.assignment_student_targets where assignment_id = v_assignment.id)
       and not exists (select 1 from public.assignment_class_targets where assignment_id = v_assignment.id) then
      raise exception 'assignment_recipients_required' using errcode = '22023';
    end if;
    if v_assignment.total_marks is not null then
      if v_assignment.subject_id is null or v_assignment.description is null or v_assignment.due_date is null then
        raise exception 'assignment_publication_details_required' using errcode = '22023';
      end if;
      if v_previous_status <> 'published' and v_assignment.due_date <= now() then
        raise exception 'assignment_deadline_must_be_future' using errcode = '22023';
      end if;
    end if;
  end if;

  v_action := case
    when v_assignment.status = 'published'
      and v_previous_status is distinct from 'published'
    then 'assignment.published'
    else 'assignment.updated'
  end;
  perform public.log_audit_event(
    v_action,
    'assignment',
    v_assignment.id::text,
    jsonb_build_object(
      'status', v_assignment.status,
      'grade', v_assignment.grade,
      'subject_id', v_assignment.subject_id,
      'attachment_replaced', v_is_new_attachment,
      'memo_changed', v_new_memo,
      'previous_revision', p_expected_revision,
      'new_revision', v_assignment.revision
    )
  );
  if v_is_new_attachment then
    perform public.log_audit_event(
      'assignment.attachment_replaced',
      'assignment',
      v_assignment.id::text,
      jsonb_build_object(
        'previous_attachment_url', v_previous_attachment_url,
        'new_attachment_url', p_attachment_url
      )
    );
  end if;
  return v_assignment;
end;
$$;

revoke all on function public.finalize_assignment_publication(uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer) from public, anon, authenticated;
grant execute on function public.finalize_assignment_publication(uuid, text, text, uuid, text, timestamptz, public.assignment_status, text, text, jsonb, integer, uuid[], integer) to authenticated;

create or replace function private.capture_assignment_snapshot()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment public.assignments%rowtype;
begin
  if new.ai_assignment_snapshot_json is not null
     and new.ai_assignment_snapshot_json <> '{}'::jsonb then
    return new;
  end if;

  select * into v_assignment
  from public.assignments
  where id = new.assignment_id;

  if found then
    new.ai_assignment_snapshot_json := jsonb_build_object(
      'assignment_id', v_assignment.id,
      'title', v_assignment.title,
      'description', v_assignment.description,
      'grade', v_assignment.grade,
      'rubric_json', v_assignment.rubric_json,
      'total_marks', v_assignment.total_marks,
      'marking_memo_path', case
        when v_assignment.memo_url ~ ('^' || v_assignment.id::text || '/staging/[0-9a-f-]{36}/ai-memo-[^/]+$')
        then v_assignment.memo_url end,
      'captured_at', coalesce(new.submitted_at, now())
    );
  end if;
  return new;
end;
$$;

create or replace function public.discard_assignment_staged_assets(
  p_assignment_id uuid,
  p_attachment_url text default null,
  p_memo_url text default null
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment public.assignments;
  v_deleted integer := 0;
  v_removed integer := 0;
begin
  select * into v_assignment from public.assignments where id = p_assignment_id for update;
  if not found then
    raise exception 'assignment_not_found' using errcode = 'P0002';
  end if;
  if not public.is_platform_admin() and (
    public.current_approved_active_tutor_id() is null
    or v_assignment.created_by <> public.current_profile_id()
  ) then
    raise exception 'assignment_organization_forbidden' using errcode = '42501';
  end if;

  if p_attachment_url is not null
     and p_attachment_url ~ ('^' || v_assignment.id::text || '/staging/[0-9a-fA-F-]{36}/[^/]+$')
     and p_attachment_url is distinct from v_assignment.attachment_url then
    delete from storage.objects where bucket_id = 'assignment-files' and name = p_attachment_url;
    get diagnostics v_removed = row_count;
    v_deleted := v_deleted + v_removed;
  end if;
  if p_memo_url is not null
     and p_memo_url ~ ('^' || v_assignment.id::text || '/staging/[0-9a-fA-F-]{36}/[^/]+$')
     and p_memo_url is distinct from v_assignment.memo_url
     and not exists (
       select 1 from public.assignment_submissions s
       where s.ai_assignment_snapshot_json->>'marking_memo_path' = p_memo_url
     ) then
    delete from storage.objects where bucket_id = 'assignment-memos' and name = p_memo_url;
    get diagnostics v_removed = row_count;
    v_deleted := v_deleted + v_removed;
  end if;

  if v_deleted > 0 then
    perform public.log_audit_event(
      'assignment.staged_assets_discarded', 'assignment', v_assignment.id::text,
      jsonb_build_object('asset_count', v_deleted)
    );
  end if;
  return v_deleted;
end;
$$;

create or replace function public.cleanup_orphaned_assignment_assets()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  -- Only the service-role worker or pg_cron can call this function. pg_cron
  -- has no JWT; the execute grant below prevents an anonymous browser call.
  if auth.uid() is not null and coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;

  with deleted as (
    delete from storage.objects o
    where o.bucket_id in ('assignment-files', 'assignment-memos')
      and o.created_at < now() - interval '24 hours'
      and o.name ~ '^[0-9a-fA-F-]{36}/(staging/)?'
      and not exists (
        select 1
        from public.assignments a
        where (o.bucket_id = 'assignment-files' and a.attachment_url = o.name)
           or (o.bucket_id = 'assignment-memos' and a.memo_url = o.name)
      )
      and not exists (
        select 1 from public.assignment_submissions s
        where o.bucket_id = 'assignment-memos'
          and s.ai_assignment_snapshot_json->>'marking_memo_path' = o.name
      )
    returning 1
  )
  select count(*) into v_deleted from deleted;

  if v_deleted > 0 then
    perform public.log_audit_event(
      'assignment.orphaned_assets_cleaned', 'system', null,
      jsonb_build_object('asset_count', v_deleted)
    );
  end if;
  return v_deleted;
end;
$$;

update storage.buckets
set public = false, file_size_limit = 20 * 1024 * 1024,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/gif',
      'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.oasis.opendocument.text', 'application/rtf', 'text/plain']
where id = 'assignment-files';

update storage.buckets
set public = false, file_size_limit = 5 * 1024 * 1024,
    allowed_mime_types = array['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain']
where id = 'assignment-memos';

create policy "staff_stage_assignment_marking_material"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'assignment-memos'
  and name ~ '^[0-9a-f-]{36}/staging/[0-9a-f-]{36}/ai-memo-[^/]+$'
  and exists (
    select 1 from public.assignments a
    where a.id::text = (storage.foldername(name))[1]
      and (public.is_platform_admin() or (
        public.current_profile_role() = 'tutor' and public.current_approved_active_tutor_id() is not null
        and a.created_by = public.current_profile_id()
      ))
  )
);

create policy "students_use_assignment_projection"
on public.assignments as restrictive for select to authenticated
using (public.current_profile_role() is distinct from 'student'::public.user_role);

drop policy "admin_tutor_read_assignment_memos" on storage.objects;
create policy "admin_tutor_read_assignment_memos"
on storage.objects for select to authenticated
using (
  bucket_id = 'assignment-memos' and (
    public.is_platform_admin() or (public.current_profile_role() = 'tutor'
      and public.current_approved_active_tutor_id() is not null and exists (
        select 1 from public.assignments a
        where a.id::text = (storage.foldername(name))[1] and a.created_by = public.current_profile_id()
      ))
  )
);

-- Use the Storage API for removal so it removes both the metadata and the object.
create function public.can_remove_assignment_stage(p_bucket text, p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_bucket in ('assignment-files', 'assignment-memos')
    and p_name ~ '^[0-9a-f-]{36}/staging/[0-9a-f-]{36}/[^/]+$'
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
    and not exists (
      select 1 from public.assignment_submissions s
      where p_bucket = 'assignment-memos' and s.ai_assignment_snapshot_json->>'marking_memo_path' = p_name
    );
$$;
revoke all on function public.can_remove_assignment_stage(text, text) from public, anon, authenticated;
grant execute on function public.can_remove_assignment_stage(text, text) to authenticated;
create policy "staff_remove_unused_assignment_staging_assets"
on storage.objects for delete to authenticated
using (public.can_remove_assignment_stage(bucket_id, name));

-- Eligibility and the exact published object must both match. Staged uploads
-- sharing an assignment folder are still private.
create function public.can_student_read_assignment_paper(p_name text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.assignments a
    where a.id = case when split_part(p_name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then split_part(p_name, '/', 1)::uuid end
      and a.attachment_url = p_name
      and public.can_student_access_assignment(a.id)
  );
$$;
revoke all on function public.can_student_read_assignment_paper(text) from public, anon, authenticated;
grant execute on function public.can_student_read_assignment_paper(text) to authenticated;

drop policy "authenticated_read_assignment_files" on storage.objects;
create policy "authenticated_read_assignment_files"
on storage.objects for select to authenticated
using (
  bucket_id = 'assignment-files'
  and (
    public.is_platform_admin()
    or (public.current_approved_active_tutor_id() is not null and exists (
      select 1 from public.assignments a
      where a.id::text = (storage.foldername(name))[1] and a.created_by = public.current_profile_id()
    ))
    or public.can_student_read_assignment_paper(name)
  )
);

create function public.get_assignment_distribution_library(p_assignment_id uuid default null)
returns table (
  assignment public.assignments,
  subject_name text,
  student_ids uuid[],
  class_count bigint,
  submission_count bigint
)
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_admin boolean := public.is_platform_admin();
  v_profile_id uuid := public.current_profile_id();
  v_tutor_id uuid := case when public.current_profile_role() = 'tutor' then public.current_approved_active_tutor_id() end;
begin
  if not v_admin and v_tutor_id is null then
    raise exception 'assignment_staff_required' using errcode = '42501';
  end if;
  return query
  select a, subj.name,
    coalesce((select array_agg(ast.student_id order by ast.student_id)
              from public.assignment_student_targets ast where ast.assignment_id = a.id), '{}'::uuid[]),
    (select count(*) from public.assignment_class_targets act where act.assignment_id = a.id),
    (select count(*) from public.assignment_submissions sub where sub.assignment_id = a.id)
  from public.assignments a
  left join public.subjects subj on subj.id = a.subject_id
  where (p_assignment_id is null or a.id = p_assignment_id)
    and (v_admin or (a.created_by = v_profile_id and exists (
    select 1 from public.organization_members om
    where om.organization_id = a.organization_id and om.profile_id = v_profile_id
      and om.org_role = 'tutor' and om.status in ('active', 'approved')
  )))
  order by a.created_at desc, a.id;
end;
$$;

create function public.get_assignment_distribution_options()
returns jsonb
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_admin boolean := public.is_platform_admin();
  v_profile_id uuid := public.current_profile_id();
  v_tutor_id uuid := case when public.current_profile_role() = 'tutor' then public.current_approved_active_tutor_id() end;
  v_options jsonb;
begin
  if not v_admin and v_tutor_id is null then
    raise exception 'assignment_staff_required' using errcode = '42501';
  end if;

  with organizations as (
    select o.id, o.name, o.type from public.organizations o
    where o.status = 'active' and (v_admin or exists (
      select 1 from public.organization_members om
      where om.organization_id = o.id and om.profile_id = v_profile_id
        and om.org_role = 'tutor' and om.status in ('active', 'approved')
    ))
  ), learners as (
    select s.id, s.organization_id, s.grade, p.full_name from public.students s
    join public.profiles p on p.id = s.profile_id
    join organizations o on o.id = s.organization_id
    where s.status = 'active'
      and (v_admin or exists (
        select 1 from public.tutor_student_allocations a
        where a.student_id = s.id and a.tutor_id = v_tutor_id and a.status = 'active'
      ))
  )
  select jsonb_build_object(
    'organizations', coalesce((select jsonb_agg(to_jsonb(o) order by o.name, o.id) from organizations o), '[]'::jsonb),
    'learners', coalesce((select jsonb_agg(to_jsonb(l) order by l.full_name, l.id) from learners l), '[]'::jsonb)
  ) into v_options;
  return v_options;
end;
$$;

revoke all on function public.get_assignment_distribution_library(uuid), public.get_assignment_distribution_options()
  from public, anon, authenticated;
grant execute on function public.get_assignment_distribution_library(uuid), public.get_assignment_distribution_options()
  to authenticated;

commit;

