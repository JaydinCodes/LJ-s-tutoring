begin;

-- A class requires a named subject allocation. Retain existing general
-- allocations and their references for individual tutoring.
create unique index tutor_student_allocations_active_subject_idx
  on public.tutor_student_allocations (tutor_id, student_id, subject_id) nulls not distinct
  where status = 'active';
drop index public.tutor_student_allocations_active_pair_idx;

alter table public.sessions add column class_id uuid references public.classes(id) on delete restrict;
create index sessions_class_schedule_idx on public.sessions (class_id, date, start_time) where class_id is not null;

create or replace function public.schedule_tutoring_sessions(
  p_request_id uuid,
  p_tutor_id uuid,
  p_allocation_ids jsonb,
  p_start_date date,
  p_start_time time,
  p_end_time time,
  p_mode text,
  p_location text default null,
  p_notes text default null,
  p_recurrence jsonb default '{}'::jsonb
)
returns setof public.sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_actor_tutor uuid := public.current_tutor_id();
  v_admin boolean := public.is_platform_admin();
  v_hash text;
  v_series public.tutoring_session_series%rowtype;
  v_session public.sessions%rowtype;
  v_alloc public.tutor_student_allocations%rowtype;
  v_allocation_ids uuid[];
  v_student_ids uuid[];
  v_primary_student uuid;
  v_tutor uuid;
  v_org uuid;
  v_frequency text;
  v_interval integer;
  v_count integer;
  v_occurrence_date date;
  v_index integer;
  v_mode text := btrim(coalesce(p_mode, ''));
  v_location text := nullif(btrim(coalesce(p_location, '')), '');
  v_notes text := nullif(btrim(coalesce(p_notes, '')), '');
  v_minutes integer;
  v_key text;
