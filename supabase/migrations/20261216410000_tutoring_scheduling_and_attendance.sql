begin;

alter table public.sessions
  add column if not exists session_type text not null default 'individual',
  add column if not exists scheduling_status text not null default 'scheduled',
  add column if not exists series_id uuid,
  add column if not exists completed_at timestamptz,
  add column if not exists actual_start_time timestamptz,
  add column if not exists actual_end_time timestamptz,
  add column if not exists actual_duration_minutes integer,
  add column if not exists cancelled_at timestamptz,
  add column if not exists cancellation_reason text,
  add column if not exists rescheduled_at timestamptz,
  add column if not exists max_participants integer not null default 1;

alter table public.sessions drop constraint if exists sessions_scheduling_type_check;
alter table public.sessions add constraint sessions_scheduling_type_check
  check (session_type in ('individual', 'group'));
alter table public.sessions drop constraint if exists sessions_scheduling_status_check;
alter table public.sessions add constraint sessions_scheduling_status_check
  check (scheduling_status in ('scheduled', 'completed', 'cancelled'));
alter table public.sessions drop constraint if exists sessions_actual_duration_check;
alter table public.sessions add constraint sessions_actual_duration_check
  check (actual_duration_minutes is null or actual_duration_minutes between 1 and 720);
alter table public.sessions drop constraint if exists sessions_max_participants_check;
alter table public.sessions add constraint sessions_max_participants_check
  check (max_participants between 1 and 30);
alter table public.sessions drop constraint if exists sessions_cancellation_reason_check;
alter table public.sessions add constraint sessions_cancellation_reason_check
  check (cancellation_reason is null or char_length(cancellation_reason) <= 500);
alter table public.sessions drop constraint if exists sessions_actual_times_check;
alter table public.sessions add constraint sessions_actual_times_check
  check ((actual_start_time is null and actual_end_time is null and completed_at is null)
      or (actual_start_time is not null and actual_end_time > actual_start_time and completed_at is not null));

create table public.tutoring_session_series (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutors(id) on delete restrict,
  organization_id uuid not null references public.organizations(id) on delete restrict,
  created_by uuid not null references public.profiles(id) on delete restrict,
  recurrence_frequency text not null check (recurrence_frequency in ('daily', 'weekly', 'monthly')),
  recurrence_interval integer not null check (recurrence_interval between 1 and 12),
  occurrence_count integer not null check (occurrence_count between 1 and 104),
  start_date date not null,
  start_time time not null,
  end_time time not null,
  request_id uuid not null unique,
  request_hash text not null,
  created_at timestamptz not null default now()
);

alter table public.sessions
  add constraint sessions_series_id_fkey foreign key (series_id)
  references public.tutoring_session_series(id) on delete set null;

