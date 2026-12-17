begin;

-- Keep the existing pair uniqueness for active links while retaining every ended engagement.
create unique index tutor_student_allocations_active_pair_idx
  on public.tutor_student_allocations (tutor_id, student_id)
  where status = 'active';

alter table public.tutor_student_allocations
  drop constraint tutor_student_allocations_tutor_id_student_id_key;

create function public.admin_save_tutor_allocation(
  p_tutor_id uuid,
  p_student_id uuid,
  p_subject_id uuid default null,
  p_rate_override numeric default null,
  p_start_date date default null,
  p_end_date date default null,
  p_focus_notes text default null,
  p_status public.record_status default 'active',
  p_allocation_id uuid default null,
  p_expected_updated_at timestamptz default null
)
returns public.tutor_student_allocations
language plpgsql security invoker set search_path = ''
as $$
declare
  v_previous public.tutor_student_allocations%rowtype;
  v_saved public.tutor_student_allocations%rowtype;
  v_reassigned boolean := false;
  v_new_terms boolean := false;
  v_action text := 'tutor_student_allocation.created';
  v_today date := (now() at time zone 'Africa/Johannesburg')::date;
  v_start_date date := p_start_date;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;
  if p_status is null or p_status = 'inactive' or (p_allocation_id is null and p_status <> 'active') then
    raise exception 'invalid_allocation_status' using errcode = '22023';
  end if;
  if p_rate_override is not null and (
    p_rate_override < 0 or p_rate_override > 9999999999.99 or p_rate_override <> round(p_rate_override, 2)
  ) then
    raise exception 'invalid_allocation_rate' using errcode = '22023';
  end if;

  if p_status = 'active' then
    perform 1 from public.students where id = p_student_id and status = 'active' for share;
    if not found then
      raise exception 'allocation_student_inactive' using errcode = '22023';
    end if;
    perform 1 from public.tutors
    where id = p_tutor_id and status = 'active' and approval_status = 'approved' for share;
    if not found then
      raise exception 'allocation_tutor_inactive' using errcode = '22023';
    end if;
  end if;

  if p_allocation_id is not null then
    select * into v_previous from public.tutor_student_allocations
    where id = p_allocation_id for update;
    if not found or v_previous.status = 'inactive'
       or v_previous.updated_at is distinct from p_expected_updated_at then
      raise exception 'allocation_changed' using errcode = '40001';
    end if;
    if v_previous.student_id is distinct from p_student_id then
      raise exception 'allocation_student_cannot_change' using errcode = '22023';
    end if;

    v_reassigned := v_previous.tutor_id is distinct from p_tutor_id;
    if v_reassigned and (v_previous.status <> 'active' or p_status <> 'active') then
      raise exception 'invalid_allocation_status' using errcode = '22023';
    end if;

    -- Payroll and invoicing resolve the terms via the original session allocation ID.
    v_new_terms := not v_reassigned
      and (v_previous.rate_override is distinct from p_rate_override or v_previous.subject_id is distinct from p_subject_id);
    v_action := case when v_reassigned then 'tutor_student_allocation.reassigned'
      else 'tutor_student_allocation.updated' end;
  end if;

  if p_allocation_id is null or v_reassigned then
    v_start_date := coalesce(v_start_date, v_today);
  end if;
  if p_end_date < v_start_date then
    raise exception 'invalid_allocation_dates' using errcode = '22023';
  end if;

  if v_reassigned or v_new_terms then
    update public.tutor_student_allocations set status = 'inactive', updated_at = clock_timestamp()
    where id = p_allocation_id;
  end if;

  if p_allocation_id is null or v_reassigned or v_new_terms then
    insert into public.tutor_student_allocations (
      tutor_id, student_id, status, subject_id, rate_override, start_date, end_date,
      focus_notes, allowed_days_json, allowed_time_ranges_json
    )
    values (
      p_tutor_id, p_student_id, p_status, p_subject_id, p_rate_override, v_start_date, p_end_date,
      nullif(btrim(p_focus_notes), ''),
      case when v_new_terms then v_previous.allowed_days_json end,
      case when v_new_terms then v_previous.allowed_time_ranges_json end
    )
    returning * into v_saved;
  else
    update public.tutor_student_allocations
    set status = p_status, subject_id = p_subject_id, rate_override = p_rate_override,
        start_date = v_start_date, end_date = p_end_date,
        focus_notes = nullif(btrim(p_focus_notes), ''), updated_at = clock_timestamp()
    where id = p_allocation_id
    returning * into v_saved;
  end if;

  perform public.record_audit_event(v_action, 'tutor_student_allocation', v_saved.id::text,
    jsonb_build_object(
      'student_id', v_saved.student_id, 'tutor_id', v_saved.tutor_id,
      'previous_allocation_id', v_previous.id, 'previous_tutor_id', v_previous.tutor_id,
      'status', v_saved.status, 'previous_status', v_previous.status,
      'subject_id', v_saved.subject_id, 'previous_subject_id', v_previous.subject_id,
      'rate_override', v_saved.rate_override, 'previous_rate_override', v_previous.rate_override,
      'start_date', v_saved.start_date, 'previous_start_date', v_previous.start_date,
      'end_date', v_saved.end_date, 'previous_end_date', v_previous.end_date
    ));
  return v_saved;
end;
$$;

create function public.admin_remove_tutor_allocation(
  p_allocation_id uuid,
  p_expected_updated_at timestamptz default null
)
returns public.tutor_student_allocations
language plpgsql security invoker set search_path = ''
as $$
declare
  v_allocation public.tutor_student_allocations%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'admin_required' using errcode = '42501';
  end if;

  select * into v_allocation from public.tutor_student_allocations
  where id = p_allocation_id for update;
  if not found or (p_expected_updated_at is not null and v_allocation.updated_at <> p_expected_updated_at) then
    raise exception 'allocation_changed' using errcode = '40001';
  end if;
  if v_allocation.status = 'inactive' then
    return v_allocation;
  end if;

  update public.tutor_student_allocations set status = 'inactive', updated_at = clock_timestamp()
  where id = p_allocation_id returning * into v_allocation;

  perform public.record_audit_event(
    'tutor_student_allocation.deactivated', 'tutor_student_allocation', v_allocation.id::text,
    jsonb_build_object('student_id', v_allocation.student_id, 'tutor_id', v_allocation.tutor_id, 'status', v_allocation.status)
  );
  return v_allocation;
end;
$$;

revoke execute on function public.admin_save_tutor_allocation(uuid, uuid, uuid, numeric, date, date, text, public.record_status, uuid, timestamptz) from public, anon;
revoke execute on function public.admin_remove_tutor_allocation(uuid, timestamptz) from public, anon;
grant execute on function public.admin_save_tutor_allocation(uuid, uuid, uuid, numeric, date, date, text, public.record_status, uuid, timestamptz) to authenticated;
grant execute on function public.admin_remove_tutor_allocation(uuid, timestamptz) to authenticated;

commit;