begin
  if not v_admin and v_actor_tutor is null then
    raise exception 'schedule_forbidden' using errcode = '42501';
  end if;
  if p_request_id is null or p_start_date is null or p_start_time is null or p_end_time is null
      or jsonb_typeof(p_allocation_ids) is distinct from 'array'
      or jsonb_typeof(p_recurrence) is distinct from 'object' then
    raise exception 'schedule_invalid_request' using errcode = '22023';
  end if;
  if char_length(v_mode) not between 1 and 40 or char_length(coalesce(v_location, '')) > 120
      or char_length(coalesce(v_notes, '')) > 2000 then
    raise exception 'schedule_invalid_request' using errcode = '22023';
  end if;
  if jsonb_array_length(p_allocation_ids) not between 1 and 30 then
    raise exception 'schedule_participants_required' using errcode = '22023';
  end if;

  v_tutor := case when v_admin then p_tutor_id else v_actor_tutor end;
  if v_tutor is null or exists (select 1 from public.tutors t where t.id = v_tutor and (t.status <> 'active' or t.approval_status <> 'approved'))
      or (not v_admin and v_tutor is distinct from v_actor_tutor) then
    raise exception 'schedule_tutor_unavailable' using errcode = '42501';
  end if;

  select array_agg(value::text::uuid order by ordinality)
  into v_allocation_ids
  from jsonb_array_elements_text(p_allocation_ids) with ordinality;
  perform a.id from public.tutor_student_allocations a
    where a.id = any(v_allocation_ids) order by a.id for share;
  select array_agg(distinct a.student_id order by a.student_id), (array_agg(distinct s.organization_id))[1], count(*)
  into v_student_ids, v_org, v_index
  from public.tutor_student_allocations a
  join public.students s on s.id = a.student_id
  where a.id = any(v_allocation_ids) and a.tutor_id = v_tutor and a.status = 'active';
  if v_index <> cardinality(v_allocation_ids) or cardinality(v_student_ids) <> cardinality(v_allocation_ids) then
    raise exception 'schedule_allocation_unavailable' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.tutor_student_allocations a
    join public.students s on s.id = a.student_id
    where a.id = any(v_allocation_ids) and s.organization_id is distinct from v_org
  ) then
    raise exception 'schedule_organizations_mismatch' using errcode = '22023';
  end if;

  select a.student_id into v_primary_student from public.tutor_student_allocations a where a.id = v_allocation_ids[1];

  v_frequency := coalesce(nullif(p_recurrence->>'frequency', ''), 'weekly');
  v_interval := greatest(1, least(coalesce((p_recurrence->>'interval')::integer, 1), 12));
  v_count := greatest(1, least(coalesce((p_recurrence->>'count')::integer, 1), 104));
  if v_count > 1 and v_frequency not in ('daily', 'weekly', 'monthly') then
    raise exception 'schedule_recurrence_invalid' using errcode = '22023';
  end if;
  v_minutes := (extract(epoch from (p_end_time - p_start_time)) / 60)::integer;
  if v_minutes not between 1 and 720 then
    raise exception 'schedule_duration_invalid' using errcode = '22023';
  end if;

  v_hash := md5(jsonb_build_object(
    'tutor', v_tutor, 'allocations', p_allocation_ids, 'date', p_start_date,
    'start', p_start_time, 'end', p_end_time, 'mode', v_mode, 'location', v_location,
    'notes', v_notes, 'recurrence', p_recurrence
  )::text);

  select * into v_series from public.tutoring_session_series where request_id = p_request_id;
  if found then
    if v_series.request_hash <> v_hash then raise exception 'schedule_request_conflict' using errcode = '23505'; end if;
    return query select s.* from public.sessions s where s.series_id = v_series.id order by s.date, s.start_time;
    return;
  end if;

  if v_count = 1 then
    select * into v_session from public.sessions where tutor_id = v_tutor and sync_key = 'schedule:' || p_request_id::text || ':0';
    if found then return next v_session; return; end if;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('schedule:' || p_request_id::text, 0));
  select * into v_series from public.tutoring_session_series where request_id = p_request_id;
  if found then
    if v_series.request_hash <> v_hash then raise exception 'schedule_request_conflict' using errcode = '23505'; end if;
    return query select s.* from public.sessions s where s.series_id = v_series.id order by s.date, s.start_time;
    return;
  end if;
  insert into public.tutoring_session_series (
    tutor_id, organization_id, created_by, recurrence_frequency, recurrence_interval,
    occurrence_count, start_date, start_time, end_time, request_id, request_hash
  ) values (
    v_tutor, v_org, public.current_profile_id(), v_frequency, v_interval, v_count,
    p_start_date, p_start_time, p_end_time, p_request_id, v_hash
  ) returning * into v_series;

  for v_index in 0..v_count - 1 loop
    v_occurrence_date := case v_frequency
      when 'daily' then p_start_date + (v_index * v_interval)
      when 'monthly' then (p_start_date + ((v_index * v_interval) * interval '1 month'))::date
      else p_start_date + (v_index * v_interval * 7)
    end;
    if public.session_date_pay_period_locked(v_occurrence_date) then
      raise exception 'schedule_pay_period_locked' using errcode = '42501';
    end if;
    if exists (
      select 1 from public.tutor_student_allocations a where a.id = any(v_allocation_ids)
        and public.session_within_allocation_window(v_occurrence_date, p_start_time, p_end_time,
          a.start_date, a.end_date, a.allowed_days_json, a.allowed_time_ranges_json) is not true
    ) then
      raise exception 'schedule_outside_allocation' using errcode = '22023';
    end if;
    if not public.is_tutor_session_available(v_tutor, v_occurrence_date, p_start_time, p_end_time) then
      raise exception 'schedule_conflict' using errcode = '23505';
    end if;
    perform private.assert_session_students_available(null, v_student_ids, v_occurrence_date, p_start_time, p_end_time);

    v_key := 'schedule:' || p_request_id::text || ':' || v_index::text;
    insert into public.sessions (
      organization_id, tutor_id, student_id, tutor_student_allocation_id, date, start_time, end_time,
      duration_minutes, mode, location, notes, status, sync_key, session_type, series_id,
      max_participants, scheduling_status
    ) values (
      v_org, v_tutor, v_primary_student, v_allocation_ids[1], v_occurrence_date, p_start_time, p_end_time,
      v_minutes, v_mode, v_location, v_notes, 'draft', v_key, case when cardinality(v_student_ids) > 1 then 'group' else 'individual' end,
      v_series.id, cardinality(v_student_ids), 'scheduled'
    ) returning * into v_session;

    for v_alloc in
      select a.* from public.tutor_student_allocations a
      join unnest(v_allocation_ids) with ordinality selected(id, position) on selected.id = a.id
      order by selected.position
    loop
      insert into public.session_participants (session_id, student_id, allocation_id)
      values (v_session.id, v_alloc.student_id, v_alloc.id);
    end loop;

    perform public.insert_session_history(v_session.id, 'create', null, to_jsonb(v_session));
    return next v_session;
  end loop;