create table public.session_participants (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  allocation_id uuid not null references public.tutor_student_allocations(id) on delete restrict,
  attendance_status text check (attendance_status in ('present', 'absent', 'late', 'excused')),
  attended_minutes integer check (attended_minutes is null or attended_minutes between 0 and 720),
  lesson_notes text check (lesson_notes is null or char_length(lesson_notes) <= 3000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (session_id, student_id)
);
create index session_participants_student_idx on public.session_participants(student_id, session_id);

alter table public.tutoring_session_series enable row level security;
alter table public.session_participants enable row level security;

create policy tutoring_series_admin_read on public.tutoring_session_series
  for select to authenticated using ((select public.is_platform_admin()));
create policy tutoring_series_tutor_read on public.tutoring_session_series
  for select to authenticated using (tutor_id = (select public.current_tutor_id()));
create policy session_participants_admin_read on public.session_participants
  for select to authenticated using ((select public.is_platform_admin()));
create policy session_participants_tutor_read on public.session_participants
  for select to authenticated using (exists (
    select 1 from public.sessions s
    where s.id = session_participants.session_id and s.tutor_id = (select public.current_tutor_id())
  ));
create policy session_participants_student_read on public.session_participants
  for select to authenticated using (student_id = (select public.current_student_id()));

revoke all on public.tutoring_session_series, public.session_participants from public, anon, authenticated;
grant select on public.tutoring_session_series, public.session_participants to authenticated;
grant select, insert, update, delete on public.tutoring_session_series, public.session_participants to service_role;

alter table public.session_history drop constraint if exists session_history_change_type_check;
alter table public.session_history add constraint session_history_change_type_check
  check (change_type in ('create', 'edit', 'report_update', 'submit', 'approve', 'reject', 'reschedule', 'complete', 'cancel'));

-- Cancelled and rejected sessions no longer reserve a tutor's time.
alter table public.sessions drop constraint if exists sessions_no_tutor_time_overlap;
alter table public.sessions
  add constraint sessions_no_tutor_time_overlap
  exclude using gist (
    tutor_id with =,
    tsrange((date + start_time)::timestamp, (date + end_time)::timestamp, '[)') with &&
  ) where (scheduling_status <> 'cancelled' and status <> 'rejected');

create function private.guard_cancelled_session_workflow()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.scheduling_status = 'cancelled'
     and new.status is distinct from old.status
     and new.status in ('submitted', 'approved') then
    raise exception 'cancelled_session_not_workflow_eligible' using errcode = '22023';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_cancelled_session_workflow() from public, anon, authenticated, service_role;
create trigger sessions_guard_cancelled_workflow
  before update of status, scheduling_status on public.sessions
  for each row
  when (new.scheduling_status = 'cancelled' and new.status in ('submitted', 'approved'))
  execute function private.guard_cancelled_session_workflow();

create function public.is_tutor_session_available(
  p_tutor_id uuid,
  p_date date,
  p_start_time time,
  p_end_time time,
  p_exclude_session_id uuid default null
)
returns boolean
language sql
stable
set search_path = ''
as $$
  with slot_rules as (
    select 1
    from public.tutor_availability_slots a
    where a.tutor_id = p_tutor_id
      and a.day_of_week = extract(dow from p_date)::int
  )
  select not exists (
    select 1 from public.sessions s
    where s.tutor_id = p_tutor_id
      and s.id is distinct from p_exclude_session_id
      and s.scheduling_status <> 'cancelled'
      and s.status <> 'rejected'
      and s.date = p_date
      and tsrange((s.date + s.start_time)::timestamp, (s.date + s.end_time)::timestamp, '[)') &&
          tsrange((p_date + p_start_time)::timestamp, (p_date + p_end_time)::timestamp, '[)')
  ) and (
    not exists (select 1 from public.tutor_availability_slots where tutor_id = p_tutor_id)
    or exists (
      select 1 from public.tutor_availability_slots a
      where a.tutor_id = p_tutor_id
        and a.day_of_week = extract(dow from p_date)::int
        and a.start_time <= p_start_time and a.end_time >= p_end_time
    )
  );
$$;

create function private.assert_session_students_available(
  p_session_id uuid,
  p_student_ids uuid[],
  p_date date,
  p_start_time time,
  p_end_time time
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1
    from public.session_participants p
    join public.sessions s on s.id = p.session_id
    where p.student_id = any(p_student_ids)
      and s.id is distinct from p_session_id
      and s.scheduling_status <> 'cancelled'
      and s.status <> 'rejected'
      and s.date = p_date
      and tsrange((s.date + s.start_time)::timestamp, (s.date + s.end_time)::timestamp, '[)') &&
          tsrange((p_date + p_start_time)::timestamp, (p_date + p_end_time)::timestamp, '[)')
  ) or exists (
    select 1 from public.sessions s
    where s.student_id = any(p_student_ids)
      and s.id is distinct from p_session_id
      and s.scheduling_status <> 'cancelled'
      and s.status <> 'rejected'
      and s.date = p_date
      and tsrange((s.date + s.start_time)::timestamp, (s.date + s.end_time)::timestamp, '[)') &&
          tsrange((p_date + p_start_time)::timestamp, (p_date + p_end_time)::timestamp, '[)')
  ) then
    raise exception 'overlapping_student_session' using errcode = '23505';
  end if;
end;
$$;

create function public.schedule_tutoring_sessions(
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
  select array_agg(distinct a.student_id), (array_agg(distinct s.organization_id))[1], count(*)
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
    select * into v_alloc from public.tutor_student_allocations where id = v_allocation_ids[1];
    if not public.session_within_allocation_window(v_occurrence_date, p_start_time, p_end_time,
        v_alloc.start_date, v_alloc.end_date, v_alloc.allowed_days_json, v_alloc.allowed_time_ranges_json) then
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
      v_org, v_tutor, v_student_ids[1], v_allocation_ids[1], v_occurrence_date, p_start_time, p_end_time,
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

create function public.reschedule_tutoring_session(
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

create function public.cancel_tutoring_session(p_session_id uuid, p_reason text, p_future_series boolean default false)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session public.sessions%rowtype;
  v_id uuid;
  v_count integer := 0;
begin
  select * into v_session from public.sessions where id = p_session_id for update;
  if not found then raise exception 'session_not_found' using errcode = 'P0002'; end if;
  if not public.is_platform_admin() and v_session.tutor_id is distinct from public.current_tutor_id() then
    raise exception 'schedule_forbidden' using errcode = '42501';
  end if;
  if v_session.status = 'approved' then raise exception 'session_approved_cannot_cancel' using errcode = '22023'; end if;
  if nullif(btrim(coalesce(p_reason, '')), '') is null or char_length(p_reason) > 500 then
    raise exception 'schedule_cancel_reason_required' using errcode = '22023';
  end if;
  for v_id in
    select s.id from public.sessions s
    where s.id = p_session_id or (p_future_series and v_session.series_id is not null
      and s.series_id = v_session.series_id and s.date >= v_session.date and s.status <> 'approved')
    order by s.date, s.start_time for update
  loop
    if exists (select 1 from public.sessions s where s.id = v_id and s.scheduling_status <> 'cancelled') then
      update public.sessions set scheduling_status = 'cancelled', cancelled_at = now(), cancellation_reason = btrim(p_reason)
      where id = v_id;
      update public.communication_messages set status = 'cancelled', updated_at = now()
      where related_type = 'tutoring_session' and related_id = v_id and status in ('scheduled', 'queued');
      perform public.insert_session_history(v_id, 'cancel', null, jsonb_build_object('reason', btrim(p_reason), 'cancelled_at', now()));
      v_count := v_count + 1;
    end if;
  end loop;
  return v_count;
end;
$$;

create function public.complete_tutoring_session(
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
  if p_actual_minutes not between 1 and 720 or jsonb_typeof(p_attendance) is distinct from 'array' then
    raise exception 'session_completion_invalid' using errcode = '22023';
  end if;
  v_start := (v_session.date + v_session.start_time) at time zone 'Africa/Johannesburg';
  v_end := v_start + make_interval(mins => p_actual_minutes);

  for v_item in select value from jsonb_array_elements(p_attendance) loop
    v_attendance := v_item->>'attendance_status';
    if v_attendance not in ('present', 'absent', 'late', 'excused') then
      raise exception 'session_attendance_invalid' using errcode = '22023';
    end if;
    v_minutes := coalesce((v_item->>'attended_minutes')::integer,
      case when v_attendance in ('present', 'late') then p_actual_minutes else 0 end);
    if v_minutes not between 0 and p_actual_minutes then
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

create or replace view public.tutoring_calendar_sessions with (security_invoker = true) as
select s.*, p.full_name as tutor_name,
  case when s.session_type = 'group' then
    (select coalesce(string_agg(cp.full_name, ', ' order by cp.full_name), 'Group')
     from public.session_participants sp
     join public.students cs on cs.id = sp.student_id
     join public.profiles cp on cp.id = cs.profile_id
     where sp.session_id = s.id)
  else primary_profile.full_name end as student_names,
  array(select sp.student_id from public.session_participants sp where sp.session_id = s.id order by sp.created_at) as participant_ids
from public.sessions s
join public.tutors t on t.id = s.tutor_id
join public.profiles p on p.id = t.profile_id
join public.students primary_student on primary_student.id = s.student_id
join public.profiles primary_profile on primary_profile.id = primary_student.profile_id
where (select public.is_platform_admin()) or s.tutor_id = (select public.current_tutor_id());

revoke all on public.tutoring_calendar_sessions from public, anon, authenticated;
grant select on public.tutoring_calendar_sessions to authenticated;

drop function if exists public.get_student_sessions();
create function public.get_student_sessions()
returns table (
  id uuid,
  date date,
  start_time time,
  end_time time,
  duration_minutes integer,
  mode text,
  location text,
  attendance_status text,
  topics_covered text,
  homework_assigned text,
  student_summary text,
  status public.session_status,
  scheduling_status text,
  session_type text
)
language sql
stable
security definer
set search_path = ''
as $$
  select s.id, s.date, s.start_time, s.end_time, s.duration_minutes, s.mode, s.location,
    coalesce(sp.attendance_status, case when s.student_id = public.current_student_id() then s.attendance_status end),
    s.topics_covered, s.homework_assigned, s.student_summary, s.status, s.scheduling_status, s.session_type
  from public.sessions s
  left join public.session_participants sp on sp.session_id = s.id and sp.student_id = public.current_student_id()
  where s.student_id = public.current_student_id() or sp.id is not null
  order by s.date desc, s.start_time desc;
$$;
revoke all on function public.get_student_sessions() from public, anon;
grant execute on function public.get_student_sessions() to authenticated;

-- Approved sessions remain the sole bridge into student invoicing and tutor
-- payroll. Actual duration replaces the planned duration once completion is
-- recorded, so both ledgers receive the same evidence-backed minutes.
create or replace view public.invoice_billable_sessions with (security_invoker = true) as
select s.id, s.student_id, s.date, coalesce(s.actual_duration_minutes, s.duration_minutes) as duration_minutes,
       coalesce(subject.name, 'Tutoring') as subject, l.invoice_id as reserved_by
from public.sessions s
join public.tutor_student_allocations a on a.id = s.tutor_student_allocation_id
left join public.subjects subject on subject.id = a.subject_id
left join public.student_invoice_session_claims l on l.session_id = s.id
where (select public.is_platform_admin()) and s.status = 'approved' and s.scheduling_status <> 'cancelled'
  and s.date + s.end_time <= now() at time zone 'Africa/Johannesburg'
  and coalesce(s.attendance_status, 'present') in ('present', 'late');
revoke all on public.invoice_billable_sessions from public, anon, authenticated;
grant select on public.invoice_billable_sessions to authenticated;

-- Reminder templates and idempotent 24-hour dispatch.
insert into public.communication_templates
  (key, name, channel, category, subject, body, provider_template_name, variable_names)
values
  ('session-reminder.email', 'Session reminder email', 'email', 'general', 'Tutoring reminder: {{session_date}} at {{start_time}}',
   E'Hello {{recipient_name}},\n\nThis is a reminder that {{client_name}} has a tutoring session with {{tutor_name}} on {{session_date}} at {{start_time}} (South African time).\n\nMode: {{mode}}\nLocation or link: {{location}}\n\nProject Odysseus', null,
   '["recipient_name","client_name","tutor_name","session_date","start_time","mode","location"]'::jsonb),
  ('session-reminder.whatsapp', 'Session reminder WhatsApp', 'whatsapp', 'general', null,
   'Hello {{recipient_name}}, reminder: {{client_name}} has tutoring with {{tutor_name}} on {{session_date}} at {{start_time}} (SA time). Mode: {{mode}}. {{location}}',
   'project_odysseus_session_reminder', '["recipient_name","client_name","tutor_name","session_date","start_time","mode","location"]'::jsonb)
on conflict (key) do nothing;

create function public.enqueue_upcoming_session_reminders()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_session record;
  v_participant record;
  v_channel text;
  v_variables jsonb;
  v_created integer := 0;
  v_id uuid;
begin
  if coalesce(auth.jwt() ->> 'role', '') <> 'service_role' then
    raise exception 'service_role_required' using errcode = '42501';
  end if;
  for v_session in
    select s.id, s.student_id, s.date, s.start_time, s.mode, s.location,
      tutor_profile.full_name as tutor_name
    from public.sessions s
    join public.tutors t on t.id = s.tutor_id
    join public.profiles tutor_profile on tutor_profile.id = t.profile_id
    where s.scheduling_status = 'scheduled'
      and s.status in ('draft', 'submitted', 'approved')
      and ((s.date + s.start_time) at time zone 'Africa/Johannesburg')
          between now() + interval '20 hours' and now() + interval '26 hours'
  loop
    for v_participant in select distinct student_id from public.session_participants where session_id = v_session.id
    loop
      v_variables := jsonb_build_object(
        'tutor_name', v_session.tutor_name,
        'session_date', to_char(v_session.date, 'DD Mon YYYY'),
        'start_time', to_char(v_session.start_time, 'HH24:MI'),
        'mode', v_session.mode,
        'location', coalesce(v_session.location, 'See your tutor for joining details')
      );
      foreach v_channel in array array['email', 'whatsapp'] loop
        v_id := private.enqueue_communication_message(
          v_participant.student_id, v_channel, 'session-reminder.' || v_channel, v_variables,
          'tutoring_session', v_session.id,
          'session-reminder:' || v_session.id::text || ':' || v_participant.student_id::text || ':' || v_channel,
          now(), null, null, null
        );
        if v_id is not null then v_created := v_created + 1; end if;
      end loop;
    end loop;
  end loop;
  return v_created;
end;
$$;

revoke all on function public.is_tutor_session_available(uuid, date, time, time, uuid) from public, anon;
revoke all on function private.assert_session_students_available(uuid, uuid[], date, time, time) from public, anon, authenticated, service_role;
revoke all on function public.schedule_tutoring_sessions(uuid, uuid, jsonb, date, time, time, text, text, text, jsonb) from public, anon;
revoke all on function public.reschedule_tutoring_session(uuid, date, time, time, text) from public, anon;
revoke all on function public.cancel_tutoring_session(uuid, text, boolean) from public, anon;
revoke all on function public.complete_tutoring_session(uuid, integer, jsonb, text, text, text, text, text) from public, anon;
revoke all on function public.enqueue_upcoming_session_reminders() from public, anon, authenticated;

grant execute on function public.is_tutor_session_available(uuid, date, time, time, uuid) to authenticated;
grant execute on function public.schedule_tutoring_sessions(uuid, uuid, jsonb, date, time, time, text, text, text, jsonb) to authenticated;
grant execute on function public.reschedule_tutoring_session(uuid, date, time, time, text) to authenticated;
grant execute on function public.cancel_tutoring_session(uuid, text, boolean) to authenticated;
grant execute on function public.complete_tutoring_session(uuid, integer, jsonb, text, text, text, text, text) to authenticated;
grant execute on function public.enqueue_upcoming_session_reminders() to service_role;

-- Extend the production scheduler to enqueue session reminders every 15 minutes.
create or replace function private.ensure_communication_schedules()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from vault.secrets where name = 'communication_service_role_key')
    or not exists (select 1 from vault.secrets where name = 'communication_functions_base_url') then
    raise exception 'communication_schedule_secret_missing';
  end if;
  perform cron.unschedule(jobid) from cron.job
    where jobname in ('communication-outbox-dispatcher', 'communication-payment-reminders', 'communication-session-reminders');
  perform cron.schedule('communication-outbox-dispatcher', '* * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'communication_service_role_key')),
      body := jsonb_build_object('maxJobs', 25), timeout_milliseconds := 120000
    );
  $job$);
  perform cron.schedule('communication-payment-reminders', '0 6 * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'communication_service_role_key')),
      body := jsonb_build_object('enqueueReminders', true, 'maxJobs', 25), timeout_milliseconds := 120000
    );
  $job$);
  perform cron.schedule('communication-session-reminders', '*/15 * * * *', $job$
    select net.http_post(
      url := rtrim((select decrypted_secret from vault.decrypted_secrets where name = 'communication_functions_base_url'), '/') || '/dispatch-communications',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' ||
        (select decrypted_secret from vault.decrypted_secrets where name = 'communication_service_role_key')),
      body := jsonb_build_object('enqueueSessionReminders', true, 'maxJobs', 25), timeout_milliseconds := 120000
    );
  $job$);
end;
$$;

create or replace function private.assert_communication_schedules_ready()
returns void
language plpgsql
security definer
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from cron.job where jobname = 'communication-outbox-dispatcher')
    or not exists (select 1 from cron.job where jobname = 'communication-payment-reminders')
    or not exists (select 1 from cron.job where jobname = 'communication-session-reminders') then
    raise exception 'communication_schedule_missing';
  end if;
end;
$$;

revoke all on function private.ensure_communication_schedules() from public, anon, authenticated;
revoke all on function private.assert_communication_schedules_ready() from public, anon, authenticated;

commit;