end;
$$;

create or replace function private.reschedule_tutoring_session_before_17r(
  p_session_id uuid,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_reason text default null
)
returns public.sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.sessions%rowtype;
  v_updated public.sessions%rowtype;
  v_students uuid[];
  v_minutes integer;
begin
  select * into v_session from public.sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if not public.is_platform_admin() and v_session.tutor_id is distinct from public.current_tutor_id() then
    raise exception 'schedule_forbidden' using errcode = '42501';
  end if;
  if v_session.status = 'approved' or v_session.scheduling_status <> 'scheduled' then
    raise exception 'session_not_reschedulable' using errcode = '22023';
  end if;
  if public.session_date_pay_period_locked(p_date) then raise exception 'schedule_pay_period_locked' using errcode = '42501'; end if;
  v_minutes := (extract(epoch from (p_end_time - p_start_time)) / 60)::integer;
  if v_minutes not between 1 and 720 then raise exception 'schedule_duration_invalid' using errcode = '22023'; end if;
  if v_session.session_type = 'group' and exists (
    select 1 from public.session_participants p
    left join public.tutor_student_allocations a on a.id = p.allocation_id
    where p.session_id = p_session_id and (
      a.status is distinct from 'active' or
      public.session_within_allocation_window(p_date, p_start_time, p_end_time,
        a.start_date, a.end_date, a.allowed_days_json, a.allowed_time_ranges_json) is not true
    )
  ) then
    raise exception 'schedule_outside_allocation' using errcode = '22023';
  end if;
  if not public.is_tutor_session_available(v_session.tutor_id, p_date, p_start_time, p_end_time, p_session_id) then
    raise exception 'schedule_conflict' using errcode = '23505';
  end if;
  select array_agg(student_id) into v_students from public.session_participants where session_id = p_session_id;
  perform private.assert_session_students_available(p_session_id, coalesce(v_students, array[v_session.student_id]), p_date, p_start_time, p_end_time);
  update public.sessions
  set date = p_date, start_time = p_start_time, end_time = p_end_time, duration_minutes = v_minutes,
      rescheduled_at = now(), notes = case when nullif(btrim(coalesce(p_reason, '')), '') is null then notes
        else concat_ws(E'\n', notes, 'Rescheduled: ' || btrim(p_reason)) end
  where id = p_session_id returning * into v_updated;
  perform public.insert_session_history(p_session_id, 'reschedule', to_jsonb(v_session), to_jsonb(v_updated));
  return v_updated;
end;
$$;

create or replace function public.complete_tutoring_session(
  p_session_id uuid,
  p_actual_minutes integer,
  p_attendance jsonb,
  p_topics_covered text,
  p_lesson_notes text,
  p_homework_assigned text,
  p_tutor_private_notes text,
  p_student_summary text
)
returns public.sessions
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.sessions%rowtype;
  v_updated public.sessions%rowtype;
  v_item jsonb;
  v_attendance text;
  v_minutes integer;
  v_start timestamptz;
  v_end timestamptz;
begin
  select * into v_session from public.sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if not public.is_platform_admin() and v_session.tutor_id is distinct from public.current_tutor_id() then
    raise exception 'schedule_forbidden' using errcode = '42501';
  end if;
  if v_session.scheduling_status <> 'scheduled' or v_session.status not in ('draft', 'submitted') then
    raise exception 'session_not_completable' using errcode = '22023';
  end if;
  if p_actual_minutes is null or p_actual_minutes not between 1 and 720 or jsonb_typeof(p_attendance) is distinct from 'array' then
    raise exception 'session_completion_invalid' using errcode = '22023';
  end if;
  if v_session.session_type = 'group' and (
    jsonb_array_length(p_attendance) = 0 or
    jsonb_array_length(p_attendance) <> (
      select count(*) from public.session_participants where session_id = p_session_id
    ) or jsonb_array_length(p_attendance) <> (
      select count(distinct (item->>'student_id')::uuid) from jsonb_array_elements(p_attendance) as item
    )
  ) then
    raise exception 'session_attendance_incomplete' using errcode = '22023';
  end if;
  v_start := (v_session.date + v_session.start_time) at time zone 'Africa/Johannesburg';
  v_end := v_start + make_interval(mins => p_actual_minutes);

  for v_item in select value from jsonb_array_elements(p_attendance) loop
    v_attendance := v_item->>'attendance_status';
    if v_attendance is null or v_attendance not in ('present', 'absent', 'late', 'excused') then
      raise exception 'session_attendance_invalid' using errcode = '22023';
    end if;
    if v_session.session_type = 'group' and v_attendance in ('present', 'late')
      and v_item->>'attended_minutes' is null then
      raise exception 'session_attendance_duration_invalid' using errcode = '22023';
    end if;
    v_minutes := coalesce((v_item->>'attended_minutes')::integer,
      case when v_attendance in ('present', 'late') then p_actual_minutes else 0 end);
    if v_minutes not between 0 and p_actual_minutes
      or (v_attendance in ('absent', 'excused') and v_minutes <> 0)
      or (v_session.session_type = 'group' and v_attendance in ('present', 'late') and v_minutes = 0)
    then
      raise exception 'session_attendance_duration_invalid' using errcode = '22023';
    end if;
    update public.session_participants
    set attendance_status = v_attendance, attended_minutes = v_minutes,
        lesson_notes = nullif(btrim(coalesce(v_item->>'lesson_notes', '')), ''), updated_at = now()
    where session_id = p_session_id and student_id = (v_item->>'student_id')::uuid;
    if not found then raise exception 'session_participant_unavailable' using errcode = '22023'; end if;
  end loop;

  update public.sessions set
    scheduling_status = 'completed', completed_at = now(), actual_start_time = v_start, actual_end_time = v_end,
    actual_duration_minutes = p_actual_minutes, duration_minutes = p_actual_minutes,
    attendance_status = coalesce((select attendance_status from public.session_participants
      where session_id = p_session_id and student_id = v_session.student_id), 'present'),
    topics_covered = nullif(btrim(coalesce(p_topics_covered, '')), ''),
    notes = coalesce(nullif(btrim(coalesce(p_lesson_notes, '')), ''), notes),
    homework_assigned = nullif(btrim(coalesce(p_homework_assigned, '')), ''),
    tutor_private_notes = nullif(btrim(coalesce(p_tutor_private_notes, '')), ''),
    student_summary = nullif(btrim(coalesce(p_student_summary, '')), '')
  where id = p_session_id returning * into v_updated;
  perform public.insert_session_history(p_session_id, 'complete', to_jsonb(v_session), to_jsonb(v_updated));
  return v_updated;
end;
$$;

-- Attach class identity only when the administrator explicitly books a class.
create function public.schedule_class_tutoring_sessions(
  p_class_id uuid,
  p_request_id uuid,
  p_tutor_id uuid,
  p_allocation_ids jsonb,
  p_start_date date,
  p_start_time time,
  p_end_time time,
  p_mode text,
  p_location text default null,
  p_notes text default null,
  p_recurrence jsonb default '{}'::jsonb
)
returns setof public.sessions
language plpgsql security definer set search_path = ''
as $$
declare
  v_class public.classes%rowtype;
  v_session public.sessions%rowtype;
  v_updated public.sessions%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'schedule_forbidden' using errcode = '42501';
  end if;
  select * into v_class from public.classes where id = p_class_id and status = 'active' for share;
  if not found or v_class.subject_id is null or v_class.tutor_id is distinct from p_tutor_id then
    raise exception 'schedule_class_unavailable' using errcode = '22023';
  end if;
  if jsonb_typeof(p_allocation_ids) is distinct from 'array' or jsonb_array_length(p_allocation_ids) < 2 then
    raise exception 'schedule_class_needs_group' using errcode = '22023';
  end if;
  perform a.id from public.tutor_student_allocations a
    where a.id in (select value::uuid from jsonb_array_elements_text(p_allocation_ids))
    order by a.id for share;
  perform e.id from public.class_enrollments e
    where e.class_id = p_class_id and e.status = 'active' order by e.id for share;
  if exists (
    select 1 from jsonb_array_elements_text(p_allocation_ids) as selected(id)
    left join public.tutor_student_allocations a on a.id = selected.id::uuid
    left join public.class_enrollments e on e.class_id = p_class_id and e.student_id = a.student_id and e.status = 'active'
    left join public.students s on s.id = a.student_id and s.status = 'active' and s.archived_at is null
    where e.student_id is null or s.id is null or a.subject_id is distinct from v_class.subject_id
  ) then
    raise exception 'schedule_class_allocation_mismatch' using errcode = '22023';
  end if;

  for v_session in select * from public.schedule_tutoring_sessions(p_request_id, p_tutor_id, p_allocation_ids,
      p_start_date, p_start_time, p_end_time, p_mode, p_location, p_notes, p_recurrence)
  loop
    if v_session.class_id is not null and v_session.class_id <> p_class_id then
      raise exception 'schedule_request_conflict' using errcode = '23505';
    end if;
    if v_session.class_id = p_class_id then
      return next v_session;
    else
      update public.sessions set class_id = p_class_id where id = v_session.id returning * into v_updated;
      perform public.insert_session_history(v_session.id, 'edit', to_jsonb(v_session), to_jsonb(v_updated));
      return next v_updated;
    end if;
  end loop;
end;
$$;
revoke all on function public.schedule_class_tutoring_sessions(uuid, uuid, uuid, jsonb, date, time, time, text, text, text, jsonb)
  from public, anon, authenticated;
grant execute on function public.schedule_class_tutoring_sessions(uuid, uuid, uuid, jsonb, date, time, time, text, text, text, jsonb)
  to authenticated;

-- An administrator can identify the programme for a previously unlinked
-- booking. Attendance, payroll and issued invoices retain their snapshots.
create function public.admin_link_group_session_class(p_session_id uuid, p_class_id uuid)
returns public.sessions
language plpgsql security definer set search_path = ''
as $$
declare
  v_class public.classes%rowtype;
  v_session public.sessions%rowtype;
  v_updated public.sessions%rowtype;
begin
  if not public.is_platform_admin() then
    raise exception 'schedule_forbidden' using errcode = '42501';
  end if;
  select * into v_class from public.classes where id = p_class_id;
  if not found or v_class.subject_id is null then
    raise exception 'schedule_class_unavailable' using errcode = '22023';
  end if;
  select * into v_session from public.sessions where id = p_session_id for update;
  if not found or v_session.session_type <> 'group' or v_session.class_id is not null
    or v_session.scheduling_status = 'cancelled' or v_class.tutor_id is distinct from v_session.tutor_id then
    raise exception 'schedule_class_unavailable' using errcode = '22023';
  end if;
  if not exists (select 1 from public.session_participants where session_id = p_session_id)
     or exists (
       select 1 from public.session_participants p
       left join public.tutor_student_allocations a on a.id = p.allocation_id
       where p.session_id = p_session_id and (
         a.subject_id is distinct from v_class.subject_id or not exists (
           select 1 from public.class_enrollments e where e.class_id = p_class_id and e.student_id = p.student_id
         )
       )
     ) then
    raise exception 'schedule_class_allocation_mismatch' using errcode = '22023';
  end if;
  update public.sessions set class_id = p_class_id where id = p_session_id returning * into v_updated;
  perform public.insert_session_history(v_session.id, 'edit', to_jsonb(v_session), to_jsonb(v_updated));
  return v_updated;
end;
$$;
revoke all on function public.admin_link_group_session_class(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_link_group_session_class(uuid, uuid) to authenticated;

commit;
